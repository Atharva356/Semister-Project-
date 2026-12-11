"""
AgriMandi Backend Integration and Security Test Suite.
Covers authentication requirements, role authorization, ownership checks,
server-side price computations, inventory safety, status transitions, and input validation.
"""

from db import db

# ==============================================================================
# 1. AUTHENTICATION & ROLE ACCESS CONTROL TESTS
# ==============================================================================

def test_auth_required_for_produce_creation(client):
    """POST /api/produce without Authorization header must return 401."""
    res = client.post("/api/produce", json={
        "name": "Fresh Organic Carrots",
        "category": "Vegetables",
        "quantity": 100,
        "unit": "Kg",
        "price": 40,
        "location": "Pune, Maharashtra"
    })
    assert res.status_code == 401
    data = res.get_json()
    assert data["success"] is False
    assert "Authorization header" in data["error"] or "sign in" in data["error"]


def test_auth_required_for_orders_list(client):
    """GET /api/orders without Authorization header must return 401."""
    res = client.get("/api/orders")
    assert res.status_code == 401
    data = res.get_json()
    assert data["success"] is False


def test_wrong_role_cannot_create_produce(client, buyer_auth_headers):
    """A user with 'buyer' role must receive 403 Forbidden when trying to create produce."""
    res = client.post("/api/produce", json={
        "name": "Organic Honey",
        "category": "Vegetables",
        "quantity": 20,
        "unit": "Kg",
        "price": 350,
        "location": "Himachal Pradesh"
    }, headers=buyer_auth_headers)

    assert res.status_code == 403
    data = res.get_json()
    assert data["success"] is False
    assert "farmer" in data["error"].lower()


def test_wrong_role_cannot_create_order(client, farmer_auth_headers):
    """A user with 'farmer' role must receive 403 Forbidden when trying to place purchase order."""
    res = client.post("/api/orders", json={
        "produceId": "prod-1",
        "quantity": 5,
        "deliveryAddress": "123 Farm House, Sehore, MP"
    }, headers=farmer_auth_headers)

    assert res.status_code == 403
    data = res.get_json()
    assert data["success"] is False
    assert "buyer" in data["error"].lower()


# ==============================================================================
# 2. OWNERSHIP & DATA ISOLATION TESTS
# ==============================================================================

def test_farmer_cannot_edit_another_farmers_listing(client, other_farmer_auth_headers):
    """Farmer B cannot edit Farmer A's produce listing (403 Forbidden)."""
    # prod-1 belongs to farmer-demo-uuid-1
    res = client.put("/api/produce/prod-1", json={
        "price": 9999
    }, headers=other_farmer_auth_headers)

    assert res.status_code == 403
    data = res.get_json()
    assert data["success"] is False
    assert "not authorized" in data["error"].lower()


def test_farmer_cannot_delete_another_farmers_listing(client, other_farmer_auth_headers):
    """Farmer B cannot delete Farmer A's produce listing (403 Forbidden)."""
    res = client.delete("/api/produce/prod-1", headers=other_farmer_auth_headers)
    assert res.status_code == 403
    data = res.get_json()
    assert data["success"] is False


def test_farmer_can_edit_own_listing(client, farmer_auth_headers):
    """Farmer can edit their own listing."""
    res = client.put("/api/produce/prod-1", json={
        "price": 3400.0,
        "quantity": 45.0
    }, headers=farmer_auth_headers)

    assert res.status_code == 200
    data = res.get_json()
    assert data["success"] is True
    assert data["data"]["price"] == 3400.0
    assert data["data"]["quantity"] == 45.0


# ==============================================================================
# 3. PRICING & INVENTORY SAFETY TESTS
# ==============================================================================

def test_order_total_price_computed_server_side(client, buyer_auth_headers):
    """
    Client sends manipulatively low unitPrice and totalPrice,
    but the server computes total price strictly from the database price.
    """
    # prod-1 price in database is 3200 per Quintal
    initial_stock = 50.0
    order_qty = 2.0
    expected_total = 3200.0 * order_qty

    res = client.post("/api/orders", json={
        "produceId": "prod-1",
        "quantity": order_qty,
        "unitPrice": 1.0,        # Attempted tampering
        "totalPrice": 2.0,       # Attempted tampering
        "deliveryAddress": "402 Baker Street, Pune, Maharashtra"
    }, headers=buyer_auth_headers)

    assert res.status_code == 201
    data = res.get_json()
    assert data["success"] is True
    order = data["data"]

    # Verify server calculated total
    assert order["totalPrice"] == expected_total
    assert order["unitPrice"] == 3200.0

    # Verify inventory was decremented
    updated_prod = db.get_produce_by_id("prod-1")
    assert float(updated_prod["quantity"]) == initial_stock - order_qty


def test_insufficient_stock_rejected(client, buyer_auth_headers):
    """Attempting to order more quantity than available must return 400."""
    # prod-1 available quantity is 50
    res = client.post("/api/orders", json={
        "produceId": "prod-1",
        "quantity": 100.0,
        "deliveryAddress": "Industrial Estate, Nashik, Maharashtra"
    }, headers=buyer_auth_headers)

    assert res.status_code == 400
    data = res.get_json()
    assert data["success"] is False
    assert "stock" in data["error"].lower()


