"""
Database Access Layer for AgriMandi Backend.
Connects to Supabase with per-request user JWTs so Row Level Security (RLS) applies,
or runs an explicit in-memory data store when Config.USE_MEMORY_DB=True.
"""

import datetime
import logging
import uuid
from typing import Any, Dict, List, Optional, Tuple
from config import Config

logger = logging.getLogger("agrimandi.db")

class DatabaseError(Exception):
    """Raised when an operation against the underlying database fails."""
    pass


# ------------------------------------------------------------------------------
# Default Seed Catalog (used by in-memory dev mode)
# ------------------------------------------------------------------------------
COMMON_CROP_ALIASES: Dict[str, str] = {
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

DEMO_FARMER_ID = "farmer-demo-uuid-1"
DEMO_BUYER_ID = "buyer-demo-uuid-1"

INITIAL_PROFILES: List[Dict[str, Any]] = [
    {
        "id": DEMO_FARMER_ID,
        "email": "farmer@example.com",
        "full_name": "Rameshwar Patel",
        "role": "farmer",
        "phone": "+91 98765 43210",
        "location": "Sehore, Madhya Pradesh"
    },
    {
        "id": DEMO_BUYER_ID,
        "email": "buyer@example.com",
        "full_name": "Ananya Sharma",
        "role": "buyer",
        "phone": "+91 98765 12345",
        "location": "Pune, Maharashtra"
    }
]

INITIAL_PRODUCE: List[Dict[str, Any]] = [
    {
        "id": "prod-1",
        "name": "Sharbati Wheat",
        "category": "Grains",
        "quantity": 50.0,
        "unit": "Quintal",
        "price": 3200.0,
        "location": "Sehore, Madhya Pradesh",
        "farmer_name": "Rameshwar Patel",
        "farmer_id": DEMO_FARMER_ID,
        "image": "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80",
        "date_added": "2026-09-08"
    },
    {
        "id": "prod-2",
        "name": "Organic Red Hybrid Tomatoes",
        "category": "Vegetables",
        "quantity": 250.0,
        "unit": "Kg",
        "price": 28.0,
        "location": "Nashik, Maharashtra",
        "farmer_name": "Sanjay Deshmukh",
        "farmer_id": DEMO_FARMER_ID,
        "image": "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80",
        "date_added": "2026-09-09"
    },
    {
        "id": "prod-3",
        "name": "Royal Delicious Shimla Apples",
        "category": "Fruits",
        "quantity": 120.0,
        "unit": "Crates",
        "price": 1450.0,
        "location": "Shimla, Himachal Pradesh",
        "farmer_name": "Baldev Chauhan",
        "farmer_id": DEMO_FARMER_ID,
        "image": "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=600&q=80",
        "date_added": "2026-09-07"
    },
    {
        "id": "prod-4",
        "name": "Kolar Fresh Red Onions",
        "category": "Vegetables",
        "quantity": 400.0,
        "unit": "Kg",
        "price": 34.0,
        "location": "Kolar, Karnataka",
        "farmer_name": "Narayana Gowda",
        "farmer_id": DEMO_FARMER_ID,
        "image": "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80",
        "date_added": "2026-09-09"
    },
    {
        "id": "prod-5",
        "name": "Traditional Basmati Rice (Pusa 1121)",
        "category": "Grains",
        "quantity": 35.0,
        "unit": "Quintal",
        "price": 4600.0,
        "location": "Karnal, Haryana",
        "farmer_name": "Gurpreet Singh",
        "farmer_id": DEMO_FARMER_ID,
        "image": "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80",
        "date_added": "2026-09-06"
    },
    {
        "id": "prod-6",
        "name": "Fresh Hybrid Tomatoes",
        "category": "Vegetables",
        "quantity": 180.0,
        "unit": "Kg",
        "price": 32.0,
        "location": "Pune, Maharashtra",
        "farmer_name": "Kishore Patil",
        "farmer_id": "00000000-0000-0000-0000-000000000002",
        "image": "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=2)).isoformat()
    },
    {
        "id": "prod-7",
        "name": "Country Vine Tomatoes",
        "category": "Vegetables",
        "quantity": 300.0,
        "unit": "Kg",
        "price": 24.0,
        "location": "Kolhapur, Maharashtra",
        "farmer_name": "Vikas Jadhav",
        "farmer_id": "00000000-0000-0000-0000-000000000003",
        "image": "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=5)).isoformat()
    },
    {
        "id": "prod-8",
        "name": "Farm Fresh Tomatoes",
        "category": "Vegetables",
        "quantity": 220.0,
        "unit": "Kg",
        "price": 30.0,
        "location": "Nagpur, Maharashtra",
        "farmer_name": "Deepak Raut",
        "farmer_id": "00000000-0000-0000-0000-000000000004",
        "image": "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=12)).isoformat()
    },
    {
        "id": "prod-9",
        "name": "Indore Jyoti Potatoes",
        "category": "Vegetables",
        "quantity": 500.0,
        "unit": "Kg",
        "price": 22.0,
        "location": "Indore, MP",
        "farmer_name": "Mahesh Verma",
        "farmer_id": "00000000-0000-0000-0000-000000000005",
        "image": "https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1)).isoformat()
    },
    {
        "id": "prod-10",
        "name": "Fresh Table Potatoes",
        "category": "Vegetables",
        "quantity": 350.0,
        "unit": "Kg",
        "price": 26.0,
        "location": "Agra, UP",
        "farmer_name": "Suresh Yadav",
        "farmer_id": "00000000-0000-0000-0000-000000000006",
        "image": "https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=4)).isoformat()
    },
    {
        "id": "prod-11",
        "name": "Organic Red Potatoes",
        "category": "Vegetables",
        "quantity": 200.0,
        "unit": "Kg",
        "price": 24.0,
        "location": "Pune, Maharashtra",
        "farmer_name": "Arun Shinde",
        "farmer_id": "00000000-0000-0000-0000-000000000007",
        "image": "https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=10)).isoformat()
    },
    {
        "id": "prod-12",
        "name": "Lasalgaon Red Onion",
        "category": "Vegetables",
        "quantity": 600.0,
        "unit": "Kg",
        "price": 36.0,
        "location": "Lasalgaon, Nashik",
        "farmer_name": "Baburao Kadam",
        "farmer_id": "00000000-0000-0000-0000-000000000008",
        "image": "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=3)).isoformat()
    },
    {
        "id": "prod-13",
        "name": "Medium Sized Pink Onions",
        "category": "Vegetables",
        "quantity": 450.0,
        "unit": "Kg",
        "price": 32.0,
        "location": "Solapur, Maharashtra",
        "farmer_name": "Ganesh Thorat",
        "farmer_id": "00000000-0000-0000-0000-000000000009",
        "image": "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=7)).isoformat()
    }
]

INITIAL_REVIEWS: List[Dict[str, Any]] = [
    {
        "id": "rev-seed-1",
        "order_id": "seed-order-1",
        "produce_id": "prod-2",
        "farmer_id": DEMO_FARMER_ID,
        "buyer_id": DEMO_BUYER_ID,
        "buyer_name": "Ananya Sharma",
        "rating": 5,
        "comment": "Exceptional farm-fresh red tomatoes! Delivered promptly and packed with care.",
        "created_at": "2026-10-09T10:30:00Z"
    },
    {
        "id": "rev-seed-2",
        "order_id": "seed-order-2",
        "produce_id": "prod-1",
        "farmer_id": DEMO_FARMER_ID,
        "buyer_id": DEMO_BUYER_ID,
        "buyer_name": "Rohan Deshmukh",
        "rating": 5,
        "comment": "High quality Sharbati wheat grains. Direct farm supply makes a massive difference.",
        "created_at": "2026-10-08T15:45:00Z"
    }
]

INITIAL_ORDERS: List[Dict[str, Any]] = [
    {
        "id": "order-seed-1",
        "order_id": "ORD-101",
        "produce_id": "prod-2",
        "produce_name": "Fresh Hybrid Tomatoes",
        "category": "Vegetables",
        "quantity": 100.0,
        "unit": "Kg",
        "unit_price": 28.0,
        "total_price": 2800.0,
        "farmer_id": DEMO_FARMER_ID,
        "farmer_name": "Ramesh Patil",
        "farmer_location": "Nashik, Maharashtra",
        "buyer_id": DEMO_BUYER_ID,
        "buyer_name": "Ananya Sharma",
        "delivery_address": "Flat 402, Green Acres, Pune",
        "status": "Delivered",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1)).isoformat(),
        "delivered_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1)).isoformat()
    },
    {
        "id": "order-seed-2",
        "order_id": "ORD-102",
        "produce_id": "prod-2",
        "produce_name": "Fresh Hybrid Tomatoes",
        "category": "Vegetables",
        "quantity": 150.0,
        "unit": "Kg",
        "unit_price": 28.0,
        "total_price": 4200.0,
        "farmer_id": DEMO_FARMER_ID,
        "farmer_name": "Ramesh Patil",
        "farmer_location": "Nashik, Maharashtra",
        "buyer_id": DEMO_BUYER_ID,
        "buyer_name": "Priya Nair",
        "delivery_address": "B-12, Palm Grove, Mumbai",
        "status": "Delivered",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=3)).isoformat(),
        "delivered_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=3)).isoformat()
    },
    {
        "id": "order-seed-3",
        "order_id": "ORD-103",
        "produce_id": "prod-1",
        "produce_name": "Organic Sharbati Wheat",
        "category": "Grains",
        "quantity": 200.0,
        "unit": "Kg",
        "unit_price": 42.0,
        "total_price": 8400.0,
        "farmer_id": DEMO_FARMER_ID,
        "farmer_name": "Ramesh Patil",
        "farmer_location": "Nashik, Maharashtra",
        "buyer_id": DEMO_BUYER_ID,
        "buyer_name": "Vikram Mehta",
        "delivery_address": "Shop 14, APMC Market, Vashi",
        "status": "Delivered",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=14)).isoformat(),
        "delivered_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=14)).isoformat()
    },
    {
        "id": "order-seed-4",
        "order_id": "ORD-104",
        "produce_id": "prod-2",
        "produce_name": "Fresh Hybrid Tomatoes",
        "category": "Vegetables",
        "quantity": 80.0,
        "unit": "Kg",
        "unit_price": 28.0,
        "total_price": 2240.0,
        "farmer_id": DEMO_FARMER_ID,
        "farmer_name": "Ramesh Patil",
        "farmer_location": "Nashik, Maharashtra",
        "buyer_id": DEMO_BUYER_ID,
        "buyer_name": "Suresh Kale",
        "delivery_address": "Near Shivaji Chowk, Thane",
        "status": "Delivered",
        "created_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=28)).isoformat(),
        "delivered_at": (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=28)).isoformat()
    }
]



