"""
Search Suggestions Routes for AgriMandi API.
Provides fast, debounced autocomplete suggestions across crops, farmers, and locations,
with support for regional aliases (Marathi / Hindi).
"""

import logging
from flask import Blueprint, jsonify, request
from db import db, DatabaseError

logger = logging.getLogger("agrimandi.search")
search_bp = Blueprint("search", __name__, url_prefix="/api/search")

# Common regional aliases mapping local names to English/canonical crop names
CROP_ALIASES = {
    # Marathi / Hindi -> English
    "kanda": "onion",
    "kande": "onion",
    "pyaz": "onion",
    "pyaaz": "onion",
    "batata": "potato",
    "alu": "potato",
    "aloo": "potato",
    "tamatar": "tomato",
    "tamata": "tomato",
    "mirchi": "chilli",
    "mirch": "chilli",
    "adrak": "ginger",
    "aale": "ginger",
    "lasun": "garlic",
    "lahsun": "garlic",
    "gahu": "wheat",
    "gehun": "wheat",
    "tandul": "rice",
    "chawal": "rice",
    "bhat": "rice",
    "maka": "maize",
    "makka": "maize",
    "corn": "maize",
    "vangi": "brinjal",
    "baingan": "brinjal",
    "eggplant": "brinjal",
    "bhendi": "okra",
    "bhindi": "okra",
    "palak": "spinach",
    "methi": "fenugreek",
    "kothimbir": "coriander",
    "dhaniya": "coriander",
    "shevga": "drumstick",
    "tur": "pulses",
    "toor": "pulses",
    "moong": "pulses",
    "chana": "gram"
}


@search_bp.route("/suggestions", methods=["GET"])
def get_search_suggestions():
    """
    GET /api/search/suggestions?q=...
    Returns up to 6 matching suggestions grouped and ordered:
    Crop names -> Farmer names -> Locations.
    Supports regional crop alias resolution (e.g. kanda -> onion).
    """
    query = request.args.get("q", "").strip()
    if not query or len(query) < 1:
        return jsonify({
            "success": True,
            "query": "",
            "data": []
        }), 200

    q_lower = query.lower()

    # Determine search keywords including any regional aliases
    search_terms = {q_lower}
    for alias_key, target_crop in CROP_ALIASES.items():
        if alias_key in q_lower or q_lower in alias_key:
            search_terms.add(target_crop.lower())
        if target_crop in q_lower:
            search_terms.add(alias_key.lower())

    try:
        items, _ = db.get_all_produce(limit=250)
    except DatabaseError as e:
        logger.error(f"Error listing produce for search suggestions: {e}")
        return jsonify({
            "success": False,
            "error": "Failed to query suggestions"
        }), 500

    matched_crops = []
    seen_crops = set()

    matched_farmers = []
    seen_farmers = set()

    matched_locations = []
    seen_locations = set()

    for item in items:
        crop_name = item.get("name") or ""
        category = item.get("category") or ""
        farmer = item.get("farmerName") or item.get("farmer_name") or ""
        location = item.get("location") or ""

        # 1. Match Crop Names / Categories
        c_low = crop_name.lower()
        cat_low = category.lower()
        if any(term in c_low or term in cat_low for term in search_terms):
            if crop_name not in seen_crops:
                seen_crops.add(crop_name)
                matched_crops.append({
                    "type": "crop",
                    "value": crop_name,
                    "label": crop_name,
                    "category": category
                })

        # 2. Match Farmer Names
        f_low = farmer.lower()
        if any(term in f_low for term in search_terms):
            if farmer not in seen_farmers:
                seen_farmers.add(farmer)
                matched_farmers.append({
                    "type": "farmer",
                    "value": farmer,
                    "label": farmer
                })

        # 3. Match Locations
        l_low = location.lower()
        if any(term in l_low for term in search_terms):
            # Clean location string, e.g. "Nashik, Maharashtra" -> add "Nashik" or full location
            clean_loc = location.strip()
            if clean_loc not in seen_locations:
                seen_locations.add(clean_loc)
                matched_locations.append({
                    "type": "location",
                    "value": clean_loc,
                    "label": clean_loc
                })

    # Limit to at most 6 total suggestions, prioritizing crops, then farmers, then locations
    final_suggestions = []
    # Up to 4 crops
    final_suggestions.extend(matched_crops[:4])
    # Up to 2 farmers
    rem_slots = 6 - len(final_suggestions)
    if rem_slots > 0:
        final_suggestions.extend(matched_farmers[:min(rem_slots, 2)])
    # Up to remainder locations
    rem_slots = 6 - len(final_suggestions)
    if rem_slots > 0:
        final_suggestions.extend(matched_locations[:rem_slots])

    return jsonify({
        "success": True,
        "query": query,
        "matchedTerms": list(search_terms),
        "data": final_suggestions
    }), 200