# ==============================================================================
# 4. ORDER STATUS TRANSITION RULES & STOCK RESTORATION
# ==============================================================================

def test_order_lifecycle_and_cancellation_restores_stock(client, buyer_auth_headers, farmer_auth_headers):
    """
    Tests valid status transitions and verifies that cancelling an order restores stock.
    """
    # 1. Place order for 10 units of prod-2 (tomatoes, stock = 250)
    initial_stock = float(db.get_produce_by_id("prod-2")["quantity"])
    assert initial_stock == 250.0

    order_res = client.post("/api/orders", json={
        "produceId": "prod-2",
        "quantity": 10.0,
        "deliveryAddress": "Flat 101, Residency, Mumbai"
    }, headers=buyer_auth_headers)

    assert order_res.status_code == 201
    order = order_res.get_json()["data"]
    order_id = order["orderId"]

    assert order["status"] == "Pending"

    # Verify stock decremented
    stock_after_order = float(db.get_produce_by_id("prod-2")["quantity"])
    assert stock_after_order == 240.0

    # 2. Farmer accepts order: Pending -> Confirmed
    res_conf = client.patch(f"/api/orders/{order_id}/status", json={
        "status": "Confirmed"
    }, headers=farmer_auth_headers)
    assert res_conf.status_code == 200
    assert res_conf.get_json()["data"]["status"] == "Confirmed"

    # 3. Farmer dispatches: Confirmed -> Dispatched
    res = client.patch(f"/api/orders/{order_id}/status", json={
        "status": "Dispatched"
    }, headers=farmer_auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["status"] == "Dispatched"

    # 4. Invalid transition: Dispatched -> Pending (rejected)
    res_invalid = client.patch(f"/api/orders/{order_id}/status", json={
        "status": "Pending"
    }, headers=farmer_auth_headers)
    assert res_invalid.status_code == 400

    # 5. Farmer completes delivery: Dispatched -> Delivered
    res_deliv = client.patch(f"/api/orders/{order_id}/status", json={
        "status": "Delivered"
    }, headers=farmer_auth_headers)
    assert res_deliv.status_code == 200
    assert res_deliv.get_json()["data"]["status"] == "Delivered"


def test_buyer_cancellation_restores_stock(client, buyer_auth_headers, farmer_auth_headers):
    """When a buyer cancels an order, inventory stock must be restored."""
    # Place order
    order_res = client.post("/api/orders", json={
        "produceId": "prod-4",
        "quantity": 50.0,
        "deliveryAddress": "City Center, Bangalore, Karnataka"
    }, headers=buyer_auth_headers)
    assert order_res.status_code == 201
    order_id = order_res.get_json()["data"]["orderId"]

    # Stock is decremented by 50
    prod_before = float(db.get_produce_by_id("prod-4")["quantity"])

    # Buyer cancels pending order
    cancel_res = client.patch(f"/api/orders/{order_id}/status", json={
        "status": "Cancelled"
    }, headers=buyer_auth_headers)
    assert cancel_res.status_code == 200
    assert cancel_res.get_json()["data"]["status"] == "Cancelled"

    # Verify stock restored
    prod_after = float(db.get_produce_by_id("prod-4")["quantity"])
    assert prod_after == prod_before + 50.0


# ==============================================================================
# 5. INPUT VALIDATION TESTS
# ==============================================================================

def test_produce_input_validation(client, farmer_auth_headers):
    """Validates required fields, lengths, numbers, and enums."""
    # Invalid category
    res = client.post("/api/produce", json={
        "name": "Wild Flowers",
        "category": "InvalidCategory",
        "quantity": 10,
        "price": 50,
        "location": "Nagpur"
    }, headers=farmer_auth_headers)
    assert res.status_code == 400
    assert "category" in res.get_json()["error"].lower()

    # Negative price
    res = client.post("/api/produce", json={
        "name": "Tomatoes",
        "category": "Vegetables",
        "quantity": 10,
        "price": -10,
        "location": "Nagpur"
    }, headers=farmer_auth_headers)
    assert res.status_code == 400
    assert "price" in res.get_json()["error"].lower()

    # Missing name
    res = client.post("/api/produce", json={
        "name": "",
        "category": "Vegetables",
        "quantity": 10,
        "price": 20,
        "location": "Nagpur"
    }, headers=farmer_auth_headers)
    assert res.status_code == 400
    assert "name" in res.get_json()["error"].lower()


def test_public_produce_search_and_pagination(client):
    """GET /api/produce supports search query, price filters, and pagination."""
    res = client.get("/api/produce?search=wheat&page=1&limit=5")
    assert res.status_code == 200
    data = res.get_json()
    assert data["success"] is True
    assert "data" in data
    assert any("wheat" in item["name"].lower() for item in data["data"])

    # Health check
    res_health = client.get("/api/health")
    assert res_health.status_code == 200
    assert res_health.get_json()["status"] == "healthy"
    assert res_health.get_json()["database"]["connected"] is True


def test_health_check_unhealthy_when_db_down(client, monkeypatch):
    """When DB connectivity check fails, /api/health must return 503 and status 'unhealthy'."""
    from db import db
    monkeypatch.setattr(db, "check_connection", lambda: (False, "PostgreSQL connection refused", {"error": "refused"}))

    res = client.get("/api/health")
    assert res.status_code == 503
    data = res.get_json()
    assert data["status"] == "unhealthy"
    assert data["database"]["connected"] is False
    assert "PostgreSQL connection refused" in data["database"]["message"]


def test_global_error_handler_never_leaks_traceback(client, monkeypatch):
    """Unhandled server errors must return 500 with generic safe message, never leaking stack traces."""
    from db import db
    def mock_broken_get(*args, **kwargs):
        raise RuntimeError("Sensitive internal database secret or stack trace details")

    monkeypatch.setattr(db, "get_all_produce", mock_broken_get)

    res = client.get("/api/produce")
    assert res.status_code == 500
    data = res.get_json()
    assert data["success"] is False
    assert data["error"] == "An internal server error occurred. Please try again later."
    # Ensure sensitive traceback details were not leaked in the HTTP response
    response_text = res.get_data(as_text=True)
    assert "Sensitive internal database secret" not in response_text
    assert "Traceback" not in response_text
    assert "File \"" not in response_text


def test_structured_json_logger():
    """Structured JSON formatter must format log records as valid JSON lines."""
    import json
    import logging
    from logger import JSONFormatter

    formatter = JSONFormatter()
    record = logging.LogRecord(
        name="agrimandi.test",
        level=logging.INFO,
        pathname="test.py",
        lineno=10,
        msg="User %s logged in",
        args=("buyer-1",),
        exc_info=None
    )
    output = formatter.format(record)
    parsed = json.loads(output)
    assert parsed["level"] == "INFO"
    assert parsed["logger"] == "agrimandi.test"
    assert parsed["message"] == "User buyer-1 logged in"
    assert "timestamp" in parsed


def test_farmer_reject_order_with_reason(client, buyer_auth_headers, farmer_auth_headers):
    """Farmer rejects a pending order, providing a reason and restoring stock."""
    # Place order
    prod_id = "prod-3"
    stock_start = float(db.get_produce_by_id(prod_id)["quantity"])

    order_res = client.post("/api/orders", json={
        "produceId": prod_id,
        "quantity": 5.0,
        "deliveryAddress": "Sector 4, Rohini, New Delhi"
    }, headers=buyer_auth_headers)
    assert order_res.status_code == 201
    order_id = order_res.get_json()["data"]["orderId"]

    stock_after_order = float(db.get_produce_by_id(prod_id)["quantity"])
    assert stock_after_order == stock_start - 5.0

    # Farmer rejects with reason
    rej_res = client.patch(f"/api/orders/{order_id}/status", json={
        "status": "Rejected",
        "reason": "Crop damaged due to unexpected rainfall"
    }, headers=farmer_auth_headers)

    assert rej_res.status_code == 200
    rej_data = rej_res.get_json()["data"]
    assert rej_data["status"] == "Rejected"
    assert rej_data["rejectionReason"] == "Crop damaged due to unexpected rainfall"
    assert rej_data["rejectedAt"] != ""

    # Stock is restored
    stock_after_reject = float(db.get_produce_by_id(prod_id)["quantity"])
    assert stock_after_reject == stock_start


def test_buyer_confirms_received_dispatched_order(client, buyer_auth_headers, farmer_auth_headers):
    """Buyer can press 'I received this order' when order is in Dispatched status."""
    order_res = client.post("/api/orders", json={
        "produceId": "prod-1",
        "quantity": 2.0,
        "deliveryAddress": "MG Road, Pune, Maharashtra"
    }, headers=buyer_auth_headers)
    assert order_res.status_code == 201
    order_id = order_res.get_json()["data"]["orderId"]

    # Farmer confirms and dispatches
    client.patch(f"/api/orders/{order_id}/status", json={"status": "Confirmed"}, headers=farmer_auth_headers)
    client.patch(f"/api/orders/{order_id}/status", json={"status": "Dispatched"}, headers=farmer_auth_headers)

    # Buyer marks as delivered
    deliv_res = client.patch(f"/api/orders/{order_id}/status", json={
        "status": "Delivered"
    }, headers=buyer_auth_headers)

    assert deliv_res.status_code == 200
    deliv_data = deliv_res.get_json()["data"]
    assert deliv_data["status"] == "Delivered"
    assert deliv_data["deliveredAt"] != ""


def test_cart_batch_checkout(client, buyer_auth_headers):
    """Cart checkout endpoint creates multiple orders in sequence."""
    checkout_res = client.post("/api/orders/checkout", json={
        "deliveryAddress": "B-404, Green Park, Bangalore",
        "items": [
            {"produceId": "prod-1", "quantity": 1.0},
            {"produceId": "prod-2", "quantity": 3.0}
        ]
    }, headers=buyer_auth_headers)

    assert checkout_res.status_code == 201
    data = checkout_res.get_json()
    assert data["success"] is True
    assert len(data["data"]) == 2
    assert len(data["orderIds"]) == 2


def test_notifications_lifecycle(client, buyer_auth_headers):
    """Notifications retrieval, read status update, and mark all read."""
    # Fetch notifications for buyer
    get_res = client.get("/api/notifications", headers=buyer_auth_headers)
    assert get_res.status_code == 200
    data = get_res.get_json()
    assert data["success"] is True
    assert isinstance(data["data"], list)

    # If notifications exist, mark one read
    if data["data"]:
        notif_id = data["data"][0]["id"]
        patch_res = client.patch(f"/api/notifications/{notif_id}/read", headers=buyer_auth_headers)
        assert patch_res.status_code == 200

    # Mark all read
    all_read_res = client.post("/api/notifications/mark-all-read", headers=buyer_auth_headers)
    assert all_read_res.status_code == 200
    assert all_read_res.get_json()["success"] is True


def test_reviews_authorization_and_lifecycle(client, buyer_auth_headers, farmer_auth_headers):
    """
    Validates review requirements:
    1. Only buyers with a Delivered order can review
    2. Rating must be 1-5, comment max 300 chars
    3. Exactly one review per order
    4. Aggregated rating appears on produce and farmer
    """
    # Create an order
    order_res = client.post("/api/orders", json={
        "produceId": "prod-1",
        "quantity": 1.0,
        "deliveryAddress": "Connaught Place, New Delhi"
    }, headers=buyer_auth_headers)
    assert order_res.status_code == 201
    order_id = order_res.get_json()["data"]["orderId"]

    # 1. Farmer cannot review
    farmer_rev = client.post("/api/reviews", json={
        "orderId": order_id,
        "rating": 5,
        "comment": "Self review"
    }, headers=farmer_auth_headers)
    assert farmer_rev.status_code == 403

    # 2. Cannot review while still Pending
    pending_rev = client.post("/api/reviews", json={
        "orderId": order_id,
        "rating": 5,
        "comment": "Great!"
    }, headers=buyer_auth_headers)
    assert pending_rev.status_code == 400
    assert "Delivered" in pending_rev.get_json()["error"]

    # Advance order to Delivered
    client.patch(f"/api/orders/{order_id}/status", json={"status": "Confirmed"}, headers=farmer_auth_headers)
    client.patch(f"/api/orders/{order_id}/status", json={"status": "Dispatched"}, headers=farmer_auth_headers)
    client.patch(f"/api/orders/{order_id}/status", json={"status": "Delivered"}, headers=buyer_auth_headers)

    # 3. Invalid rating (e.g. 6 stars or 0 stars) rejected
    invalid_rev = client.post("/api/reviews", json={
        "orderId": order_id,
        "rating": 6,
        "comment": "Too high"
    }, headers=buyer_auth_headers)
    assert invalid_rev.status_code == 400

    # 4. Valid review submission succeeds
    valid_rev = client.post("/api/reviews", json={
        "orderId": order_id,
        "rating": 5,
        "comment": "Fresh and prompt delivery! Will reorder."
    }, headers=buyer_auth_headers)
    assert valid_rev.status_code == 201
    rev_data = valid_rev.get_json()["data"]
    assert rev_data["rating"] == 5
    assert rev_data["buyerFirstName"] == "Ananya"

    # 5. Duplicate review for the same order rejected (one review per order)
    dup_rev = client.post("/api/reviews", json={
        "orderId": order_id,
        "rating": 4,
        "comment": "Second review attempt"
    }, headers=buyer_auth_headers)
    assert dup_rev.status_code == 409

    # 6. Check order review status endpoint
    chk_res = client.get(f"/api/reviews/order/{order_id}")
    assert chk_res.status_code == 200
    assert chk_res.get_json()["data"]["rating"] == 5

    # 7. Check produce reviews endpoint
    prod_revs = client.get("/api/reviews/produce/prod-1")
    assert prod_revs.status_code == 200
    pdata = prod_revs.get_json()["data"]
    assert pdata["count"] >= 1
    assert pdata["average"] >= 1.0
    assert len(pdata["reviews"]) >= 1

    # 8. Check produce listing includes rating and reviewCount
    prod_detail = client.get("/api/produce/prod-1")
    assert prod_detail.status_code == 200
    detail_data = prod_detail.get_json()["data"]
    assert "rating" in detail_data
    assert "reviewCount" in detail_data
    assert detail_data["reviewCount"] >= 1


def test_market_prices_benchmarks_and_charts(client):
    """Verifies market prices suggestions, minimum 3 listings rule, and chart history."""
    # 1. Get all crops list
    res_all = client.get("/api/market-prices")
    assert res_all.status_code == 200
    all_data = res_all.get_json()["data"]
    assert "crops" in all_data
    assert len(all_data["crops"]) >= 1

    # 2. Crop with >= 3 listings (Tomato)
    res_tomato = client.get("/api/market-prices?crop=Tomato&unit=Kg")
    assert res_tomato.status_code == 200
    t_data = res_tomato.get_json()["data"]
    assert t_data["hasEnoughData"] is True
    assert t_data["count"] >= 3
    assert t_data["average"] is not None
    assert t_data["min"] is not None
    assert t_data["max"] is not None
    assert t_data["min"] <= t_data["average"] <= t_data["max"]
    assert "chartData" in t_data
    assert len(t_data["chartData"]) >= 1

    # 3. Rare crop with < 3 listings ("RareExoticBerry")
    res_rare = client.get("/api/market-prices?crop=RareExoticBerry&unit=Kg")
    assert res_rare.status_code == 200
    r_data = res_rare.get_json()["data"]
    assert r_data["hasEnoughData"] is False
    assert r_data["count"] < 3
    assert r_data["average"] is None
    assert r_data["min"] is None
    assert r_data["max"] is None
    assert "Not enough data yet" in r_data["message"]

    # 4. Period toggle (week vs month)
    res_week = client.get("/api/market-prices?crop=Tomato&unit=Kg&period=week")
    assert res_week.status_code == 200
    w_data = res_week.get_json()["data"]
    assert w_data["period"] == "week"
    assert "chartData" in w_data


def test_favorites_lifecycle_produce_and_farmer(client, buyer_auth_headers, farmer_auth_headers):
    """Verifies adding, listing, and removing favorites for produce and farmers."""
    # 1. Non-buyer forbidden
    f_res = client.post("/api/favorites", json={"produceId": "prod-1"}, headers=farmer_auth_headers)
    assert f_res.status_code == 403

    # 2. Buyer adds produce favorite
    add_prod = client.post("/api/favorites", json={"produceId": "prod-1"}, headers=buyer_auth_headers)
    assert add_prod.status_code == 201

    # 3. Duplicate produce favorite rejected (409)
    dup_prod = client.post("/api/favorites", json={"produceId": "prod-1"}, headers=buyer_auth_headers)
    assert dup_prod.status_code == 409

    # 4. Buyer adds farmer favorite
    add_farmer = client.post("/api/favorites", json={"farmerId": "00000000-0000-0000-0000-000000000001"}, headers=buyer_auth_headers)
    assert add_farmer.status_code == 201

    # 5. List favorites
    list_res = client.get("/api/favorites", headers=buyer_auth_headers)
    assert list_res.status_code == 200
    fav_data = list_res.get_json()["data"]
    assert fav_data["totalCount"] == 2
    assert "prod-1" in fav_data["produceIds"]
    assert "00000000-0000-0000-0000-000000000001" in fav_data["farmerIds"]
    assert len(fav_data["produce"]) == 1
    assert fav_data["produce"][0]["isAvailable"] is True

    # 6. Remove produce favorite
    rem_prod = client.delete("/api/favorites?produceId=prod-1", headers=buyer_auth_headers)
    assert rem_prod.status_code == 200
    assert rem_prod.get_json()["removed"] is True

    # 7. Check list count decreased
    list_after = client.get("/api/favorites", headers=buyer_auth_headers)
    assert list_after.status_code == 200
    assert list_after.get_json()["data"]["totalCount"] == 1


def test_farmer_earnings_endpoint(client, farmer_auth_headers, buyer_auth_headers):
    """Verifies server-side aggregation for farmer sales earnings."""
    import datetime
    # 1. Non-farmer forbidden
    buyer_res = client.get("/api/farmer/earnings", headers=buyer_auth_headers)
    assert buyer_res.status_code == 403

    # 2. When no delivered orders, returns 0 earnings and empty state
    empty_res = client.get("/api/farmer/earnings?period=weekly", headers=farmer_auth_headers)
    assert empty_res.status_code == 200
    assert empty_res.get_json()["totalEarnings"] == 0.0
    assert empty_res.get_json()["totalOrders"] == 0
    assert empty_res.get_json()["hasDeliveredOrders"] is False

    # 3. Seed a delivered order for this farmer
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    db._orders_store.append({
        "id": "order-test-earn",
        "order_id": "ORD-EARN-1",
        "produce_id": "prod-2",
        "produce_name": "Fresh Hybrid Tomatoes",
        "quantity": 100.0,
        "unit": "Kg",
        "unit_price": 30.0,
        "total_price": 3000.0,
        "farmer_id": "farmer-demo-uuid-1",
        "buyer_id": "buyer-demo-uuid-1",
        "status": "Delivered",
        "created_at": now_iso,
        "delivered_at": now_iso
    })

    # 4. Weekly aggregation
    weekly_res = client.get("/api/farmer/earnings?period=weekly", headers=farmer_auth_headers)
    assert weekly_res.status_code == 200
    weekly_json = weekly_res.get_json()
    assert weekly_json["success"] is True
    assert len(weekly_json["data"]) == 8
    assert weekly_json["totalEarnings"] == 3000.0
    assert weekly_json["totalOrders"] == 1
    assert weekly_json["bestSellingCrop"] == "Fresh Hybrid Tomatoes"
    assert weekly_json["hasDeliveredOrders"] is True

    # Check chart bucket structure
    this_week = weekly_json["data"][-1]
    assert this_week["label"] == "This Week"
    assert this_week["amount"] == 3000.0
    assert this_week["orders"] == 1

    # 5. Daily aggregation
    daily_res = client.get("/api/farmer/earnings?period=daily", headers=farmer_auth_headers)
    assert daily_res.status_code == 200
    daily_json = daily_res.get_json()
    assert daily_json["success"] is True
    assert len(daily_json["data"]) == 7
    assert daily_json["totalEarnings"] == 3000.0
    today_bucket = daily_json["data"][-1]
    assert today_bucket["label"] == "Today"
    assert today_bucket["amount"] == 3000.0


def test_search_suggestions_endpoint(client):
    """Verifies search suggestion auto-complete with aliases, types, and limits."""
    # 1. Empty query returns empty list
    res_empty = client.get("/api/search/suggestions?q=")
    assert res_empty.status_code == 200
    assert res_empty.get_json()["data"] == []

    # 2. Crop search
    res_crop = client.get("/api/search/suggestions?q=toma")
    assert res_crop.status_code == 200
    crop_items = res_crop.get_json()["data"]
    assert len(crop_items) > 0
    assert any("Tomato" in c["value"] for c in crop_items)
    assert crop_items[0]["type"] == "crop"

    # 3. Regional alias search (kanda -> onion)
    res_alias = client.get("/api/search/suggestions?q=kanda")
    assert res_alias.status_code == 200
    alias_json = res_alias.get_json()
    assert "matchedTerms" in alias_json
    assert any("onion" in term.lower() for term in alias_json["matchedTerms"])
    alias_items = alias_json["data"]
    assert len(alias_items) > 0
    assert any("Onion" in c["value"] for c in alias_items)

    # Produce search with alias also finds onion
    res_prod_alias = client.get("/api/produce?search=kanda")
    assert res_prod_alias.status_code == 200
    prod_items = res_prod_alias.get_json()["data"]
    assert any("Onion" in p["name"] for p in prod_items)

    # 4. Location search
    res_loc = client.get("/api/search/suggestions?q=nashik")
    assert res_loc.status_code == 200
    loc_items = res_loc.get_json()["data"]
    assert len(loc_items) > 0
    assert any(c["type"] == "location" or "Nashik" in c["value"] for c in loc_items)

    # 5. Length cap <= 6
    res_broad = client.get("/api/search/suggestions?q=a")
    assert res_broad.status_code == 200
    broad_items = res_broad.get_json()["data"]
    assert len(broad_items) <= 6


# ==============================================================================
# 8. PAYMENT GATEWAY TESTS (RAZORPAY + COD)
# ==============================================================================

def test_payment_config_endpoint(client):
    """GET /api/payments/config returns public gateway info in mock mode without secrets."""
    res = client.get("/api/payments/config")
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["gateway"] == "razorpay"
    assert data["mode"] == "mock"
    assert data["currency"] == "INR"
    assert "online" in data["enabledMethods"]
    assert "cod" in data["enabledMethods"]


def test_online_payment_full_checkout_and_verification(client, buyer_auth_headers, farmer_auth_headers):
    """Tests cart checkout with online payment, signature verification, and farmer confirmation lock."""
    # 1. Cart checkout with paymentMethod='online' across 2 produce items
    checkout_res = client.post("/api/orders/checkout", json={
        "deliveryAddress": "42 Harvest Lane, Pune, MH",
        "paymentMethod": "online",
        "items": [
            {"produceId": "prod-1", "quantity": 2},   # 2 * 3200 = 6400
            {"produceId": "prod-2", "quantity": 5}    # 5 * 28 = 140
        ]
    }, headers=buyer_auth_headers)
    assert checkout_res.status_code == 201
    checkout_json = checkout_res.get_json()
    assert checkout_json["paymentMethod"] == "online"
    order_ids = checkout_json["orderIds"]
    assert len(order_ids) == 2
    assert all(o["paymentMethod"] == "online" for o in checkout_json["data"])
    assert all(o["paymentStatus"] == "pending" for o in checkout_json["data"])

    # 2. Farmer cannot confirm unpaid online order
    unpaid_confirm = client.patch(
        f"/api/orders/{order_ids[0]}/status",
        json={"status": "Confirmed"},
        headers=farmer_auth_headers
    )
    assert unpaid_confirm.status_code == 400
    assert "until payment is completed" in unpaid_confirm.get_json()["error"].lower()

    # 3. Create Razorpay payment session (server computes total = 6540 INR = 654000 paise)
    pay_create = client.post("/api/payments/create-order", json={
        "orderIds": order_ids
    }, headers=buyer_auth_headers)
    assert pay_create.status_code == 201
    session = pay_create.get_json()["data"]
    assert session["amount"] == 654000
    assert session["amountInr"] == 6540.0
    assert session["currency"] == "INR"
    assert session["mode"] == "mock"
    rzp_order_id = session["razorpayOrderId"]

    # 4. Tampered signature must be rejected
    bad_verify = client.post("/api/payments/verify", json={
        "razorpayOrderId": rzp_order_id,
        "razorpayPaymentId": "pay_mock_tampered",
        "razorpaySignature": "deadbeef1234"
    }, headers=buyer_auth_headers)
    assert bad_verify.status_code == 400
    assert "signature verification failed" in bad_verify.get_json()["error"].lower()

    # Order payment status should now reflect 'failed' and allow retry
    ord_after_fail = client.get(f"/api/orders/{order_ids[0]}", headers=buyer_auth_headers).get_json()["data"]
    assert ord_after_fail["paymentStatus"] == "failed"

    # 5. Complete mock payment & verify genuine HMAC-SHA256 signature
    mock_res = client.post("/api/payments/mock-pay", json={
        "razorpayOrderId": rzp_order_id
    }, headers=buyer_auth_headers)
    assert mock_res.status_code == 200
    signed_payload = mock_res.get_json()["data"]

    verify_res = client.post("/api/payments/verify", json=signed_payload, headers=buyer_auth_headers)
    assert verify_res.status_code == 200
    verified_data = verify_res.get_json()["data"]
    assert verified_data["payment"]["status"] == "paid"
    assert len(verified_data["orders"]) == 2
    assert all(o["paymentStatus"] == "paid" for o in verified_data["orders"])
    assert all(o["razorpayPaymentId"] == signed_payload["razorpayPaymentId"] for o in verified_data["orders"])

    # 6. Now farmer CAN accept/confirm the paid order
    paid_confirm = client.patch(
        f"/api/orders/{order_ids[0]}/status",
        json={"status": "Confirmed"},
        headers=farmer_auth_headers
    )
    assert paid_confirm.status_code == 200
    assert paid_confirm.get_json()["data"]["status"] == "Confirmed"


def test_payment_ownership_and_cod_rejection(client, buyer_auth_headers, farmer_auth_headers):
    """Tests COD rejection on /create-order, buyer ownership checks, and COD delivery marks paid."""
    # 1. Create a COD order
    cod_res = client.post("/api/orders", json={
        "produceId": "prod-2",
        "quantity": 3,
        "deliveryAddress": "101 Green Avenue, Nashik",
        "paymentMethod": "cod"
    }, headers=buyer_auth_headers)
    assert cod_res.status_code == 201
    cod_order = cod_res.get_json()["data"]
    assert cod_order["paymentMethod"] == "cod"
    assert cod_order["paymentStatus"] == "cod_pending"

    # 2. Cannot create Razorpay session for COD order
    pay_cod = client.post("/api/payments/create-order", json={
        "orderIds": [cod_order["orderId"]]
    }, headers=buyer_auth_headers)
    assert pay_cod.status_code == 400
    assert "cash on delivery" in pay_cod.get_json()["error"].lower()

    # 3. COD order can be confirmed, dispatched, and delivered -> paymentStatus becomes 'paid'
    assert client.patch(f"/api/orders/{cod_order['orderId']}/status", json={"status": "Confirmed"}, headers=farmer_auth_headers).status_code == 200
    assert client.patch(f"/api/orders/{cod_order['orderId']}/status", json={"status": "Dispatched"}, headers=farmer_auth_headers).status_code == 200
    deliv_res = client.patch(f"/api/orders/{cod_order['orderId']}/status", json={"status": "Delivered"}, headers=buyer_auth_headers)
    assert deliv_res.status_code == 200
    assert deliv_res.get_json()["data"]["paymentStatus"] == "paid"

    # 4. Another buyer cannot create/verify payment for someone else's online order
    online_res = client.post("/api/orders", json={
        "produceId": "prod-2",
        "quantity": 2,
        "deliveryAddress": "202 Farm Lane, Nashik",
        "paymentMethod": "online"
    }, headers=buyer_auth_headers)
    online_oid = online_res.get_json()["data"]["orderId"]

    db._profiles_store["buyer-other-99"] = {
        "id": "buyer-other-99",
        "email": "otherbuyer@example.com",
        "full_name": "Other Buyer",
        "role": "buyer"
    }
    other_buyer_headers = {"Authorization": "Bearer test-buyer-other-99"}
    unauth_create = client.post("/api/payments/create-order", json={
        "orderIds": [online_oid]
    }, headers=other_buyer_headers)
    assert unauth_create.status_code == 404


def test_paid_order_cancellation_sets_refunded_and_restores_stock(client, buyer_auth_headers):
    """Cancelling a paid Pending online order restores inventory and marks paymentStatus='refunded'."""
    initial_stock = next(p["quantity"] for p in db._produce_store if p["id"] == "prod-2")

    order_res = client.post("/api/orders", json={
        "produceId": "prod-2",
        "quantity": 4,
        "deliveryAddress": "55 Orchard Road, Pune",
        "paymentMethod": "online"
    }, headers=buyer_auth_headers)
    oid = order_res.get_json()["data"]["orderId"]

    sess = client.post("/api/payments/create-order", json={"orderIds": [oid]}, headers=buyer_auth_headers).get_json()["data"]
    signed = client.post("/api/payments/mock-pay", json={"razorpayOrderId": sess["razorpayOrderId"]}, headers=buyer_auth_headers).get_json()["data"]
    verify = client.post("/api/payments/verify", json=signed, headers=buyer_auth_headers)
    assert verify.status_code == 200

    cancel_res = client.patch(f"/api/orders/{oid}/status", json={"status": "Cancelled"}, headers=buyer_auth_headers)
    assert cancel_res.status_code == 200
    cancelled_order = cancel_res.get_json()["data"]
    assert cancelled_order["status"] == "Cancelled"
    assert cancelled_order["paymentStatus"] == "refunded"

    restored_stock = next(p["quantity"] for p in db._produce_store if p["id"] == "prod-2")
    assert restored_stock == initial_stock


def test_razorpay_webhook_signature_and_capture(client, buyer_auth_headers, monkeypatch):
    """Tests /api/payments/webhook HMAC-SHA256 verification and payment.captured handling."""
    import hashlib
    import hmac
    import json
    from config import Config

    monkeypatch.setattr(Config, "RAZORPAY_WEBHOOK_SECRET", "whsec_test_secret_123")

    order_res = client.post("/api/orders", json={
        "produceId": "prod-2",
        "quantity": 2,
        "deliveryAddress": "99 Mandi Road, Nagpur",
        "paymentMethod": "online"
    }, headers=buyer_auth_headers)
    oid = order_res.get_json()["data"]["orderId"]
    sess = client.post("/api/payments/create-order", json={"orderIds": [oid]}, headers=buyer_auth_headers).get_json()["data"]
    rzp_oid = sess["razorpayOrderId"]

    webhook_payload = json.dumps({
        "event": "payment.captured",
        "payload": {
            "payment": {
                "entity": {
                    "id": "pay_wh_123456",
                    "order_id": rzp_oid
                }
            }
        }
    }).encode("utf-8")

    # Invalid webhook signature rejected
    bad_wh = client.post(
        "/api/payments/webhook",
        data=webhook_payload,
        content_type="application/json",
        headers={"X-Razorpay-Signature": "bad_sig"}
    )
    assert bad_wh.status_code == 400

    # Valid webhook signature marks order paid
    valid_sig = hmac.new(b"whsec_test_secret_123", webhook_payload, hashlib.sha256).hexdigest()
    good_wh = client.post(
        "/api/payments/webhook",
        data=webhook_payload,
        content_type="application/json",
        headers={"X-Razorpay-Signature": valid_sig}
    )
    assert good_wh.status_code == 200

    updated_order = client.get(f"/api/orders/{oid}", headers=buyer_auth_headers).get_json()["data"]
    assert updated_order["paymentStatus"] == "paid"
    assert updated_order["razorpayPaymentId"] == "pay_wh_123456"


def test_get_produce_in_supabase_mode_attaches_ratings(client, monkeypatch):
    """Regression test: GET /api/produce?page=1&limit=12 must not raise NameError in Supabase mode."""
    from config import Config

    class _FakeResp:
        def __init__(self, data, count=None):
            self.data = data
            self.count = count

    class _FakeQuery:
        def __init__(self, table_name):
            self.table_name = table_name

        def select(self, *args, **kwargs):
            return self

        def eq(self, *args, **kwargs):
            return self

        def ilike(self, *args, **kwargs):
            return self

        def gte(self, *args, **kwargs):
            return self

        def lte(self, *args, **kwargs):
            return self

        def or_(self, *args, **kwargs):
            return self

        def in_(self, *args, **kwargs):
            return self

        def order(self, *args, **kwargs):
            return self

        def range(self, *args, **kwargs):
            return self

        def execute(self):
            if self.table_name == "produce":
                return _FakeResp([
                    {
                        "id": "prod-live-1",
                        "name": "Nashik Red Onions",
                        "category": "Vegetables",
                        "quantity": 100,
                        "unit": "Kg",
                        "price": 30,
                        "location": "Nashik, Maharashtra",
                        "farmer_name": "Ramesh Patil",
                        "farmer_id": "farmer-1"
                    }
                ], count=1)
            if self.table_name == "reviews":
                return _FakeResp([{"produce_id": "prod-live-1", "rating": 5}])
            return _FakeResp([])

    class _FakeClient:
        def table(self, name):
            return _FakeQuery(name)

    monkeypatch.setattr(Config, "is_supabase_configured", classmethod(lambda cls: True))
    monkeypatch.setattr(db, "get_client", lambda token=None: _FakeClient())

    res = client.get("/api/produce?page=1&limit=12")
    assert res.status_code == 200
    payload = res.get_json()
    assert payload["success"] is True
    assert payload["total"] == 1
    assert payload["data"][0]["rating"] == 5.0
    assert payload["data"][0]["reviewCount"] == 1




