"""
Market Prices API Routes for AgriMandi.
Provides real-time mandi benchmarks, price suggestions, and historical chart statistics.
"""

import logging
from flask import Blueprint, jsonify, request
from db import db, DatabaseError

logger = logging.getLogger("agrimandi.market_prices")
market_prices_bp = Blueprint("market_prices", __name__, url_prefix="/api/market-prices")


@market_prices_bp.route("", methods=["GET"])
def get_market_prices():
    """
    Returns market price statistics (average, min, max, count, timeline data)
    Query parameters:
    - crop: string (case-insensitive, e.g. "Tomato")
    - unit: string (e.g. "Kg", "Quintal")
    - period: string ("week" or "month")
    - exclude_farmer_id: string (optional, excludes farmer's own listings)
    """
    crop = request.args.get("crop", "").strip()
    unit = request.args.get("unit", "").strip() or None
    period = request.args.get("period", "").strip().lower() or None
    exclude_farmer_id = request.args.get("exclude_farmer_id", "").strip() or None

    token = None
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()

    try:
        data = db.get_market_prices(
            crop=crop,
            unit=unit,
            period=period,
            exclude_farmer_id=exclude_farmer_id,
            token=token
        )
        return jsonify({
            "success": True,
            "data": data
        }), 200
    except DatabaseError as e:
        logger.error(f"Error fetching market prices: {e}", exc_info=True)
        return jsonify({
            "success": False,
            "error": "Failed to calculate market prices"
        }), 500
    except Exception as e:
        logger.error(f"Unexpected error in market prices: {e}", exc_info=True)
        return jsonify({
            "success": False,
            "error": "An error occurred retrieving market prices"
        }), 500
