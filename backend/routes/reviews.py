"""
Reviews and Ratings API Routes for AgriMandi.
Handles verified buyer reviews for delivered orders and public rating aggregates.
"""

import logging
from flask import Blueprint, jsonify, request, g
from auth import require_auth
from db import db, DatabaseError
from validation import validate_review_create

logger = logging.getLogger("agrimandi.reviews")
reviews_bp = Blueprint("reviews", __name__, url_prefix="/api/reviews")


@reviews_bp.route("", methods=["POST"])
@require_auth
def submit_review():
    """
    Submits a review for an order.
    Enforces:
    - User is a buyer
    - Order is in Delivered status
    - Order belongs to this buyer
    - Exactly one review per order
    - Rating 1-5, comment max 300 chars
    """
    if g.role != "buyer":
        return jsonify({
            "success": False,
            "error": "Only buyers can review orders"
        }), 403

    payload = request.get_json(silent=True) or {}
    is_valid, err_msg, validated = validate_review_create(payload)
    if not is_valid:
        return jsonify({
            "success": False,
            "error": err_msg
        }), 400

    token = getattr(g, "token", None)

    try:
        review = db.create_review(
            order_id=validated["order_id"],
            buyer_id=g.user_id,
            rating=validated["rating"],
            comment=validated["comment"],
            token=token
        )
        return jsonify({
            "success": True,
            "data": review,
            "message": "Review submitted successfully"
        }), 201
    except DatabaseError as e:
        err_text = str(e)
        logger.warning(f"Review creation failed: {err_text}")
        status_code = 400
        if "not found" in err_text.lower():
            status_code = 404
        elif "already been reviewed" in err_text.lower() or "unique" in err_text.lower():
            status_code = 409
        elif "only review orders that you purchased" in err_text.lower():
            status_code = 403
        return jsonify({
            "success": False,
            "error": err_text
        }), status_code


@reviews_bp.route("/produce/<produce_id>", methods=["GET"])
def get_produce_reviews(produce_id: str):
    """Retrieves paginated reviews and average rating for a produce listing."""
    page = request.args.get("page", 1, type=int)
    limit = request.args.get("limit", 5, type=int)

    token = None
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()

    try:
        data = db.get_reviews_for_produce(produce_id, page=page, limit=limit, token=token)
        return jsonify({
            "success": True,
            "data": data
        }), 200
    except DatabaseError as e:
        logger.error(f"Error fetching reviews for produce {produce_id}: {e}", exc_info=True)
        return jsonify({
            "success": False,
            "error": "Could not retrieve reviews"
        }), 500


@reviews_bp.route("/farmer/<farmer_id>", methods=["GET"])
def get_farmer_reviews(farmer_id: str):
    """Retrieves overall average rating and recent reviews for a farmer."""
    limit = request.args.get("limit", 5, type=int)

    token = None
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()

    try:
        data = db.get_reviews_for_farmer(farmer_id, limit=limit, token=token)
        return jsonify({
            "success": True,
            "data": data
        }), 200
    except DatabaseError as e:
        logger.error(f"Error fetching farmer reviews {farmer_id}: {e}", exc_info=True)
        return jsonify({
            "success": False,
            "error": "Could not retrieve farmer feedback"
        }), 500


@reviews_bp.route("/order/<order_id>", methods=["GET"])
def get_order_review(order_id: str):
    """Checks if an order has already been reviewed."""
    token = None
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()

    try:
        review = db.get_review_for_order(order_id, token=token)
        return jsonify({
            "success": True,
            "data": review
        }), 200
    except DatabaseError as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500