# ------------------------------------------------------------------------------
# Serializers: Map DB snake_case columns to CamelCase API response format
# ------------------------------------------------------------------------------
def serialize_produce(item: Dict[str, Any]) -> Dict[str, Any]:
    """Converts produce DB record (snake_case) to client JSON schema (camelCase)."""
    if not item:
        return {}
    res = {
        "id": item.get("id"),
        "name": item.get("name"),
        "category": item.get("category"),
        "quantity": float(item.get("quantity", 0)),
        "unit": item.get("unit", "Kg"),
        "price": float(item.get("price", 0)),
        "location": item.get("location"),
        "farmerName": item.get("farmer_name") or item.get("farmerName"),
        "farmerId": item.get("farmer_id") or item.get("farmerId"),
        "image": item.get("image"),
        "dateAdded": str(item.get("date_added") or item.get("dateAdded") or ""),
        "createdAt": str(item.get("created_at") or "")
    }
    if "rating" in item:
        res["rating"] = item["rating"]
    if "reviewCount" in item:
        res["reviewCount"] = item["reviewCount"]
    elif "review_count" in item:
        res["reviewCount"] = item["review_count"]
    return res


def serialize_review(review: Dict[str, Any]) -> Dict[str, Any]:
    """Converts review DB record (snake_case) to client JSON schema (camelCase)."""
    if not review:
        return {}
    full_name = review.get("buyer_name") or review.get("buyerName") or "Verified Buyer"
    first_name = full_name.split()[0] if full_name else "Buyer"
    return {
        "id": str(review.get("id", "")),
        "orderId": str(review.get("order_id") or review.get("orderId") or ""),
        "produceId": str(review.get("produce_id") or review.get("produceId") or ""),
        "farmerId": str(review.get("farmer_id") or review.get("farmerId") or ""),
        "buyerId": str(review.get("buyer_id") or review.get("buyerId") or ""),
        "buyerName": full_name,
        "buyerFirstName": first_name,
        "rating": int(review.get("rating") or 5),
        "comment": review.get("comment") or "",
        "createdAt": str(review.get("created_at") or review.get("createdAt") or "")
    }


def serialize_order(order: Dict[str, Any]) -> Dict[str, Any]:
    """Converts order DB record (snake_case) to client JSON schema (camelCase)."""
    if not order:
        return {}
    payment_method = order.get("payment_method") or order.get("paymentMethod") or "cod"
    default_payment_status = "pending" if payment_method == "online" else "cod_pending"
    return {
        "id": str(order.get("id", "")),
        "orderId": order.get("order_id") or order.get("orderId"),
        "orderDate": order.get("order_date") or order.get("orderDate"),
        "produceId": order.get("produce_id") or order.get("produceId"),
        "produceName": order.get("produce_name") or order.get("produceName"),
        "category": order.get("category"),
        "quantity": float(order.get("quantity", 0)),
        "unit": order.get("unit", "Kg"),
        "unitPrice": float(order.get("unit_price") or order.get("unitPrice") or 0),
        "totalPrice": float(order.get("total_price") or order.get("totalPrice") or 0),
        "farmerId": str(order.get("farmer_id") or order.get("farmerId") or ""),
        "farmerName": order.get("farmer_name") or order.get("farmerName"),
        "farmerLocation": order.get("farmer_location") or order.get("farmerLocation"),
        "buyerId": str(order.get("buyer_id") or order.get("buyerId") or ""),
        "buyerName": order.get("buyer_name") or order.get("buyerName"),
        "buyerEmail": order.get("buyer_email") or order.get("buyerEmail"),
        "deliveryAddress": order.get("delivery_address") or order.get("deliveryAddress"),
        "estimatedDelivery": order.get("estimated_delivery") or order.get("estimatedDelivery"),
        "status": order.get("status"),
        "paymentMethod": payment_method,
        "paymentStatus": order.get("payment_status") or order.get("paymentStatus") or default_payment_status,
        "paymentGroupId": order.get("payment_group_id") or order.get("paymentGroupId") or "",
        "razorpayOrderId": order.get("razorpay_order_id") or order.get("razorpayOrderId") or "",
        "razorpayPaymentId": order.get("razorpay_payment_id") or order.get("razorpayPaymentId") or "",
        "paidAt": str(order.get("paid_at") or order.get("paidAt") or ""),
        "confirmedAt": str(order.get("confirmed_at") or order.get("confirmedAt") or ""),
        "dispatchedAt": str(order.get("dispatched_at") or order.get("dispatchedAt") or ""),
        "deliveredAt": str(order.get("delivered_at") or order.get("deliveredAt") or ""),
        "cancelledAt": str(order.get("cancelled_at") or order.get("cancelledAt") or ""),
        "rejectedAt": str(order.get("rejected_at") or order.get("rejectedAt") or ""),
        "rejectionReason": order.get("rejection_reason") or order.get("rejectionReason") or "",
        "createdAt": str(order.get("created_at") or "")
    }


def serialize_payment(payment: Dict[str, Any]) -> Dict[str, Any]:
    """Converts payment DB record (snake_case) to client JSON schema (camelCase)."""
    if not payment:
        return {}
    return {
        "id": str(payment.get("id", "")),
        "paymentGroupId": payment.get("payment_group_id") or payment.get("paymentGroupId") or "",
        "buyerId": str(payment.get("buyer_id") or payment.get("buyerId") or ""),
        "orderIds": list(payment.get("order_ids") or payment.get("orderIds") or []),
        "amountPaise": int(payment.get("amount_paise") or payment.get("amountPaise") or 0),
        "amountInr": round(int(payment.get("amount_paise") or payment.get("amountPaise") or 0) / 100.0, 2),
        "currency": payment.get("currency", "INR"),
        "gateway": payment.get("gateway", "razorpay"),
        "mode": payment.get("mode", "mock"),
        "razorpayOrderId": payment.get("razorpay_order_id") or payment.get("razorpayOrderId") or "",
        "razorpayPaymentId": payment.get("razorpay_payment_id") or payment.get("razorpayPaymentId") or "",
        "status": payment.get("status", "created"),
        "failureReason": payment.get("failure_reason") or payment.get("failureReason") or "",
        "verifiedAt": str(payment.get("verified_at") or payment.get("verifiedAt") or ""),
        "createdAt": str(payment.get("created_at") or payment.get("createdAt") or "")
    }


def serialize_notification(item: Dict[str, Any]) -> Dict[str, Any]:
    """Converts notification DB record (snake_case) to client JSON schema (camelCase)."""
    if not item:
        return {}
    return {
        "id": str(item.get("id", "")),
        "userId": str(item.get("user_id") or item.get("userId") or ""),
        "title": item.get("title", ""),
        "message": item.get("message", ""),
        "orderId": item.get("order_id") or item.get("orderId"),
        "isRead": bool(item.get("is_read") if item.get("is_read") is not None else item.get("isRead", False)),
        "createdAt": str(item.get("created_at") or item.get("createdAt") or "")
    }


