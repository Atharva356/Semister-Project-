"""
Farmer Portal Specific API Routes for AgriMandi.
Includes sales analytics, delivered revenue, and earnings breakdowns.
"""

import logging
from flask import Blueprint, jsonify, request, g
from auth import require_auth
from db import db, DatabaseError

logger = logging.getLogger("agrimandi.farmer")
farmer_bp = Blueprint("farmer", __name__, url_prefix="/api/farmer")


@farmer_bp.route("/earnings", methods=["GET"])
@require_auth
def get_farmer_earnings():
    """
    GET /api/farmer/earnings?period=weekly|daily
    Returns sales revenue from Delivered orders aggregated server-side as:
    list of { label, amount, orders } plus summary metrics:
    totalEarnings, totalOrders, bestSellingCrop.
    """
    if g.role != "farmer":
        return jsonify({
            "success": False,
            "error": "Only farmers can view sales earnings"
        }), 403

    period = request.args.get("period", "weekly")
    token = getattr(g, "token", None)

    try:
        earnings_data = db.get_farmer_earnings(
            farmer_id=g.user_id,
            period=period,
            token=token
        )
        return jsonify({
            "success": True,
            "period": earnings_data.get("period", period),
            "data": earnings_data.get("chart", []),
            "chart": earnings_data.get("chart", []),
            "totalEarnings": earnings_data.get("totalEarnings", 0),
            "totalOrders": earnings_data.get("totalOrders", 0),
            "bestSellingCrop": earnings_data.get("bestSellingCrop", "None"),
            "hasDeliveredOrders": earnings_data.get("hasDeliveredOrders", False)
        }), 200
    except DatabaseError as e:
        logger.error(f"Error fetching farmer earnings: {e}")
        return jsonify({
            "success": False,
            "error": "Failed to calculate earnings"
        }), 500
