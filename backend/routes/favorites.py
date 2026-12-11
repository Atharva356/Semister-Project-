"""
Favorites and Saved Listings API Routes for AgriMandi.
Allows buyers to save preferred harvests and farmers.
"""

import logging
from flask import Blueprint, jsonify, request, g
from auth import require_auth
from db import db, DatabaseError

logger = logging.getLogger("agrimandi.favorites")
favorites_bp = Blueprint("favorites", __name__, url_prefix="/api/favorites")


@favorites_bp.route("", methods=["GET"])
@require_auth
def get_favorites():
    """Returns the list of favorited produce and farmers for the logged-in buyer."""
    if g.role != "buyer":
        return jsonify({
            "success": False,
            "error": "Only buyers can access saved favorites"
        }), 403

    token = getattr(g, "token", None)
    try:
        data = db.list_favorites(buyer_id=g.user_id, token=token)
        return jsonify({
            "success": True,
            "data": data
        }), 200
    except DatabaseError as e:
        logger.error(f"Error fetching favorites for buyer {g.user_id}: {e}")
        return jsonify({
            "success": False,
            "error": "Could not retrieve favorites"
        }), 500


@favorites_bp.route("", methods=["POST"])
@require_auth
def add_favorite():
    """Adds a produce listing or farmer to the buyer's favorites."""
    if g.role != "buyer":
        return jsonify({
            "success": False,
            "error": "Only buyers can save favorites"
        }), 403

    payload = request.get_json(silent=True) or {}
    produce_id = payload.get("produceId") or payload.get("produce_id")
    farmer_id = payload.get("farmerId") or payload.get("farmer_id")

    if not produce_id and not farmer_id:
        return jsonify({
            "success": False,
            "error": "Must provide produceId or farmerId to favorite"
        }), 400

    token = getattr(g, "token", None)
    try:
        fav = db.add_favorite(
            buyer_id=g.user_id,
            produce_id=produce_id,
            farmer_id=farmer_id,
            token=token
        )
        return jsonify({
            "success": True,
            "data": fav,
            "message": "Saved to favorites"
        }), 201
    except DatabaseError as e:
        err_msg = str(e)
        status_code = 409 if "already" in err_msg.lower() else 400
        return jsonify({
            "success": False,
            "error": err_msg
        }), status_code


@favorites_bp.route("", methods=["DELETE"])
@require_auth
def remove_favorite():
    """Removes a produce listing or farmer from the buyer's favorites."""
    if g.role != "buyer":
        return jsonify({
            "success": False,
            "error": "Only buyers can remove favorites"
        }), 403

    produce_id = request.args.get("produceId") or request.args.get("produce_id")
    farmer_id = request.args.get("farmerId") or request.args.get("farmer_id")

    if not produce_id and not farmer_id:
        payload = request.get_json(silent=True) or {}
        produce_id = payload.get("produceId") or payload.get("produce_id")
        farmer_id = payload.get("farmerId") or payload.get("farmer_id")

    if not produce_id and not farmer_id:
        return jsonify({
            "success": False,
            "error": "Must specify produceId or farmerId to remove from favorites"
        }), 400

    token = getattr(g, "token", None)
    try:
        removed = db.remove_favorite(
            buyer_id=g.user_id,
            produce_id=produce_id,
            farmer_id=farmer_id,
            token=token
        )
        return jsonify({
            "success": True,
            "removed": removed,
            "message": "Removed from favorites"
        }), 200
    except DatabaseError as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 400