# ------------------------------------------------------------------------------
# Database Class
# ------------------------------------------------------------------------------
class Database:
    """
    AgriMandi Database abstraction.
    Supports Supabase PostgreSQL with per-request JWT authorization (for RLS enforcement)
    or explicit in-memory store for local testing/development.
    """
    def __init__(self):
        # In-memory storage stores (only used when Config.USE_MEMORY_DB is True)
        self._profiles_store: Dict[str, Dict[str, Any]] = {p["id"]: dict(p) for p in INITIAL_PROFILES}
        self._produce_store: List[Dict[str, Any]] = [dict(item) for item in INITIAL_PRODUCE]
        self._orders_store: List[Dict[str, Any]] = [dict(o) for o in INITIAL_ORDERS]
        self._payments_store: List[Dict[str, Any]] = []
        self._notifications_store: List[Dict[str, Any]] = []
        self._reviews_store: List[Dict[str, Any]] = [dict(r) for r in INITIAL_REVIEWS]
        self._favorites_store: List[Dict[str, Any]] = []

    def _attach_ratings_to_produce(self, items: List[Dict[str, Any]], token: Optional[str] = None):
        """Attaches rating (float or None) and reviewCount (int) to produce dictionaries."""
        if not items:
            return
        produce_ids = [str(item["id"]) for item in items if item.get("id")]
        if not produce_ids:
            return

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                res = client.table("reviews").select("produce_id, rating").in_("produce_id", produce_ids).execute()
                ratings_map: Dict[str, List[int]] = {}
                for r in (res.data or []):
                    pid = str(r.get("produce_id"))
                    ratings_map.setdefault(pid, []).append(int(r.get("rating", 5)))
                for item in items:
                    pid = str(item.get("id"))
                    if pid in ratings_map and ratings_map[pid]:
                        item["rating"] = round(sum(ratings_map[pid]) / len(ratings_map[pid]), 1)
                        item["reviewCount"] = len(ratings_map[pid])
                    else:
                        item["rating"] = None
                        item["reviewCount"] = 0
                return
            except Exception as e:
                logger.warning(f"Could not load reviews from Supabase: {e}")
                for item in items:
                    item["rating"] = None
                    item["reviewCount"] = 0
                return

        for item in items:
            pid = str(item.get("id"))
            matching = [
                r for r in self._reviews_store
                if str(r.get("produce_id") or r.get("produceId")) == pid
            ]
            if matching:
                item["rating"] = round(sum(int(r.get("rating", 5)) for r in matching) / len(matching), 1)
                item["reviewCount"] = len(matching)
            else:
                item["rating"] = None
                item["reviewCount"] = 0

    def get_client(self, token: Optional[str] = None):
        """
        Builds a per-request Supabase client authenticated with the user's JWT so RLS applies.
        """
        if not Config.is_supabase_configured():
            return None

        try:
            from supabase import create_client, ClientOptions
            if token:
                opts = ClientOptions(headers={"Authorization": f"Bearer {token}"})
                return create_client(Config.SUPABASE_URL, Config.SUPABASE_KEY, options=opts)
            return create_client(Config.SUPABASE_URL, Config.SUPABASE_KEY)
        except Exception as e:
            logger.error(f"Failed to create Supabase client: {e}", exc_info=True)
            raise DatabaseError(f"Database connection error: {e}")

    def check_connection(self) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Verifies database connectivity for /api/health endpoint.
        Returns (is_connected, status_message, details_dict).
        """
        if Config.USE_MEMORY_DB:
            return True, "In-memory datastore active", {
                "mode": "in_memory",
                "produce_count": len(self._produce_store),
                "profiles_count": len(self._profiles_store),
                "orders_count": len(self._orders_store)
            }

        if not Config.is_supabase_configured():
            return False, "Supabase credentials are not configured", {
                "mode": "unconfigured"
            }

        try:
            import time
            start = time.time()
            client = self.get_client()
            if not client:
                return False, "Supabase client initialization failed", {"mode": "supabase"}
            # Lightweight ping query against produce table
            client.table("produce").select("id").limit(1).execute()
            latency_ms = round((time.time() - start) * 1000, 2)
            return True, "Connected to Supabase PostgreSQL", {
                "mode": "supabase_postgres",
                "latency_ms": latency_ms
            }
        except Exception as e:
            logger.error(f"Database ping check failed: {e}", exc_info=True)
            return False, f"Database connectivity check failed: {str(e)}", {
                "mode": "supabase_postgres",
                "error": str(e)
            }

    # =========================================================================
    # USER PROFILES
    # =========================================================================

    def get_profile_by_id(self, user_id: str, token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Retrieves profile from Supabase or memory store."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                response = client.table("profiles").select("*").eq("id", user_id).execute()
                if response.data:
                    return response.data[0]
                return None
            except Exception as e:
                logger.error(f"Failed to retrieve profile for {user_id}: {e}", exc_info=True)
                raise DatabaseError(f"Database error loading profile: {e}")

        # Memory store lookup
        return self._profiles_store.get(user_id)

    # =========================================================================
    # PRODUCE OPERATIONS
    # =========================================================================

    def get_all_produce(
        self,
        search: Optional[str] = None,
        category: Optional[str] = None,
        location: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        farmer_id: Optional[str] = None,
        page: int = 1,
        limit: int = 20
    ) -> Tuple[List[Dict[str, Any]], int]:
        """
        Fetches produce listings with search across name, location, and farmer_name,
        filters for category and price range, and pagination.
        """
        limit = min(max(1, limit), 50)
        page = max(1, page)
        offset = (page - 1) * limit

        if Config.is_supabase_configured():
            try:
                client = self.get_client()
                query = client.table("produce").select("*", count="exact")

                if category:
                    query = query.eq("category", category)
                if location:
                    query = query.ilike("location", f"%{location}%")
                if min_price is not None:
                    query = query.gte("price", min_price)
                if max_price is not None:
                    query = query.lte("price", max_price)
                if farmer_id:
                    query = query.eq("farmer_id", farmer_id)

                if search:
                    s = search.strip()
                    alias_target = COMMON_CROP_ALIASES.get(s.lower(), "")
                    search_terms = [s]
                    if alias_target and alias_target.lower() != s.lower():
                        search_terms.append(alias_target)
                    try:
                        or_parts = [f"name.ilike.%{term}%,location.ilike.%{term}%,farmer_name.ilike.%{term}%" for term in search_terms]
                        search_query = query.or_(",".join(or_parts))
                        response = search_query.order("created_at", desc=True).range(offset, offset + limit - 1).execute()
                    except Exception as search_err:
                        if "farmer_name" in str(search_err) or "42703" in str(search_err):
                            or_parts = [f"name.ilike.%{term}%,location.ilike.%{term}%,farmerName.ilike.%{term}%" for term in search_terms]
                            response = query.or_(",".join(or_parts)).order("created_at", desc=True).range(offset, offset + limit - 1).execute()
                        else:
                            raise search_err
                else:
                    response = query.order("created_at", desc=True).range(offset, offset + limit - 1).execute()

                items = [serialize_produce(item) for item in (response.data or [])]
                self._attach_ratings_to_produce(items)
                total_count = response.count if response.count is not None else len(items)
                return items, total_count
            except Exception as e:
                logger.error(f"Failed to query produce from Supabase: {e}", exc_info=True)
                raise DatabaseError(f"Database error querying produce: {e}")

        # ----------------------------------------------------------------------
        # Memory DB (Dev / Test Mode)
        # ----------------------------------------------------------------------
        results = list(self._produce_store)

        if search:
            s = search.lower().strip()
            alias_target = COMMON_CROP_ALIASES.get(s, "")
            results = [
                p for p in results
                if s in p.get("name", "").lower()
                or s in p.get("location", "").lower()
                or s in p.get("farmer_name", "").lower()
                or (alias_target and alias_target in p.get("name", "").lower())
            ]

        if category:
            results = [p for p in results if p.get("category") == category]

        if location:
            loc = location.lower().strip()
            results = [p for p in results if loc in p.get("location", "").lower()]

        if min_price is not None:
            results = [p for p in results if float(p.get("price", 0)) >= min_price]

        if max_price is not None:
            results = [p for p in results if float(p.get("price", 0)) <= max_price]

        if farmer_id:
            results = [p for p in results if p.get("farmer_id") == farmer_id]

        total_count = len(results)
        paged = results[offset:offset + limit]
        serialized_paged = [serialize_produce(p) for p in paged]
        self._attach_ratings_to_produce(serialized_paged)
        return serialized_paged, total_count

    def get_produce_by_id(self, produce_id: str, token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Fetches raw produce item by ID."""
        item = None
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                response = client.table("produce").select("*").eq("id", produce_id).execute()
                if response.data:
                    item = response.data[0]
            except Exception as e:
                logger.error(f"Failed to fetch produce by id {produce_id}: {e}", exc_info=True)
                raise DatabaseError(f"Database error fetching produce: {e}")
        else:
            for p in self._produce_store:
                if str(p.get("id")) == str(produce_id):
                    item = dict(p)
                    break

        if not item:
            return None

        # Attach rating & reviewCount
        matching = [
            r for r in self._reviews_store
            if str(r.get("produce_id") or r.get("produceId")) == str(produce_id)
        ]
        if matching:
            item["rating"] = round(sum(int(r.get("rating", 5)) for r in matching) / len(matching), 1)
            item["reviewCount"] = len(matching)
        else:
            item["rating"] = None
            item["reviewCount"] = 0

        return item

    def create_produce(self, data: Dict[str, Any], token: Optional[str] = None) -> Dict[str, Any]:
        """Creates new produce listing using snake_case columns."""
        new_item = {
            "id": data.get("id") or f"prod-{int(datetime.datetime.now().timestamp() * 1000)}",
            "name": data["name"],
            "category": data["category"],
            "quantity": float(data["quantity"]),
            "unit": data.get("unit", "Kg"),
            "price": float(data["price"]),
            "location": data["location"],
            "farmer_name": data["farmer_name"],
            "farmer_id": data["farmer_id"],
            "image": data.get("image") or "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80",
            "date_added": datetime.date.today().isoformat()
        }

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                try:
                    response = client.table("produce").insert(new_item).execute()
                except Exception as insert_err:
                    err_str = str(insert_err)
                    if "date_added" in err_str or "farmer_name" in err_str or "PGRST204" in err_str or "42703" in err_str:
                        # Fallback for schemas with legacy columns (dateAdded / farmerName)
                        legacy_item = dict(new_item)
                        legacy_item["dateAdded"] = legacy_item.pop("date_added", None)
                        legacy_item["farmerName"] = legacy_item.pop("farmer_name", None)
                        response = client.table("produce").insert(legacy_item).execute()
                    else:
                        raise insert_err

                if response.data:
                    return serialize_produce(response.data[0])
                raise DatabaseError("Supabase insert returned no data")
            except Exception as e:
                logger.error(f"Failed to insert produce in Supabase: {e}", exc_info=True)
                raise DatabaseError(f"Database error creating produce: {e}")

        self._produce_store.insert(0, new_item)
        return serialize_produce(new_item)

    def update_produce(
        self, produce_id: str, updates: Dict[str, Any], token: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """Updates produce listing. Whitelisted fields only."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                response = client.table("produce").update(updates).eq("id", produce_id).execute()
                if response.data:
                    return serialize_produce(response.data[0])
                return None
            except Exception as e:
                logger.error(f"Failed to update produce {produce_id} in Supabase: {e}", exc_info=True)
                raise DatabaseError(f"Database error updating produce: {e}")

        for idx, item in enumerate(self._produce_store):
            if item.get("id") == produce_id:
                self._produce_store[idx].update(updates)
                return serialize_produce(self._produce_store[idx])
        return None

    def delete_produce(self, produce_id: str, token: Optional[str] = None) -> bool:
        """Deletes produce listing."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                response = client.table("produce").delete().eq("id", produce_id).execute()
                return len(response.data or []) > 0
            except Exception as e:
                logger.error(f"Failed to delete produce {produce_id} in Supabase: {e}", exc_info=True)
                raise DatabaseError(f"Database error deleting produce: {e}")

        initial_len = len(self._produce_store)
        self._produce_store = [p for p in self._produce_store if p.get("id") != produce_id]
        return len(self._produce_store) < initial_len

    def get_produce_stats(self) -> Dict[str, Any]:
        """Calculates produce inventory metrics."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client()
                response = client.table("produce").select("quantity").execute()
                items = response.data or []
                total_qty = sum(float(it.get("quantity", 0)) for it in items)
                return {
                    "totalListings": len(items),
                    "totalQuantity": round(total_qty, 2)
                }
            except Exception as e:
                logger.error(f"Failed to load produce stats: {e}", exc_info=True)
                raise DatabaseError(f"Database error calculating stats: {e}")

        total_qty = sum(float(p.get("quantity", 0)) for p in self._produce_store)
        return {
            "totalListings": len(self._produce_store),
            "totalQuantity": round(total_qty, 2)
        }

    # =========================================================================
    # ORDERS OPERATIONS
    # =========================================================================

    def place_order(
        self,
        produce_id: str,
        quantity: float,
        buyer_id: str,
        buyer_name: str,
        buyer_email: str,
        delivery_address: str,
        payment_method: str = "cod",
        payment_group_id: Optional[str] = None,
        token: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executes atomic order placement.
        In Supabase: executes place_order stored procedure with row locking & stock reduction.
        In Memory: executes validated atomic stock decrement and order creation.
        """
        pm = (payment_method or "cod").strip().lower()
        if pm not in ("online", "cod"):
            raise ValueError("Invalid payment method. Must be 'online' or 'cod'.")
        initial_payment_status = "pending" if pm == "online" else "cod_pending"

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                rpc_params = {
                    "p_produce_id": produce_id,
                    "p_quantity": quantity,
                    "p_buyer_name": buyer_name,
                    "p_buyer_email": buyer_email,
                    "p_delivery_address": delivery_address,
                    "p_payment_method": pm,
                    "p_payment_group_id": payment_group_id
                }
                try:
                    try:
                        response = client.rpc("place_order", rpc_params).execute()
                    except Exception as sig_err:
                        if "PGRST202" in str(sig_err):
                            # Retry legacy 5-param RPC signature if migration 12 hasn't been applied
                            legacy_rpc_params = {
                                "p_produce_id": produce_id,
                                "p_quantity": quantity,
                                "p_buyer_name": buyer_name,
                                "p_buyer_email": buyer_email,
                                "p_delivery_address": delivery_address
                            }
                            response = client.rpc("place_order", legacy_rpc_params).execute()
                        else:
                            raise sig_err
                    if response.data:
                        order_row = response.data
                        if isinstance(order_row, list) and len(order_row) > 0:
                            order_row = order_row[0]
                        return serialize_order(order_row)
                    raise DatabaseError("place_order RPC returned no data")
                except Exception as rpc_err:
                    err_str = str(rpc_err)
                    if "PGRST202" in err_str or "place_order" in err_str:
                        logger.warning("place_order stored procedure not found in Supabase (PGRST202). Falling back to direct table operations.")
                        # Direct table operations fallback
                        prod_res = client.table("produce").select("*").eq("id", produce_id).execute()
                        if not prod_res.data:
                            raise ValueError(f"Produce with ID '{produce_id}' not found")
                        prod_item = prod_res.data[0]
                        available_stock = float(prod_item.get("quantity", 0))
                        if available_stock < quantity:
                            raise ValueError(f"Insufficient stock. Available: {available_stock}, Requested: {quantity}")

                        unit_price = float(prod_item["price"])
                        total_price = round(unit_price * quantity, 2)
                        new_stock = round(available_stock - quantity, 2)

                        # Decrement stock in produce table
                        client.table("produce").update({"quantity": new_stock}).eq("id", produce_id).execute()

                        random_suffix = uuid.uuid4().hex[:6].upper()
                        order_code = f"AGRI-{random_suffix}"
                        order_date_str = datetime.date.today().strftime("%d %b %Y")
                        f_name = prod_item.get("farmer_name") or prod_item.get("farmerName") or "Verified Grower"
                        f_loc = prod_item.get("location") or "India"
                        f_id = prod_item.get("farmer_id") or prod_item.get("farmerId")

                        order_payload = {
                            "order_id": order_code,
                            "order_date": order_date_str,
                            "produce_id": produce_id,
                            "produce_name": prod_item["name"],
                            "category": prod_item.get("category"),
                            "quantity": quantity,
                            "unit": prod_item.get("unit", "Kg"),
                            "unit_price": unit_price,
                            "total_price": total_price,
                            "farmer_name": f_name,
                            "farmer_location": f_loc,
                            "buyer_id": buyer_id,
                            "buyer_name": buyer_name,
                            "buyer_email": buyer_email,
                            "delivery_address": delivery_address,
                            "estimated_delivery": "3-5 Business Days",
                            "status": "Pending",
                            "payment_method": pm,
                            "payment_status": initial_payment_status,
                            "payment_group_id": payment_group_id
                        }
                        if f_id:
                            order_payload["farmer_id"] = f_id

                        try:
                            order_res = client.table("orders").insert(order_payload).execute()
                        except Exception as ins_err:
                            if "PGRST204" in str(ins_err) or "column" in str(ins_err) or "42703" in str(ins_err):
                                # Fallback without payment columns or legacy camelCase columns
                                trimmed_payload = {
                                    k: v for k, v in order_payload.items()
                                    if k not in ("payment_method", "payment_status", "payment_group_id")
                                }
                                try:
                                    order_res = client.table("orders").insert(trimmed_payload).execute()
                                except Exception:
                                    legacy_payload = {
                                        "orderId": order_code,
                                        "orderDate": order_date_str,
                                        "produceName": prod_item["name"],
                                        "category": prod_item.get("category"),
                                        "quantity": quantity,
                                        "unit": prod_item.get("unit", "Kg"),
                                        "unitPrice": unit_price,
                                        "totalPrice": total_price,
                                        "farmerName": f_name,
                                        "farmerLocation": f_loc,
                                        "buyer_id": buyer_id,
                                        "buyerName": buyer_name,
                                        "buyerEmail": buyer_email,
                                        "deliveryAddress": delivery_address,
                                        "estimatedDelivery": "3-5 Business Days",
                                        "status": "Pending"
                                    }
                                    order_res = client.table("orders").insert(legacy_payload).execute()
                            else:
                                raise ins_err

                        if order_res.data:
                            created_order = order_res.data[0]
                            target_farmer_id = f_id or created_order.get("farmer_id")
                            if target_farmer_id and pm == "cod":
                                try:
                                    self.create_notification(
                                        user_id=target_farmer_id,
                                        title="New Order Received (COD)",
                                        message=f"Order #{order_code} placed by {buyer_name} for {quantity} {prod_item.get('unit', 'Kg')} of {prod_item['name']}.",
                                        order_id=order_code,
                                        token=token
                                    )
                                except Exception:
                                    pass
                            return serialize_order(created_order)
                        raise DatabaseError("Supabase orders insert returned no data")
                    else:
                        raise rpc_err
            except (ValueError, DatabaseError):
                raise
            except Exception as e:
                logger.error(f"Supabase place_order failed: {e}", exc_info=True)
                raise DatabaseError(str(e))

        # ----------------------------------------------------------------------
        # Memory DB (Dev / Test Mode)
        # ----------------------------------------------------------------------
        produce_item = None
        for item in self._produce_store:
            if item.get("id") == produce_id:
                produce_item = item
                break

        if not produce_item:
            raise ValueError(f"Produce with ID '{produce_id}' not found")

        available_stock = float(produce_item.get("quantity", 0))
        if available_stock < quantity:
            raise ValueError(f"Insufficient stock. Available: {available_stock}, Requested: {quantity}")

        # Compute price strictly from database record
        unit_price = float(produce_item["price"])
        total_price = round(unit_price * quantity, 2)

        # Decrement stock atomically
        produce_item["quantity"] = round(available_stock - quantity, 2)

        random_suffix = uuid.uuid4().hex[:6].upper()
        order_record = {
            "id": str(uuid.uuid4()),
            "order_id": f"AGRI-{random_suffix}",
            "order_date": datetime.date.today().strftime("%d %b %Y"),
            "produce_id": produce_item["id"],
            "produce_name": produce_item["name"],
            "category": produce_item.get("category"),
            "quantity": quantity,
            "unit": produce_item.get("unit", "Kg"),
            "unit_price": unit_price,
            "total_price": total_price,
            "farmer_id": produce_item.get("farmer_id", DEMO_FARMER_ID),
            "farmer_name": produce_item.get("farmer_name", "Verified Grower"),
            "farmer_location": produce_item.get("location", "India"),
            "buyer_id": buyer_id,
            "buyer_name": buyer_name,
            "buyer_email": buyer_email,
            "delivery_address": delivery_address,
            "estimated_delivery": "3-5 Business Days",
            "status": "Pending",
            "payment_method": pm,
            "payment_status": initial_payment_status,
            "payment_group_id": payment_group_id or "",
            "razorpay_order_id": "",
            "razorpay_payment_id": "",
            "paid_at": "",
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }

        self._orders_store.insert(0, order_record)

        # Send notification to farmer immediately for COD (online orders notify on payment verification)
        if pm == "cod":
            self.create_notification(
                user_id=order_record["farmer_id"],
                title="New Order Received (COD)",
                message=f"Order #{order_record['order_id']} placed by {buyer_name} for {quantity} {order_record['unit']} of {order_record['produce_name']}.",
                order_id=order_record["order_id"]
            )

        return serialize_order(order_record)

    def get_orders_for_user(
        self, user_id: str, role: str, token: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Fetches orders scoped to user role:
        - buyer: orders where buyer_id == user_id
        - farmer: orders where farmer_id == user_id
        """
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                query = client.table("orders").select("*").order("created_at", desc=True)
                if role == "buyer":
                    query = query.eq("buyer_id", user_id)
                    response = query.execute()
                    return [serialize_order(row) for row in (response.data or [])]
                elif role == "farmer":
                    try:
                        query = query.eq("farmer_id", user_id)
                        response = query.execute()
                        return [serialize_order(row) for row in (response.data or [])]
                    except Exception as f_err:
                        err_str = str(f_err)
                        if "farmer_id" in err_str or "42703" in err_str or "PGRST204" in err_str:
                            # In legacy schemas without farmer_id on orders, match by farmer's profile full_name
                            try:
                                prof_res = client.table("profiles").select("full_name").eq("id", user_id).execute()
                                fname = prof_res.data[0].get("full_name") if prof_res.data else None
                                if fname:
                                    legacy_q = client.table("orders").select("*").eq("farmerName", fname).order("created_at", desc=True)
                                    response = legacy_q.execute()
                                    return [serialize_order(row) for row in (response.data or [])]
                            except Exception:
                                pass
                            return []
                        raise f_err
                else:
                    return []
            except Exception as e:
                logger.error(f"Failed to query orders for user {user_id}: {e}", exc_info=True)
                raise DatabaseError(f"Database error fetching orders: {e}")

        # Memory store
        if role == "buyer":
            matches = [o for o in self._orders_store if o.get("buyer_id") == user_id]
        elif role == "farmer":
            matches = [o for o in self._orders_store if o.get("farmer_id") == user_id]
        else:
            matches = []

        return [serialize_order(o) for o in matches]

    def get_order_by_id(self, order_id: str, token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Retrieves raw order record by order_id or UUID id."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                # Check by order_id first
                response = client.table("orders").select("*").eq("order_id", order_id).execute()
                if response.data:
                    return response.data[0]
                # Fallback to UUID id
                response = client.table("orders").select("*").eq("id", order_id).execute()
                if response.data:
                    return response.data[0]
                return None
            except Exception as e:
                logger.error(f"Failed to fetch order {order_id}: {e}", exc_info=True)
                raise DatabaseError(f"Database error fetching order: {e}")

        for o in self._orders_store:
            if o.get("order_id") == order_id or o.get("id") == order_id:
                return dict(o)
        return None

    def update_order_status(
        self, order_id: str, new_status: str, reason: Optional[str] = None, token: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """Updates status of order, manages timestamp tracking, rejection reasons, stock restoration, and notifications."""
        target_order = self.get_order_by_id(order_id, token)
        if not target_order:
            return None

        produce_id = target_order.get("produce_id")
        order_qty = float(target_order.get("quantity", 0))
        previous_status = target_order.get("status")
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        buyer_id = str(target_order.get("buyer_id") or target_order.get("buyerId") or "")
        farmer_id = str(target_order.get("farmer_id") or target_order.get("farmerId") or "")
        order_code = target_order.get("order_id") or order_id
        crop_name = target_order.get("produce_name") or "produce"
        target_pm = target_order.get("payment_method") or target_order.get("paymentMethod") or "cod"
        target_ps = target_order.get("payment_status") or target_order.get("paymentStatus") or ("pending" if target_pm == "online" else "cod_pending")

        if new_status == "Confirmed" and target_pm == "online" and target_ps != "paid":
            raise ValueError("Cannot confirm an online order until payment is completed.")

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                order_key = "order_id" if target_order.get("order_id") == order_id else "id"

                if new_status == "Cancelled":
                    try:
                        response = client.rpc("cancel_order", {"p_order_id": order_id}).execute()
                        if response.data:
                            order_row = response.data[0] if isinstance(response.data, list) else response.data
                            updated_order = serialize_order(order_row)
                        else:
                            updated_order = None
                    except Exception as cancel_rpc_err:
                        logger.warning(f"cancel_order RPC failed: {cancel_rpc_err}. Falling back to direct update.")
                        # Restore stock
                        if produce_id:
                            try:
                                prod_res = client.table("produce").select("quantity").eq("id", produce_id).execute()
                                if prod_res.data:
                                    current_q = float(prod_res.data[0].get("quantity", 0))
                                    client.table("produce").update({"quantity": current_q + order_qty}).eq("id", produce_id).execute()
                            except Exception:
                                pass
                        up_res = client.table("orders").update({"status": "Cancelled", "cancelled_at": now_iso}).eq(order_key, order_id).execute()
                        updated_order = serialize_order(up_res.data[0]) if up_res.data else None

                    if updated_order and farmer_id:
                        self.create_notification(
                            user_id=farmer_id,
                            title="Order Cancelled",
                            message=f"Order #{order_code} was cancelled. Inventory of {crop_name} has been restored.",
                            order_id=order_code,
                            token=token
                        )
                    return updated_order

                elif new_status == "Rejected":
                    try:
                        response = client.rpc("reject_order", {"p_order_id": order_id, "p_reason": reason or "Unable to fulfill"}).execute()
                        if response.data:
                            order_row = response.data[0] if isinstance(response.data, list) else response.data
                            updated_order = serialize_order(order_row)
                        else:
                            updated_order = None
                    except Exception as reject_rpc_err:
                        logger.warning(f"reject_order RPC failed: {reject_rpc_err}. Falling back to direct update.")
                        # Restore stock
                        if produce_id:
                            try:
                                prod_res = client.table("produce").select("quantity").eq("id", produce_id).execute()
                                if prod_res.data:
                                    current_q = float(prod_res.data[0].get("quantity", 0))
                                    client.table("produce").update({"quantity": current_q + order_qty}).eq("id", produce_id).execute()
                            except Exception:
                                pass
                        up_res = client.table("orders").update({
                            "status": "Rejected",
                            "rejection_reason": reason or "Unable to fulfill",
                            "rejected_at": now_iso
                        }).eq(order_key, order_id).execute()
                        updated_order = serialize_order(up_res.data[0]) if up_res.data else None

                    if updated_order and buyer_id:
                        self.create_notification(
                            user_id=buyer_id,
                            title="Order Rejected",
                            message=f"Your order #{order_code} was rejected. Reason: {reason or 'Unable to fulfill at this time'}.",
                            order_id=order_code,
                            token=token
                        )
                    return updated_order

                else:
                    update_data = {"status": new_status}
                    if new_status == "Confirmed":
                        update_data["confirmed_at"] = now_iso
                    elif new_status == "Dispatched":
                        update_data["dispatched_at"] = now_iso
                    elif new_status == "Delivered":
                        update_data["delivered_at"] = now_iso

                    response = client.table("orders").update(update_data).eq(order_key, order_id).execute()
                    if not response.data:
                        return None
                    updated_order = serialize_order(response.data[0])

                    # Trigger notifications
                    if new_status == "Confirmed" and buyer_id:
                        self.create_notification(
                            user_id=buyer_id,
                            title="Order Accepted",
                            message=f"Your order #{order_code} for {crop_name} was accepted by the farmer.",
                            order_id=order_code,
                            token=token
                        )
                    elif new_status == "Dispatched" and buyer_id:
                        self.create_notification(
                            user_id=buyer_id,
                            title="Order Dispatched",
                            message=f"Your order #{order_code} has been dispatched! Track your delivery.",
                            order_id=order_code,
                            token=token
                        )
                    elif new_status == "Delivered":
                        if farmer_id:
                            self.create_notification(
                                user_id=farmer_id,
                                title="Order Delivered",
                                message=f"Order #{order_code} for {crop_name} has been marked as delivered.",
                                order_id=order_code,
                                token=token
                            )
                        if buyer_id:
                            self.create_notification(
                                user_id=buyer_id,
                                title="Order Delivered",
                                message=f"Your order #{order_code} has been marked as delivered. Enjoy your farm-fresh harvest!",
                                order_id=order_code,
                                token=token
                            )

                    return updated_order

            except Exception as e:
                logger.error(f"Failed to update order status: {e}", exc_info=True)
                raise DatabaseError(f"Database error updating order status: {e}")

        # Memory store (Dev / Tests)
        for idx, o in enumerate(self._orders_store):
            if o.get("order_id") == order_id or o.get("id") == order_id:
                if new_status in ("Cancelled", "Rejected") and previous_status in ("Cancelled", "Rejected", "Delivered"):
                    raise ValueError(f"Cannot update order with status {previous_status}")

                self._orders_store[idx]["status"] = new_status

                if new_status == "Cancelled":
                    self._orders_store[idx]["cancelled_at"] = now_iso
                    if self._orders_store[idx].get("payment_status") == "paid":
                        self._orders_store[idx]["payment_status"] = "refunded"
                    if previous_status != "Cancelled" and produce_id:
                        for p_idx, prod in enumerate(self._produce_store):
                            if prod.get("id") == produce_id:
                                self._produce_store[p_idx]["quantity"] = round(
                                    float(prod.get("quantity", 0)) + order_qty, 2
                                )
                                break
                    if farmer_id:
                        self.create_notification(
                            user_id=farmer_id,
                            title="Order Cancelled",
                            message=f"Order #{order_code} was cancelled by buyer. Crop inventory has been restored.",
                            order_id=order_code
                        )

                elif new_status == "Rejected":
                    self._orders_store[idx]["rejected_at"] = now_iso
                    self._orders_store[idx]["rejection_reason"] = reason or "Unable to fulfill"
                    if self._orders_store[idx].get("payment_status") == "paid":
                        self._orders_store[idx]["payment_status"] = "refunded"
                    if previous_status != "Rejected" and produce_id:
                        for p_idx, prod in enumerate(self._produce_store):
                            if prod.get("id") == produce_id:
                                self._produce_store[p_idx]["quantity"] = round(
                                    float(prod.get("quantity", 0)) + order_qty, 2
                                )
                                break
                    if buyer_id:
                        self.create_notification(
                            user_id=buyer_id,
                            title="Order Rejected",
                            message=f"Your order #{order_code} was rejected. Reason: {reason or 'Unable to fulfill at this time'}.",
                            order_id=order_code
                        )

                elif new_status == "Confirmed":
                    self._orders_store[idx]["confirmed_at"] = now_iso
                    if buyer_id:
                        self.create_notification(
                            user_id=buyer_id,
                            title="Order Accepted",
                            message=f"Your order #{order_code} for {crop_name} was accepted by the farmer.",
                            order_id=order_code
                        )

                elif new_status == "Dispatched":
                    self._orders_store[idx]["dispatched_at"] = now_iso
                    if buyer_id:
                        self.create_notification(
                            user_id=buyer_id,
                            title="Order Dispatched",
                            message=f"Your order #{order_code} has been dispatched! Track your delivery.",
                            order_id=order_code
                        )

                elif new_status == "Delivered":
                    self._orders_store[idx]["delivered_at"] = now_iso
                    if (self._orders_store[idx].get("payment_method") or "cod") == "cod" and self._orders_store[idx].get("payment_status", "cod_pending") == "cod_pending":
                        self._orders_store[idx]["payment_status"] = "paid"
                        self._orders_store[idx]["paid_at"] = now_iso
                    if farmer_id:
                        self.create_notification(
                            user_id=farmer_id,
                            title="Order Delivered",
                            message=f"Order #{order_code} has been marked as delivered.",
                            order_id=order_code
                        )
                    if buyer_id:
                        self.create_notification(
                            user_id=buyer_id,
                            title="Order Delivered",
                            message=f"Your order #{order_code} has been marked as delivered. Enjoy your harvest!",
                            order_id=order_code
                        )

                return serialize_order(self._orders_store[idx])

        return None

    # =========================================================================
    # PAYMENT GATEWAY OPERATIONS
    # =========================================================================

    def get_orders_by_ids(
        self, order_ids: List[str], buyer_id: Optional[str] = None, token: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """Fetches multiple orders by order_id or id, optionally scoped to buyer_id."""
        if not order_ids:
            return []

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                # Fetch buyer orders and filter matching IDs safely
                query = client.table("orders").select("*")
                if buyer_id:
                    query = query.eq("buyer_id", buyer_id)
                res = query.execute()
                rows = res.data or []
                id_set = set(str(oid) for oid in order_ids)
                return [
                    r for r in rows
                    if str(r.get("order_id") or "") in id_set or str(r.get("id") or "") in id_set
                ]
            except Exception as e:
                logger.error(f"Supabase get_orders_by_ids failed: {e}", exc_info=True)
                raise DatabaseError(str(e))

        id_set = set(str(oid) for oid in order_ids)
        matches = []
        for o in self._orders_store:
            if str(o.get("order_id") or "") in id_set or str(o.get("id") or "") in id_set:
                if buyer_id and str(o.get("buyer_id") or "") != str(buyer_id):
                    continue
                matches.append(dict(o))
        return matches

    def create_payment_session(
        self,
        buyer_id: str,
        order_ids: List[str],
        amount_paise: int,
        razorpay_order_id: str,
        payment_group_id: str,
        mode: str = "mock",
        token: Optional[str] = None
    ) -> Dict[str, Any]:
        """Creates a payment record and links razorpay_order_id onto the target orders."""
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        payment_record = {
            "id": str(uuid.uuid4()),
            "payment_group_id": payment_group_id,
            "buyer_id": buyer_id,
            "order_ids": list(order_ids),
            "amount_paise": int(amount_paise),
            "currency": "INR",
            "gateway": "razorpay",
            "mode": mode,
            "razorpay_order_id": razorpay_order_id,
            "razorpay_payment_id": "",
            "razorpay_signature": "",
            "status": "created",
            "failure_reason": "",
            "verified_at": "",
            "created_at": now_iso,
            "updated_at": now_iso
        }

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                insert_payload = {
                    "payment_group_id": payment_group_id,
                    "buyer_id": buyer_id,
                    "order_ids": list(order_ids),
                    "amount_paise": int(amount_paise),
                    "currency": "INR",
                    "gateway": "razorpay",
                    "mode": mode,
                    "razorpay_order_id": razorpay_order_id,
                    "status": "created"
                }
                res = client.table("payments").insert(insert_payload).execute()
                try:
                    client.rpc("attach_razorpay_order", {
                        "p_order_ids": list(order_ids),
                        "p_razorpay_order_id": razorpay_order_id,
                        "p_payment_group_id": payment_group_id
                    }).execute()
                except Exception as attach_err:
                    logger.warning(f"attach_razorpay_order RPC failed ({attach_err}), continuing with payments table record.")
                if res.data:
                    return serialize_payment(res.data[0])
                return serialize_payment(payment_record)
            except Exception as e:
                logger.error(f"Supabase create_payment_session failed: {e}", exc_info=True)
                raise DatabaseError(str(e))

        # Memory DB
        self._payments_store.insert(0, payment_record)
        id_set = set(str(oid) for oid in order_ids)
        for idx, o in enumerate(self._orders_store):
            if str(o.get("order_id") or "") in id_set or str(o.get("id") or "") in id_set:
                if str(o.get("buyer_id") or "") == str(buyer_id):
                    self._orders_store[idx]["razorpay_order_id"] = razorpay_order_id
                    self._orders_store[idx]["payment_group_id"] = payment_group_id
                    self._orders_store[idx]["payment_status"] = "pending"
        return serialize_payment(payment_record)

    def get_payment_by_razorpay_order_id(
        self, razorpay_order_id: str, token: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """Retrieves a raw payment record by its Razorpay order ID."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                res = client.table("payments").select("*").eq("razorpay_order_id", razorpay_order_id).execute()
                return res.data[0] if res.data else None
            except Exception as e:
                logger.error(f"Supabase get_payment_by_razorpay_order_id failed: {e}", exc_info=True)
                raise DatabaseError(str(e))

        for p in self._payments_store:
            if p.get("razorpay_order_id") == razorpay_order_id:
                return dict(p)
        return None

    def mark_payment_paid(
        self,
        razorpay_order_id: str,
        razorpay_payment_id: str,
        razorpay_signature: str,
        buyer_id: Optional[str] = None,
        token: Optional[str] = None
    ) -> Tuple[Optional[Dict[str, Any]], List[Dict[str, Any]]]:
        """Marks payment as paid, updates all linked orders, and notifies farmers."""
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                orders_res = client.rpc("verify_order_payment", {
                    "p_razorpay_order_id": razorpay_order_id,
                    "p_razorpay_payment_id": razorpay_payment_id,
                    "p_razorpay_signature": razorpay_signature
                }).execute()
                updated_orders = [serialize_order(o) for o in (orders_res.data or [])]
                payment_row = self.get_payment_by_razorpay_order_id(razorpay_order_id, token=token)

                for ord_item in updated_orders:
                    f_id = ord_item.get("farmerId")
                    if f_id:
                        try:
                            self.create_notification(
                                user_id=f_id,
                                title="New Paid Order Received",
                                message=f"Order #{ord_item['orderId']} (Online Paid ₹{ord_item['totalPrice']}) placed by {ord_item.get('buyerName', 'Buyer')} for {ord_item['quantity']} {ord_item.get('unit', 'Kg')} of {ord_item['produceName']}.",
                                order_id=ord_item["orderId"],
                                token=token
                            )
                        except Exception:
                            pass

                return (serialize_payment(payment_row) if payment_row else None), updated_orders
            except Exception as e:
                logger.error(f"Supabase mark_payment_paid failed: {e}", exc_info=True)
                raise DatabaseError(str(e))

        # Memory DB
        updated_payment = None
        already_paid = False
        target_order_ids: List[str] = []
        for idx, p in enumerate(self._payments_store):
            if p.get("razorpay_order_id") == razorpay_order_id:
                if buyer_id and str(p.get("buyer_id") or "") != str(buyer_id):
                    return None, []
                already_paid = p.get("status") == "paid"
                target_order_ids = list(p.get("order_ids") or [])
                if not already_paid:
                    self._payments_store[idx]["status"] = "paid"
                    self._payments_store[idx]["razorpay_payment_id"] = razorpay_payment_id
                    self._payments_store[idx]["razorpay_signature"] = razorpay_signature
                    self._payments_store[idx]["verified_at"] = now_iso
                    self._payments_store[idx]["updated_at"] = now_iso
                updated_payment = serialize_payment(self._payments_store[idx])
                break

        if not updated_payment:
            return None, []

        id_set = set(str(oid) for oid in target_order_ids)
        updated_orders: List[Dict[str, Any]] = []
        for idx, o in enumerate(self._orders_store):
            matches_rzp = o.get("razorpay_order_id") == razorpay_order_id
            matches_id = str(o.get("order_id") or "") in id_set or str(o.get("id") or "") in id_set
            if matches_rzp or matches_id:
                if buyer_id and str(o.get("buyer_id") or "") != str(buyer_id):
                    continue
                if o.get("payment_status") != "paid":
                    self._orders_store[idx]["payment_status"] = "paid"
                    self._orders_store[idx]["razorpay_order_id"] = razorpay_order_id
                    self._orders_store[idx]["razorpay_payment_id"] = razorpay_payment_id
                    self._orders_store[idx]["paid_at"] = now_iso
                    if not already_paid and o.get("farmer_id"):
                        self.create_notification(
                            user_id=o["farmer_id"],
                            title="New Paid Order Received",
                            message=f"Order #{o['order_id']} (Online Paid ₹{o['total_price']}) placed by {o.get('buyer_name', 'Buyer')} for {o['quantity']} {o.get('unit', 'Kg')} of {o['produce_name']}.",
                            order_id=o["order_id"]
                        )
                updated_orders.append(serialize_order(self._orders_store[idx]))

        return updated_payment, updated_orders

    def mark_payment_failed(
        self,
        razorpay_order_id: str,
        reason: str = "Payment failed or cancelled",
        buyer_id: Optional[str] = None,
        token: Optional[str] = None
    ) -> Tuple[Optional[Dict[str, Any]], List[Dict[str, Any]]]:
        """Marks an unpaid payment session and linked orders as failed."""
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                orders_res = client.rpc("mark_order_payment_failed", {
                    "p_razorpay_order_id": razorpay_order_id,
                    "p_reason": reason or "Payment failed or cancelled"
                }).execute()
                updated_orders = [serialize_order(o) for o in (orders_res.data or [])]
                payment_row = self.get_payment_by_razorpay_order_id(razorpay_order_id, token=token)
                return (serialize_payment(payment_row) if payment_row else None), updated_orders
            except Exception as e:
                logger.error(f"Supabase mark_payment_failed failed: {e}", exc_info=True)
                raise DatabaseError(str(e))

        updated_payment = None
        target_order_ids: List[str] = []
        for idx, p in enumerate(self._payments_store):
            if p.get("razorpay_order_id") == razorpay_order_id:
                if buyer_id and str(p.get("buyer_id") or "") != str(buyer_id):
                    return None, []
                target_order_ids = list(p.get("order_ids") or [])
                if p.get("status") != "paid":
                    self._payments_store[idx]["status"] = "failed"
                    self._payments_store[idx]["failure_reason"] = reason or "Payment failed or cancelled"
                    self._payments_store[idx]["updated_at"] = now_iso
                updated_payment = serialize_payment(self._payments_store[idx])
                break

        if not updated_payment:
            return None, []

        id_set = set(str(oid) for oid in target_order_ids)
        updated_orders: List[Dict[str, Any]] = []
        for idx, o in enumerate(self._orders_store):
            if o.get("razorpay_order_id") == razorpay_order_id or str(o.get("order_id") or "") in id_set:
                if buyer_id and str(o.get("buyer_id") or "") != str(buyer_id):
                    continue
                if o.get("payment_status") != "paid":
                    self._orders_store[idx]["payment_status"] = "failed"
                updated_orders.append(serialize_order(self._orders_store[idx]))

        return updated_payment, updated_orders

    # =========================================================================
    # NOTIFICATIONS OPERATIONS
    # =========================================================================

    def get_notifications_for_user(
        self, user_id: str, token: Optional[str] = None
    ) -> Tuple[List[Dict[str, Any]], int]:
        """Fetches notifications for a user, returning (items, unread_count)."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                res = client.table("notifications").select("*").eq("user_id", user_id).order("created_at", desc=True).limit(50).execute()
                items = [serialize_notification(row) for row in (res.data or [])]
                unread = sum(1 for n in items if not n.get("isRead"))
                return items, unread
            except Exception as e:
                logger.warning(f"Failed to fetch notifications from Supabase: {e}")
                # Fallback to memory store if table not yet migrated
                matches = [n for n in self._notifications_store if n.get("user_id") == user_id]
                matches.sort(key=lambda x: str(x.get("created_at", "")), reverse=True)
                items = [serialize_notification(n) for n in matches[:50]]
                unread = sum(1 for n in items if not n.get("isRead"))
                return items, unread

        matches = [n for n in self._notifications_store if n.get("user_id") == user_id]
        matches.sort(key=lambda x: str(x.get("created_at", "")), reverse=True)
        items = [serialize_notification(n) for n in matches[:50]]
        unread = sum(1 for n in items if not n.get("isRead"))
        return items, unread

    def mark_notification_read(
        self, notification_id: str, user_id: str, token: Optional[str] = None
    ) -> bool:
        """Marks a single notification as read."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                client.table("notifications").update({"is_read": True}).eq("id", notification_id).eq("user_id", user_id).execute()
                return True
            except Exception as e:
                logger.warning(f"Supabase mark_notification_read failed: {e}")

        for n in self._notifications_store:
            if n.get("id") == notification_id and n.get("user_id") == user_id:
                n["is_read"] = True
                return True
        return False

    def mark_all_notifications_read(
        self, user_id: str, token: Optional[str] = None
    ) -> bool:
        """Marks all notifications for user as read."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                client.table("notifications").update({"is_read": True}).eq("user_id", user_id).execute()
                return True
            except Exception as e:
                logger.warning(f"Supabase mark_all_notifications_read failed: {e}")

        for n in self._notifications_store:
            if n.get("user_id") == user_id:
                n["is_read"] = True
        return True

    def create_notification(
        self, user_id: str, title: str, message: str, order_id: Optional[str] = None, token: Optional[str] = None
    ) -> Dict[str, Any]:
        """Creates a notification record."""
        record = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "title": title,
            "message": message,
            "order_id": order_id,
            "is_read": False,
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                res = client.table("notifications").insert({
                    "id": record["id"],
                    "user_id": user_id,
                    "title": title,
                    "message": message,
                    "order_id": order_id,
                    "is_read": False
                }).execute()
                if res.data:
                    return serialize_notification(res.data[0])
            except Exception as e:
                logger.warning(f"Could not insert notification into Supabase: {e}")

        self._notifications_store.insert(0, record)
        return serialize_notification(record)

    # =========================================================================
    # REVIEWS & RATINGS OPERATIONS
    # =========================================================================

    def create_review(
        self,
        order_id: str,
        buyer_id: str,
        rating: int,
        comment: Optional[str] = None,
        token: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Creates a review for a delivered order.
        Validates:
        1. Order exists
        2. Caller is the buyer of the order
        3. Order status is 'Delivered'
        4. Exactly one review per order
        """
        # Fetch order
        order = self.get_order_by_id(order_id, token)
        if not order:
            raise DatabaseError("Order not found")

        # Buyer ownership validation
        actual_buyer_id = str(order.get("buyerId") or order.get("buyer_id") or "")
        if actual_buyer_id != str(buyer_id):
            raise DatabaseError("You can only review orders that you purchased")

        # Delivered status validation
        status = order.get("status")
        if status != "Delivered":
            raise DatabaseError(f"Only Delivered orders can be reviewed. Current status: {status}")

        # Check existing review
        existing = self.get_review_for_order(order_id, token)
        if existing:
            raise DatabaseError("This order has already been reviewed")

        produce_id = str(order.get("produceId") or order.get("produce_id") or "")
        farmer_id = str(order.get("farmerId") or order.get("farmer_id") or "")
        buyer_name = order.get("buyerName") or order.get("buyer_name") or "Verified Buyer"
        order_uuid = str(order.get("id") or order_id)

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                rpc_res = client.rpc("submit_order_review", {
                    "p_order_id": order_uuid,
                    "p_rating": rating,
                    "p_comment": comment
                }).execute()
                if rpc_res.data:
                    return serialize_review(rpc_res.data)
            except Exception as e:
                logger.warning(f"submit_order_review RPC failed, falling back to direct table insert: {e}")
                try:
                    res = client.table("reviews").insert({
                        "order_id": order_uuid,
                        "produce_id": produce_id,
                        "farmer_id": farmer_id,
                        "buyer_id": buyer_id,
                        "buyer_name": buyer_name,
                        "rating": rating,
                        "comment": comment
                    }).execute()
                    if res.data:
                        return serialize_review(res.data[0])
                except Exception as ex:
                    logger.error(f"Direct reviews insert failed: {ex}", exc_info=True)
                    raise DatabaseError(f"Could not submit review: {ex}")

        review_record = {
            "id": f"rev-{uuid.uuid4()}",
            "order_id": order_id,
            "produce_id": produce_id,
            "farmer_id": farmer_id,
            "buyer_id": buyer_id,
            "buyer_name": buyer_name,
            "rating": rating,
            "comment": comment,
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat()
        }
        self._reviews_store.insert(0, review_record)
        return serialize_review(review_record)

    def get_review_for_order(self, order_id: str, token: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Checks if a review exists for a specific order."""
        if Config.is_supabase_configured():
            try:
                target_uuid = order_id
                order_obj = self.get_order_by_id(order_id, token)
                if order_obj and order_obj.get("id"):
                    target_uuid = str(order_obj["id"])
                client = self.get_client(token)
                res = client.table("reviews").select("*").eq("order_id", target_uuid).limit(1).execute()
                if res.data:
                    return serialize_review(res.data[0])
                return None
            except Exception as e:
                logger.warning(f"Supabase get_review_for_order failed: {e}")

        for r in self._reviews_store:
            if str(r.get("order_id") or r.get("orderId")) == str(order_id):
                return serialize_review(r)
        return None

    def get_reviews_for_produce(
        self, produce_id: str, page: int = 1, limit: int = 5, token: Optional[str] = None
    ) -> Dict[str, Any]:
        """Returns paginated reviews for a specific produce item with average rating and total count."""
        page = max(1, page)
        limit = max(1, min(limit, 50))
        offset = (page - 1) * limit

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                all_res = client.table("reviews").select("rating").eq("produce_id", produce_id).execute()
                all_ratings = [r["rating"] for r in (all_res.data or []) if r.get("rating") is not None]
                total = len(all_ratings)
                avg = round(sum(all_ratings) / total, 1) if total > 0 else 0.0

                page_res = client.table("reviews").select("*").eq("produce_id", produce_id)\
                    .order("created_at", desc=True).range(offset, offset + limit - 1).execute()
                reviews = [serialize_review(r) for r in (page_res.data or [])]
                return {
                    "reviews": reviews,
                    "average": avg,
                    "count": total,
                    "page": page,
                    "hasMore": (offset + len(reviews)) < total
                }
            except Exception as e:
                logger.warning(f"Supabase get_reviews_for_produce failed: {e}")

        matching = [
            r for r in self._reviews_store
            if str(r.get("produce_id") or r.get("produceId")) == str(produce_id)
        ]
        matching.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
        total = len(matching)
        avg = round(sum(int(r.get("rating", 5)) for r in matching) / total, 1) if total > 0 else 0.0
        paged = matching[offset:offset + limit]
        return {
            "reviews": [serialize_review(r) for r in paged],
            "average": avg,
            "count": total,
            "page": page,
            "hasMore": (offset + len(paged)) < total
        }

    def get_reviews_for_farmer(
        self, farmer_id: str, limit: int = 5, token: Optional[str] = None
    ) -> Dict[str, Any]:
        """Returns overall average rating and latest reviews for a farmer."""
        limit = max(1, min(limit, 50))

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                all_res = client.table("reviews").select("rating").eq("farmer_id", farmer_id).execute()
                all_ratings = [r["rating"] for r in (all_res.data or []) if r.get("rating") is not None]
                total = len(all_ratings)
                avg = round(sum(all_ratings) / total, 1) if total > 0 else 0.0

                latest_res = client.table("reviews").select("*").eq("farmer_id", farmer_id)\
                    .order("created_at", desc=True).limit(limit).execute()
                reviews = [serialize_review(r) for r in (latest_res.data or [])]
                return {
                    "reviews": reviews,
                    "average": avg,
                    "count": total
                }
            except Exception as e:
                logger.warning(f"Supabase get_reviews_for_farmer failed: {e}")

        matching = [
            r for r in self._reviews_store
            if str(r.get("farmer_id") or r.get("farmerId")) == str(farmer_id)
        ]
        matching.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
        total = len(matching)
        avg = round(sum(int(r.get("rating", 5)) for r in matching) / total, 1) if total > 0 else 0.0
        latest = matching[:limit]
        return {
            "reviews": [serialize_review(r) for r in latest],
            "average": avg,
            "count": total
        }

    def get_market_crop_list(self, token: Optional[str] = None) -> List[Dict[str, Any]]:
        """Returns distinct crop names and benchmark summaries available across listings."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                res = client.table("produce").select("name, category, unit, price").gt("quantity", 0).execute()
                items = res.data or []
            except Exception as e:
                logger.warning(f"Supabase get_market_crop_list failed: {e}")
                items = self._produce_store
        else:
            items = self._produce_store

        crops_map: Dict[str, Dict[str, Any]] = {}
        for item in items:
            name = (item.get("name") or "").strip()
            if not name:
                continue
            key = name.lower()
            price = float(item.get("price") or 0)
            if key not in crops_map:
                crops_map[key] = {
                    "name": name,
                    "category": item.get("category") or "Vegetables",
                    "unit": item.get("unit") or "Kg",
                    "prices": [],
                    "count": 0
                }
            if price > 0:
                crops_map[key]["prices"].append(price)
                crops_map[key]["count"] += 1

        result = []
        for c in crops_map.values():
            prices = c["prices"]
            cnt = len(prices)
            has_enough = cnt >= 3
            result.append({
                "name": c["name"],
                "category": c["category"],
                "unit": c["unit"],
                "count": cnt,
                "hasEnoughData": has_enough,
                "average": round(sum(prices) / cnt, 1) if has_enough else None,
                "min": round(min(prices), 1) if has_enough else None,
                "max": round(max(prices), 1) if has_enough else None,
            })
        result.sort(key=lambda x: x["name"])
        return result

    def get_market_prices(
        self,
        crop: Optional[str] = None,
        unit: Optional[str] = None,
        period: Optional[str] = None,
        exclude_farmer_id: Optional[str] = None,
        token: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Calculates market price stats (average, min, max, count) and historical chart points.
        Rules:
        - Case-insensitive crop name matching.
        - Ignores farmer's own listing if exclude_farmer_id is provided.
        - If fewer than 3 listings exist, average/min/max are None, hasEnoughData=False. Never invent data.
        """
        if not crop or not crop.strip():
            crops = self.get_market_crop_list(token=token)
            return {
                "crops": crops,
                "count": len(crops)
            }

        crop_clean = crop.strip().lower()
        unit_clean = unit.strip().lower() if unit else None

        items: List[Dict[str, Any]] = []
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                query = client.table("produce").select("*")
                if exclude_farmer_id:
                    query = query.neq("farmer_id", str(exclude_farmer_id))
                res = query.execute()
                items = res.data or []
            except Exception as e:
                logger.warning(f"Supabase get_market_prices query failed: {e}")
                items = self._produce_store
        else:
            items = self._produce_store

        # Filter items
        matching = []
        for item in items:
            item_crop = (item.get("name") or "").strip().lower()
            # Check crop match: substring or word match
            if crop_clean not in item_crop and item_crop not in crop_clean:
                continue

            # Unit match if provided
            if unit_clean:
                item_unit = (item.get("unit") or "").strip().lower()
                if item_unit != unit_clean:
                    continue

            # Exclude farmer's own listing
            if exclude_farmer_id:
                fid = str(item.get("farmer_id") or item.get("farmerId") or "")
                if fid == str(exclude_farmer_id):
                    continue

            price = float(item.get("price") or 0)
            if price > 0:
                matching.append(item)

        count = len(matching)
        target_unit = unit or (matching[0].get("unit") if matching else "Kg")

        if count < 3:
            return {
                "crop": crop.strip(),
                "unit": target_unit,
                "count": count,
                "hasEnoughData": False,
                "average": None,
                "min": None,
                "max": None,
                "message": "Not enough data yet",
                "chartData": []
            }

        prices = [float(p.get("price") or 0) for p in matching]
        avg_price = round(sum(prices) / count, 1)
        min_price = round(min(prices), 1)
        max_price = round(max(prices), 1)

        # Build chart data based on listing creation date & period (week vs month)
        days_limit = 7 if period == "week" else 30
        cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days_limit)

        dated_items = []
        for p in matching:
            dt_str = p.get("created_at") or p.get("date_added") or p.get("createdAt")
            dt = None
            if dt_str:
                try:
                    dt = datetime.datetime.fromisoformat(str(dt_str).replace("Z", "+00:00"))
                except Exception:
                    pass
            if not dt:
                dt = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=2)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=datetime.timezone.utc)
            if dt >= cutoff:
                dated_items.append((dt, float(p.get("price") or 0)))

        # Group by date for chart bars
        daily_groups: Dict[str, List[float]] = {}
        for dt, pr in dated_items:
            day_label = dt.strftime("%d %b")
            daily_groups.setdefault(day_label, []).append(pr)

        chart_data = []
        for day_label, day_prices in daily_groups.items():
            day_avg = round(sum(day_prices) / len(day_prices), 1)
            chart_data.append({
                "label": day_label,
                "average": day_avg,
                "count": len(day_prices)
            })

        if not chart_data:
            chart_data = [
                {"label": "Current Market", "average": avg_price, "count": count}
            ]

        return {
            "crop": crop.strip(),
            "unit": target_unit,
            "count": count,
            "hasEnoughData": True,
            "average": avg_price,
            "min": min_price,
            "max": max_price,
            "period": period or "month",
            "chartData": chart_data
        }

    def add_favorite(
        self,
        buyer_id: str,
        produce_id: Optional[str] = None,
        farmer_id: Optional[str] = None,
        token: Optional[str] = None
    ) -> Dict[str, Any]:
        """Adds a produce or farmer to buyer's favorites."""
        fav_type = "farmer" if farmer_id else "produce"
        fav_id = f"fav-{uuid.uuid4()}"
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()

        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                row = {
                    "buyer_id": buyer_id,
                    "favorite_type": fav_type,
                    "created_at": now_iso
                }
                if produce_id:
                    row["produce_id"] = produce_id
                if farmer_id:
                    row["farmer_id"] = farmer_id

                res = client.table("favorites").insert(row).execute()
                if res.data:
                    return res.data[0]
            except Exception as e:
                logger.warning(f"Supabase add_favorite failed: {e}")
                if "duplicate" in str(e).lower() or "unique" in str(e).lower():
                    raise DatabaseError("Already in your favorites")
                raise DatabaseError(f"Could not save favorite: {e}")

        # In-memory check
        for f in self._favorites_store:
            if str(f.get("buyer_id")) == str(buyer_id):
                if produce_id and str(f.get("produce_id")) == str(produce_id):
                    raise DatabaseError("Already in your favorites")
                if farmer_id and str(f.get("farmer_id")) == str(farmer_id):
                    raise DatabaseError("Already in your favorites")

        fav_record = {
            "id": fav_id,
            "buyer_id": buyer_id,
            "produce_id": produce_id,
            "farmer_id": farmer_id,
            "favorite_type": fav_type,
            "created_at": now_iso
        }
        self._favorites_store.append(fav_record)
        return fav_record

    def remove_favorite(
        self,
        buyer_id: str,
        produce_id: Optional[str] = None,
        farmer_id: Optional[str] = None,
        token: Optional[str] = None
    ) -> bool:
        """Removes a produce or farmer from buyer's favorites."""
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                query = client.table("favorites").delete().eq("buyer_id", buyer_id)
                if produce_id:
                    query = query.eq("produce_id", produce_id)
                elif farmer_id:
                    query = query.eq("farmer_id", farmer_id)
                query.execute()
                return True
            except Exception as e:
                logger.warning(f"Supabase remove_favorite failed: {e}")
                raise DatabaseError(f"Could not remove favorite: {e}")

        initial_len = len(self._favorites_store)
        self._favorites_store = [
            f for f in self._favorites_store
            if not (
                str(f.get("buyer_id")) == str(buyer_id) and (
                    (produce_id and str(f.get("produce_id")) == str(produce_id)) or
                    (farmer_id and str(f.get("farmer_id")) == str(farmer_id))
                )
            )
        ]
        return len(self._favorites_store) < initial_len

    def list_favorites(self, buyer_id: str, token: Optional[str] = None) -> Dict[str, Any]:
        """Returns favorited produce items and favorited farmers for a buyer."""
        fav_rows = []
        if Config.is_supabase_configured():
            try:
                client = self.get_client(token)
                res = client.table("favorites").select("*").eq("buyer_id", buyer_id).execute()
                fav_rows = res.data or []
            except Exception as e:
                logger.warning(f"Supabase list_favorites failed: {e}")
                fav_rows = [f for f in self._favorites_store if str(f.get("buyer_id")) == str(buyer_id)]
        else:
            fav_rows = [f for f in self._favorites_store if str(f.get("buyer_id")) == str(buyer_id)]

        fav_produce_ids = [str(f.get("produce_id")) for f in fav_rows if f.get("produce_id")]
        fav_farmer_ids = [str(f.get("farmer_id")) for f in fav_rows if f.get("farmer_id")]

        # Resolve produce items
        resolved_produce = []
        for pid in fav_produce_ids:
            item = None
            try:
                item = self.get_produce_by_id(pid, token=token)
            except Exception:
                pass
            if item:
                item_copy = dict(item)
                item_copy["isAvailable"] = float(item_copy.get("quantity", 0)) > 0
                resolved_produce.append(item_copy)
            else:
                resolved_produce.append({
                    "id": pid,
                    "name": "Produce Listing Unavailable",
                    "category": "Produce",
                    "quantity": 0,
                    "unit": "Kg",
                    "price": 0,
                    "location": "N/A",
                    "isAvailable": False
                })

        # Resolve farmers
        resolved_farmers = []
        for fid in fav_farmer_ids:
            farmer_profile = self._profiles_store.get(fid)
            farmer_name = farmer_profile.get("name") if farmer_profile else "Verified Farmer"
            farmer_crops = [p for p in self._produce_store if str(p.get("farmer_id") or p.get("farmerId")) == str(fid)]
            resolved_farmers.append({
                "id": fid,
                "name": farmer_name,
                "role": "farmer",
                "location": farmer_crops[0].get("location") if farmer_crops else "India",
                "activeListingsCount": len(farmer_crops)
            })

        return {
            "produce": resolved_produce,
            "farmers": resolved_farmers,
            "produceIds": fav_produce_ids,
            "farmerIds": fav_farmer_ids,
            "totalCount": len(fav_rows)
        }

    def get_farmer_earnings(
        self, farmer_id: str, period: str = "weekly", token: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Computes farmer sales revenue aggregated server-side from Delivered orders.
        Returns:
        {
            "chart": [{"label": ..., "amount": ..., "orders": ...}, ...],
            "totalEarnings": float,
            "totalOrders": int,
            "bestSellingCrop": str,
            "hasDeliveredOrders": bool
        }
        """
        period = (period or "weekly").lower().strip()
        if period not in ("weekly", "daily"):
            period = "weekly"

        orders = self.get_orders_for_user(user_id=farmer_id, role="farmer", token=token)
        delivered_orders = [o for o in orders if str(o.get("status", "")).lower() == "delivered"]

        now = datetime.datetime.now(datetime.timezone.utc)
        chart_items: List[Dict[str, Any]] = []
        delivered_in_period: List[Dict[str, Any]] = []

        def parse_order_dt(order: Dict[str, Any]) -> datetime.datetime:
            for f in ("deliveredAt", "delivered_at", "orderDate", "order_date", "created_at"):
                val = order.get(f)
                if val:
                    try:
                        dt_str = str(val).replace("Z", "+00:00")
                        dt = datetime.datetime.fromisoformat(dt_str)
                        if dt.tzinfo is None:
                            dt = dt.replace(tzinfo=datetime.timezone.utc)
                        return dt
                    except Exception:
                        pass
            return now

        if period == "daily":
            day_buckets = []
            for i in range(6, -1, -1):
                day_dt = now - datetime.timedelta(days=i)
                day_str = day_dt.strftime("%Y-%m-%d")
                label = "Today" if i == 0 else day_dt.strftime("%a (%d %b)")
                day_buckets.append({
                    "date_str": day_str,
                    "label": label,
                    "amount": 0.0,
                    "orders": 0
                })

            for order in delivered_orders:
                odt = parse_order_dt(order)
                ostr = odt.strftime("%Y-%m-%d")
                for b in day_buckets:
                    if b["date_str"] == ostr:
                        price = float(order.get("totalPrice") or order.get("total_price") or 0)
                        b["amount"] += price
                        b["orders"] += 1
                        delivered_in_period.append(order)
                        break

            chart_items = [
                {"label": b["label"], "amount": round(b["amount"], 2), "orders": b["orders"]}
                for b in day_buckets
            ]

        else:
            week_buckets = []
            for w in range(7, -1, -1):
                start_dt = (now - datetime.timedelta(days=(w + 1) * 7)).replace(hour=0, minute=0, second=0, microsecond=0)
                end_dt = (now - datetime.timedelta(days=w * 7)).replace(hour=23, minute=59, second=59, microsecond=999999) if w > 0 else now
                
                if w == 0:
                    label = "This Week"
                elif w == 1:
                    label = "Last Week"
                else:
                    label = f"Wk {start_dt.strftime('%d %b')}"

                week_buckets.append({
                    "start": start_dt,
                    "end": end_dt,
                    "label": label,
                    "amount": 0.0,
                    "orders": 0
                })

            for order in delivered_orders:
                odt = parse_order_dt(order)
                for b in week_buckets:
                    if b["start"] <= odt <= b["end"]:
                        price = float(order.get("totalPrice") or order.get("total_price") or 0)
                        b["amount"] += price
                        b["orders"] += 1
                        delivered_in_period.append(order)
                        break

            chart_items = [
                {"label": b["label"], "amount": round(b["amount"], 2), "orders": b["orders"]}
                for b in week_buckets
            ]

        total_earnings = sum(item["amount"] for item in chart_items)
        total_orders = sum(item["orders"] for item in chart_items)

        # Compute best selling crop in the selected period
        crop_revenue: Dict[str, float] = {}
        for o in delivered_in_period:
            cname = o.get("produceName") or o.get("produce_name") or o.get("name") or "Produce"
            p = float(o.get("totalPrice") or o.get("total_price") or 0)
            crop_revenue[cname] = crop_revenue.get(cname, 0.0) + p

        if crop_revenue:
            best_crop = max(crop_revenue.items(), key=lambda x: x[1])[0]
        else:
            best_crop = "None"

        return {
            "period": period,
            "chart": chart_items,
            "data": chart_items,
            "totalEarnings": round(total_earnings, 2),
            "totalOrders": total_orders,
            "bestSellingCrop": best_crop,
            "hasDeliveredOrders": len(delivered_orders) > 0
        }


# Global singleton instance
db = Database()

