"""
Payments Routes for AgriMandi API.
Integrates Razorpay Checkout (INR / UPI / Cards / Netbanking) with server-side
amount computation, HMAC-SHA256 signature verification, webhook handling, and
built-in offline mock fallback when Razorpay API keys are not configured.
"""

import base64
import hashlib
import hmac
import json
import logging
import urllib.error
import urllib.request
import uuid
from flask import Blueprint, g, jsonify, request
from auth import require_role
from config import Config
from db import DatabaseError, db, serialize_order
from validation import validate_payment_create_order, validate_payment_verify

logger = logging.getLogger("agrimandi.routes.payments")
payments_bp = Blueprint("payments", __name__)


def _get_signing_secret(mode: str) -> str:
    """Returns the HMAC signing secret for the given gateway mode."""
    if mode == "live":
        return Config.RAZORPAY_KEY_SECRET
    # In mock/test mode, derive a deterministic secret from Flask SECRET_KEY
    return f"agrimandi-mock-rzp-{Config.SECRET_KEY}"


def _compute_razorpay_signature(razorpay_order_id: str, razorpay_payment_id: str, secret: str) -> str:
    """Computes standard Razorpay HMAC-SHA256 signature for order_id|payment_id."""
    payload = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def _create_live_razorpay_order(amount_paise: int, receipt: str, notes: dict) -> dict:
    """Calls Razorpay Orders API v1 using Python stdlib urllib with Basic Auth."""
    url = "https://api.razorpay.com/v1/orders"
    creds = f"{Config.RAZORPAY_KEY_ID}:{Config.RAZORPAY_KEY_SECRET}".encode("utf-8")
    auth_header = "Basic " + base64.b64encode(creds).decode("ascii")

    body = json.dumps({
        "amount": amount_paise,
        "currency": "INR",
        "receipt": receipt[:40],
        "notes": notes
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": auth_header
        },
        method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as http_err:
        err_body = http_err.read().decode("utf-8", errors="replace")
        logger.error(f"Razorpay API HTTP {http_err.code}: {err_body}")
        raise RuntimeError(f"Razorpay order creation failed ({http_err.code})")
    except Exception as exc:
        logger.error(f"Razorpay API network error: {exc}")
        raise RuntimeError("Unable to reach Razorpay payment gateway")


@payments_bp.route("/config", methods=["GET"])
def get_payment_config():
    """
    GET /api/payments/config
    Returns public gateway configuration (never exposes secrets).
    """
    is_live = Config.is_razorpay_configured()
    return jsonify({
        "success": True,
        "data": {
            "gateway": "razorpay",
            "mode": "live" if is_live else "mock",
            "keyId": Config.RAZORPAY_KEY_ID if is_live else "rzp_test_mock",
            "currency": "INR",
            "enabledMethods": ["online", "cod"]
        }
    }), 200


@payments_bp.route("/create-order", methods=["POST"])
@require_role("buyer")
def create_payment_order():
    """
    POST /api/payments/create-order
    Creates a Razorpay payment session for one or more unpaid buyer orders.
    Total amount (in paise) is computed strictly server-side from DB order totals.
    """
    data = request.get_json(silent=True) or {}
    is_valid, err_msg, validated = validate_payment_create_order(data)
    if not is_valid:
        return jsonify({"success": False, "error": err_msg}), 400

    order_ids = validated["order_ids"]
    token = getattr(g, "token", None)

    try:
        orders = db.get_orders_by_ids(order_ids, buyer_id=g.user_id, token=token)
    except DatabaseError as e:
        logger.error(f"Error loading orders for payment: {e}")
        return jsonify({"success": False, "error": "Failed to load orders for payment"}), 500

    if len(orders) != len(order_ids):
        return jsonify({
            "success": False,
            "error": "One or more orders were not found or do not belong to you"
        }), 404

    total_inr = 0.0
    resolved_order_ids = []
    for ord_row in orders:
        serialized = serialize_order(ord_row)
        if serialized["status"] != "Pending":
            return jsonify({
                "success": False,
                "error": f"Order #{serialized['orderId']} cannot be paid because its status is '{serialized['status']}'"
            }), 400
        if serialized["paymentMethod"] != "online":
            return jsonify({
                "success": False,
                "error": f"Order #{serialized['orderId']} is Cash on Delivery and does not require online payment"
            }), 400
        if serialized["paymentStatus"] == "paid":
            return jsonify({
                "success": False,
                "error": f"Order #{serialized['orderId']} is already paid"
            }), 400

        total_inr += float(serialized["totalPrice"] or 0)
        resolved_order_ids.append(serialized["orderId"])

    amount_paise = int(round(total_inr * 100))
    if amount_paise < 100:
        return jsonify({
            "success": False,
            "error": "Order total must be at least ₹1.00 for online payment"
        }), 400

    payment_group_id = f"PAY-{uuid.uuid4().hex[:10].upper()}"
    is_live = Config.is_razorpay_configured()
    mode = "live" if is_live else "mock"

    if is_live:
        try:
            rzp_order = _create_live_razorpay_order(
                amount_paise=amount_paise,
                receipt=payment_group_id,
                notes={
                    "buyer_id": g.user_id,
                    "order_ids": ",".join(resolved_order_ids)
                }
            )
            razorpay_order_id = rzp_order["id"]
        except RuntimeError as gw_err:
            return jsonify({"success": False, "error": str(gw_err)}), 502
    else:
        razorpay_order_id = f"order_mock_{uuid.uuid4().hex[:14]}"

    try:
        payment_session = db.create_payment_session(
            buyer_id=g.user_id,
            order_ids=resolved_order_ids,
            amount_paise=amount_paise,
            razorpay_order_id=razorpay_order_id,
            payment_group_id=payment_group_id,
            mode=mode,
            token=token
        )
    except DatabaseError as e:
        logger.error(f"Error saving payment session: {e}")
        return jsonify({"success": False, "error": "Failed to initialize payment session"}), 500

    return jsonify({
        "success": True,
        "data": {
            "gateway": "razorpay",
            "mode": mode,
            "keyId": Config.RAZORPAY_KEY_ID if is_live else "rzp_test_mock",
            "razorpayOrderId": razorpay_order_id,
            "paymentGroupId": payment_group_id,
            "amount": amount_paise,
            "amountInr": round(amount_paise / 100.0, 2),
            "currency": "INR",
            "orderIds": resolved_order_ids,
            "prefill": {
                "name": getattr(g, "user_name", ""),
                "email": getattr(g, "user_email", "")
            },
            "payment": payment_session
        }
    }), 201


@payments_bp.route("/mock-pay", methods=["POST"])
@require_role("buyer")
def mock_complete_payment():
    """
    POST /api/payments/mock-pay
    Simulates a Razorpay Checkout completion ONLY when running in mock mode
    (i.e. when live Razorpay API keys are not configured). Returns signed
    Razorpay-shaped credentials to be verified via POST /api/payments/verify.
    """
    if Config.is_razorpay_configured():
        return jsonify({
            "success": False,
            "error": "Mock payment endpoint is disabled when live Razorpay keys are configured"
        }), 403

    data = request.get_json(silent=True) or {}
    rzp_order_id = str(data.get("razorpayOrderId") or data.get("razorpay_order_id") or "").strip()
    if not rzp_order_id:
        return jsonify({"success": False, "error": "razorpayOrderId is required"}), 400

    token = getattr(g, "token", None)
    payment_row = db.get_payment_by_razorpay_order_id(rzp_order_id, token=token)
    if not payment_row:
        return jsonify({"success": False, "error": "Payment session not found"}), 404

    if str(payment_row.get("buyer_id") or "") != g.user_id:
        return jsonify({"success": False, "error": "Forbidden: You do not own this payment session"}), 403

    if payment_row.get("mode", "mock") != "mock":
        return jsonify({"success": False, "error": "Cannot mock-pay a live Razorpay order"}), 400

    rzp_payment_id = f"pay_mock_{uuid.uuid4().hex[:14]}"
    signature = _compute_razorpay_signature(rzp_order_id, rzp_payment_id, _get_signing_secret("mock"))

    return jsonify({
        "success": True,
        "data": {
            "razorpayOrderId": rzp_order_id,
            "razorpayPaymentId": rzp_payment_id,
            "razorpaySignature": signature
        }
    }), 200


@payments_bp.route("/verify", methods=["POST"])
@require_role("buyer")
def verify_payment():
    """
    POST /api/payments/verify
    Verifies Razorpay HMAC-SHA256 signature and marks linked orders as paid.
    """
    data = request.get_json(silent=True) or {}
    is_valid, err_msg, validated = validate_payment_verify(data)
    if not is_valid:
        return jsonify({"success": False, "error": err_msg}), 400

    rzp_order_id = validated["razorpay_order_id"]
    rzp_payment_id = validated["razorpay_payment_id"]
    rzp_signature = validated["razorpay_signature"]
    token = getattr(g, "token", None)

    try:
        payment_row = db.get_payment_by_razorpay_order_id(rzp_order_id, token=token)
    except DatabaseError as e:
        logger.error(f"Error looking up payment session {rzp_order_id}: {e}")
        return jsonify({"success": False, "error": "Failed to verify payment"}), 500

    if not payment_row:
        return jsonify({"success": False, "error": "Payment session not found"}), 404

    if str(payment_row.get("buyer_id") or "") != g.user_id:
        return jsonify({"success": False, "error": "Forbidden: You are not authorized to verify this payment"}), 403

    mode = payment_row.get("mode") or ("live" if Config.is_razorpay_configured() else "mock")
    if mode == "live" and not Config.is_razorpay_configured():
        return jsonify({"success": False, "error": "Razorpay secret is not configured on server"}), 500

    expected_signature = _compute_razorpay_signature(
        rzp_order_id,
        rzp_payment_id,
        _get_signing_secret(mode)
    )

    if not hmac.compare_digest(expected_signature, rzp_signature):
        logger.warning(f"Invalid Razorpay signature for order {rzp_order_id} by buyer {g.user_id}")
        try:
            db.mark_payment_failed(rzp_order_id, reason="Signature verification failed", buyer_id=g.user_id, token=token)
        except Exception:
            pass
        return jsonify({"success": False, "error": "Payment signature verification failed"}), 400

    try:
        updated_payment, updated_orders = db.mark_payment_paid(
            razorpay_order_id=rzp_order_id,
            razorpay_payment_id=rzp_payment_id,
            razorpay_signature=rzp_signature,
            buyer_id=g.user_id,
            token=token
        )
    except DatabaseError as e:
        logger.error(f"Error finalizing verified payment {rzp_order_id}: {e}")
        return jsonify({"success": False, "error": "Failed to finalize paid order"}), 500

    return jsonify({
        "success": True,
        "message": "Payment verified successfully",
        "data": {
            "payment": updated_payment,
            "orders": updated_orders,
            "orderIds": [o.get("orderId") or o.get("id") for o in updated_orders]
        }
    }), 200


@payments_bp.route("/fail", methods=["POST"])
@require_role("buyer")
def fail_payment():
    """
    POST /api/payments/fail
    Records a failed or buyer-cancelled payment attempt so the buyer can retry later.
    """
    data = request.get_json(silent=True) or {}
    rzp_order_id = str(data.get("razorpayOrderId") or data.get("razorpay_order_id") or "").strip()
    reason = str(data.get("reason") or "Payment cancelled or failed").strip()[:200]

    if not rzp_order_id:
        return jsonify({"success": False, "error": "razorpayOrderId is required"}), 400

    token = getattr(g, "token", None)
    payment_row = db.get_payment_by_razorpay_order_id(rzp_order_id, token=token)
    if not payment_row:
        return jsonify({"success": False, "error": "Payment session not found"}), 404

    if str(payment_row.get("buyer_id") or "") != g.user_id:
        return jsonify({"success": False, "error": "Forbidden: You do not own this payment session"}), 403

    try:
        updated_payment, updated_orders = db.mark_payment_failed(
            razorpay_order_id=rzp_order_id,
            reason=reason,
            buyer_id=g.user_id,
            token=token
        )
        return jsonify({
            "success": True,
            "message": "Payment status recorded as failed",
            "data": {
                "payment": updated_payment,
                "orders": updated_orders
            }
        }), 200
    except DatabaseError as e:
        logger.error(f"Error recording payment failure {rzp_order_id}: {e}")
        return jsonify({"success": False, "error": "Failed to update payment status"}), 500


@payments_bp.route("/webhook", methods=["POST"])
def razorpay_webhook():
    """
    POST /api/payments/webhook
    Handles asynchronous Razorpay webhook events (payment.captured, order.paid, payment.failed)
    verified via X-Razorpay-Signature HMAC-SHA256 over the raw request body.
    """
    webhook_secret = Config.RAZORPAY_WEBHOOK_SECRET
    if not webhook_secret:
        return jsonify({"success": False, "error": "Webhook secret not configured"}), 503

    signature = request.headers.get("X-Razorpay-Signature", "").strip()
    raw_body = request.get_data()

    expected = hmac.new(webhook_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    if not signature or not hmac.compare_digest(expected, signature):
        return jsonify({"success": False, "error": "Invalid webhook signature"}), 400

    payload = request.get_json(silent=True) or {}
    event = payload.get("event", "")
    payment_entity = (
        payload.get("payload", {})
        .get("payment", {})
        .get("entity", {})
    )
    rzp_order_id = payment_entity.get("order_id") or ""
    rzp_payment_id = payment_entity.get("id") or ""

    if not rzp_order_id:
        return jsonify({"success": True, "ignored": True}), 200

    if event in ("payment.captured", "order.paid"):
        db.mark_payment_paid(
            razorpay_order_id=rzp_order_id,
            razorpay_payment_id=rzp_payment_id,
            razorpay_signature=signature
        )
    elif event == "payment.failed":
        reason = payment_entity.get("error_description") or "Payment failed"
        db.mark_payment_failed(razorpay_order_id=rzp_order_id, reason=reason)

    return jsonify({"success": True}), 200
