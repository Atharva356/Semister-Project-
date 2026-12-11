"""
Centralized Input Validation for AgriMandi API.
Enforces data types, lengths, and valid enumeration values.
"""

from typing import Any, Dict, Optional, Tuple

VALID_CATEGORIES = {"Vegetables", "Fruits", "Grains", "Pulses", "Spices"}
VALID_UNITS = {"Kg", "Quintal", "Crates", "Ton"}
VALID_ORDER_STATUSES = {"Pending", "Confirmed", "Dispatched", "Delivered", "Cancelled", "Rejected"}
VALID_PAYMENT_METHODS = {"online", "cod"}

# State machine transitions
VALID_STATUS_TRANSITIONS = {
    "Pending": {"Confirmed", "Cancelled", "Rejected"},
    "Confirmed": {"Dispatched", "Cancelled"},
    "Dispatched": {"Delivered"},
    "Delivered": set(),
    "Cancelled": set(),
    "Rejected": set()
}

def validate_produce_create(data: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """Validates payload for creating new produce listing."""
    if not isinstance(data, dict):
        return False, "Payload must be a JSON object", None

    name = str(data.get("name", "")).strip()
    if not name or len(name) < 2 or len(name) > 100:
        return False, "Name is required and must be between 2 and 100 characters", None

    category = str(data.get("category", "")).strip()
    if category not in VALID_CATEGORIES:
        return False, f"Invalid category. Must be one of: {', '.join(sorted(VALID_CATEGORIES))}", None

    try:
        quantity = float(data.get("quantity", 0))
        if quantity <= 0:
            return False, "Quantity must be a positive number greater than 0", None
        if quantity > 1000000:
            return False, "Quantity exceeds realistic maximum limit", None
    except (ValueError, TypeError):
        return False, "Quantity must be a valid numeric value", None

    unit = str(data.get("unit", "Kg")).strip()
    if unit not in VALID_UNITS:
        return False, f"Invalid unit. Must be one of: {', '.join(sorted(VALID_UNITS))}", None

    try:
        price = float(data.get("price", 0))
        if price <= 0:
            return False, "Price must be a positive number greater than 0", None
        if price > 10000000:
            return False, "Price exceeds realistic maximum limit", None
    except (ValueError, TypeError):
        return False, "Price must be a valid numeric value", None

    location = str(data.get("location", "")).strip()
    if not location or len(location) < 2 or len(location) > 200:
        return False, "Harvest location is required (between 2 and 200 characters)", None

    image = data.get("image")
    if image is not None:
        image = str(image).strip()
        if image and not (image.startswith("http://") or image.startswith("https://") or image.startswith("data:image/")):
            return False, "Image must be a valid http/https URL or base64 data URI", None

    validated = {
        "name": name,
        "category": category,
        "quantity": round(quantity, 2),
        "unit": unit,
        "price": round(price, 2),
        "location": location,
        "image": image or None
    }
    return True, None, validated


def validate_produce_update(data: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """Validates payload for updating existing produce listing."""
    if not isinstance(data, dict) or not data:
        return False, "No update fields provided", None

    allowed_fields = {"name", "category", "quantity", "unit", "price", "location", "image"}
    updates = {}

    for key, value in data.items():
        if key not in allowed_fields:
            continue

        if key == "name":
            name = str(value).strip()
            if not name or len(name) < 2 or len(name) > 100:
                return False, "Name must be between 2 and 100 characters", None
            updates["name"] = name

        elif key == "category":
            category = str(value).strip()
            if category not in VALID_CATEGORIES:
                return False, f"Invalid category. Must be one of: {', '.join(sorted(VALID_CATEGORIES))}", None
            updates["category"] = category

        elif key == "quantity":
            try:
                qty = float(value)
                if qty <= 0:
                    return False, "Quantity must be greater than 0", None
                updates["quantity"] = round(qty, 2)
            except (ValueError, TypeError):
                return False, "Quantity must be a valid number", None

        elif key == "unit":
            unit = str(value).strip()
            if unit not in VALID_UNITS:
                return False, f"Invalid unit. Must be one of: {', '.join(sorted(VALID_UNITS))}", None
            updates["unit"] = unit

        elif key == "price":
            try:
                pr = float(value)
                if pr <= 0:
                    return False, "Price must be greater than 0", None
                updates["price"] = round(pr, 2)
            except (ValueError, TypeError):
                return False, "Price must be a valid number", None

        elif key == "location":
            loc = str(value).strip()
            if not loc or len(loc) < 2 or len(loc) > 200:
                return False, "Location must be between 2 and 200 characters", None
            updates["location"] = loc

        elif key == "image":
            img = str(value).strip() if value else None
            if img and not (img.startswith("http://") or img.startswith("https://") or img.startswith("data:image/")):
                return False, "Image must be a valid URL", None
            updates["image"] = img

    if not updates:
        return False, "No valid updatable fields provided", None

    return True, None, updates


def validate_order_create(data: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """Validates payload for creating an order."""
    if not isinstance(data, dict):
        return False, "Payload must be a JSON object", None

    produce_id = str(data.get("produceId") or data.get("produce_id") or "").strip()
    if not produce_id:
        return False, "Produce ID (produceId) is required", None

    try:
        quantity = float(data.get("quantity", 0))
        if quantity <= 0:
            return False, "Order quantity must be greater than 0", None
    except (ValueError, TypeError):
        return False, "Quantity must be a valid numeric value", None

    delivery_address = str(data.get("deliveryAddress") or data.get("delivery_address") or "").strip()
    if not delivery_address or len(delivery_address) < 5 or len(delivery_address) > 300:
        return False, "Delivery address is required (between 5 and 300 characters)", None

    raw_payment_method = data.get("paymentMethod") or data.get("payment_method") or "cod"
    payment_method = str(raw_payment_method).strip().lower()
    if payment_method not in VALID_PAYMENT_METHODS:
        return False, "Invalid payment method. Must be 'online' or 'cod'", None

    validated = {
        "produce_id": produce_id,
        "quantity": round(quantity, 2),
        "delivery_address": delivery_address,
        "payment_method": payment_method
    }
    return True, None, validated


def validate_status_transition(current_status: str, new_status: str, role: str) -> Tuple[bool, Optional[str]]:
    """Validates if status change is permitted according to role and state machine."""
    if new_status not in VALID_ORDER_STATUSES:
        return False, f"Invalid status: {new_status}. Allowed values: {', '.join(sorted(VALID_ORDER_STATUSES))}"

    if current_status == new_status:
        return True, None

    allowed_next = VALID_STATUS_TRANSITIONS.get(current_status, set())
    if new_status not in allowed_next:
        return False, f"Cannot transition order status from '{current_status}' to '{new_status}'"

    if role == "buyer":
        # Buyer may cancel pending order OR confirm receipt of dispatched order
        if current_status == "Pending" and new_status == "Cancelled":
            return True, None
        if current_status == "Dispatched" and new_status == "Delivered":
            return True, None
        return False, "Buyers can only cancel pending orders or confirm receipt of dispatched orders"

    return True, None


def validate_checkout_create(data: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """Validates batch cart checkout payload."""
    if not isinstance(data, dict):
        return False, "Payload must be a JSON object", None

    delivery_address = str(data.get("deliveryAddress") or data.get("delivery_address") or "").strip()
    if not delivery_address or len(delivery_address) < 5 or len(delivery_address) > 300:
        return False, "Delivery address is required (between 5 and 300 characters)", None

    raw_items = data.get("items")
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        return False, "Cart checkout requires at least one item in 'items'", None

    validated_items = []
    for idx, item in enumerate(raw_items):
        if not isinstance(item, dict):
            return False, f"Item at index {idx} must be an object", None

        produce_id = str(item.get("produceId") or item.get("produce_id") or "").strip()
        if not produce_id:
            return False, f"Produce ID is required for item at index {idx}", None

        try:
            qty = float(item.get("quantity", 0))
            if qty <= 0:
                return False, f"Quantity must be greater than zero for item at index {idx}", None
        except (ValueError, TypeError):
            return False, f"Invalid quantity for item at index {idx}", None

        validated_items.append({
            "produce_id": produce_id,
            "quantity": round(qty, 2)
        })

    raw_payment_method = data.get("paymentMethod") or data.get("payment_method") or "cod"
    payment_method = str(raw_payment_method).strip().lower()
    if payment_method not in VALID_PAYMENT_METHODS:
        return False, "Invalid payment method. Must be 'online' or 'cod'", None

    return True, None, {
        "delivery_address": delivery_address,
        "items": validated_items,
        "payment_method": payment_method
    }


def validate_review_create(data: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """Validates payload for submitting an order review."""
    if not isinstance(data, dict):
        return False, "Payload must be a JSON object", None

    order_id = str(data.get("orderId") or data.get("order_id") or "").strip()
    if not order_id:
        return False, "Order ID (orderId) is required", None

    raw_rating = data.get("rating")
    try:
        rating = int(raw_rating)
        if rating < 1 or rating > 5:
            return False, "Rating must be an integer between 1 and 5", None
    except (ValueError, TypeError):
        return False, "Rating must be a valid integer between 1 and 5", None

    comment = data.get("comment")
    if comment is not None:
        comment = str(comment).strip()
        if len(comment) > 300:
            return False, "Comment cannot exceed 300 characters", None
        if not comment:
            comment = None

    return True, None, {
        "order_id": order_id,
        "rating": rating,
        "comment": comment
    }


def validate_payment_create_order(data: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """Validates payload for creating a Razorpay payment order for one or more AgriMandi orders."""
    if not isinstance(data, dict):
        return False, "Payload must be a JSON object", None

    raw_order_ids = data.get("orderIds") or data.get("order_ids")
    single_order_id = data.get("orderId") or data.get("order_id")

    if raw_order_ids is None and single_order_id:
        raw_order_ids = [single_order_id]

    if not isinstance(raw_order_ids, list) or len(raw_order_ids) == 0:
        return False, "At least one order ID is required in 'orderIds'", None

    cleaned_ids = []
    seen = set()
    for oid in raw_order_ids:
        val = str(oid or "").strip()
        if not val:
            return False, "Order IDs cannot contain empty values", None
        if val not in seen:
            seen.add(val)
            cleaned_ids.append(val)

    return True, None, {"order_ids": cleaned_ids}


def validate_payment_verify(data: Dict[str, Any]) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """Validates payload for verifying a Razorpay payment signature."""
    if not isinstance(data, dict):
        return False, "Payload must be a JSON object", None

    rzp_order_id = str(data.get("razorpayOrderId") or data.get("razorpay_order_id") or "").strip()
    rzp_payment_id = str(data.get("razorpayPaymentId") or data.get("razorpay_payment_id") or "").strip()
    rzp_signature = str(data.get("razorpaySignature") or data.get("razorpay_signature") or "").strip()

    if not rzp_order_id:
        return False, "razorpayOrderId is required", None
    if not rzp_payment_id:
        return False, "razorpayPaymentId is required", None
    if not rzp_signature:
        return False, "razorpaySignature is required", None

    return True, None, {
        "razorpay_order_id": rzp_order_id,
        "razorpay_payment_id": rzp_payment_id,
        "razorpay_signature": rzp_signature
    }
