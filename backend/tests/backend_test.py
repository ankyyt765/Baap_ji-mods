"""Backend test suite for Global Fasteners Inventory API.
Covers auth, products, stock, suppliers, customers, POs, SOs, reports, users, AI chat.
Tokens are seeded via mongosh by the conftest fixture / test session bootstrap.
"""
import os
import time
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://bolt-control-2.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "test_database")


# --------------- Session bootstrap ---------------
@pytest.fixture(scope="session")
def tokens():
    """Seed an admin and a user session directly in Mongo and return tokens."""
    mc = MongoClient(MONGO_URL)
    db = mc[DB_NAME]
    worker = os.environ.get("PYTEST_XDIST_WORKER", "gw0")

    # Cross-worker barrier so only ONE worker wipes app data, but BOTH wait
    # until the wipe + seed completes before proceeding to create their own
    # admin/user identities. Uses a file lock + done-marker.
    import fcntl
    lock_path = "/tmp/gfs_test_setup.lock"
    done_path = "/tmp/gfs_test_setup.done"
    with open(lock_path, "w") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        if not os.path.exists(done_path):
            for coll in ("products", "suppliers", "customers", "stock_txns",
                         "purchase_orders", "sales_orders", "chat_messages"):
                db[coll].delete_many({})
            db.users.delete_many({"email": {"$regex": "globalfasteners.test"}})
            db.user_sessions.delete_many({"session_token": {"$regex": "^test_"}})
            # Mark done; deleted at session end by the same worker that created it.
            open(done_path, "w").write("ok")

    ts = int(time.time() * 1000)
    admin_id = f"test-admin-{worker}-{ts}"
    user_id = f"test-user-{worker}-{ts}"
    admin_tok = f"test_admin_{worker}_{ts}"
    user_tok = f"test_user_{worker}_{ts}"

    from datetime import datetime, timedelta, timezone
    now = datetime.now(timezone.utc)
    db.users.insert_one({
        "user_id": admin_id, "email": f"admin-{worker}@globalfasteners.test", "name": "Test Admin",
        "picture": "", "role": "admin", "created_at": now.isoformat(),
    })
    db.users.insert_one({
        "user_id": user_id, "email": f"user-{worker}@globalfasteners.test", "name": "Test User",
        "picture": "", "role": "user", "created_at": now.isoformat(),
    })
    db.user_sessions.insert_one({
        "user_id": admin_id, "session_token": admin_tok,
        "expires_at": now + timedelta(days=7), "created_at": now,
    })
    db.user_sessions.insert_one({
        "user_id": user_id, "session_token": user_tok,
        "expires_at": now + timedelta(days=7), "created_at": now,
    })
    out = {"admin": admin_tok, "user": user_tok, "admin_id": admin_id, "user_id": user_id}
    # Ensure demo data is seeded before any class-level tests run (xdist loadscope
    # does not guarantee TestSeed runs first within a worker).
    requests.post(f"{API}/seed/demo", headers=h(admin_tok), timeout=30)
    return out


def h(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# --------------- Auth tests ---------------
class TestAuth:
    def test_me_unauthenticated_returns_401(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_admin_token(self, tokens):
        r = requests.get(f"{API}/auth/me", headers=h(tokens["admin"]))
        assert r.status_code == 200
        body = r.json()
        assert body["email"].endswith("@globalfasteners.test")
        assert body["role"] == "admin"


# --------------- Seed ---------------
class TestSeed:
    def test_seed_demo_admin(self, tokens):
        r = requests.post(f"{API}/seed/demo", headers=h(tokens["admin"]))
        assert r.status_code == 200
        assert r.json().get("ok") is True


# --------------- Products ---------------
class TestProducts:
    created_id = None

    def test_list_products_has_seed(self, tokens):
        r = requests.get(f"{API}/products", headers=h(tokens["admin"]))
        assert r.status_code == 200
        prods = r.json()
        assert len(prods) >= 8
        skus = {p["sku"] for p in prods}
        assert "HX-M8-30" in skus

    def test_create_product(self, tokens):
        payload = {"sku": "TEST-BOLT-01", "name": "Test Bolt", "category": "bolt", "stock": 50, "price": 1.50}
        r = requests.post(f"{API}/products", headers=h(tokens["admin"]), json=payload)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["sku"] == "TEST-BOLT-01"
        assert body["stock"] == 50
        TestProducts.created_id = body["id"]

    def test_create_duplicate_sku_returns_400(self, tokens):
        payload = {"sku": "TEST-BOLT-01", "name": "Dup", "category": "bolt"}
        r = requests.post(f"{API}/products", headers=h(tokens["admin"]), json=payload)
        assert r.status_code == 400

    def test_non_admin_cannot_create(self, tokens):
        payload = {"sku": "TEST-NOTALLOWED", "name": "x", "category": "bolt"}
        r = requests.post(f"{API}/products", headers=h(tokens["user"]), json=payload)
        assert r.status_code == 403

    def test_update_product(self, tokens):
        pid = TestProducts.created_id
        r = requests.patch(f"{API}/products/{pid}", headers=h(tokens["admin"]), json={"stock": 200})
        assert r.status_code == 200
        assert r.json()["stock"] == 200

    def test_delete_product(self, tokens):
        pid = TestProducts.created_id
        r = requests.delete(f"{API}/products/{pid}", headers=h(tokens["admin"]))
        assert r.status_code == 200


# --------------- Stock transactions ---------------
class TestStockTxns:
    def _get_product(self, tokens, sku):
        r = requests.get(f"{API}/products", headers=h(tokens["admin"]))
        for p in r.json():
            if p["sku"] == sku:
                return p
        return None

    def test_stock_in_increases_stock(self, tokens):
        prod = self._get_product(tokens, "HX-M8-30")
        assert prod is not None
        before = prod["stock"]
        r = requests.post(f"{API}/stock-txns", headers=h(tokens["admin"]),
                          json={"product_id": prod["id"], "type": "in", "quantity": 100, "note": "test"})
        assert r.status_code == 200, r.text
        after = self._get_product(tokens, "HX-M8-30")["stock"]
        assert after == before + 100

    def test_stock_out_too_much_returns_400(self, tokens):
        prod = self._get_product(tokens, "HX-M8-30")
        r = requests.post(f"{API}/stock-txns", headers=h(tokens["admin"]),
                          json={"product_id": prod["id"], "type": "out", "quantity": prod["stock"] + 100, "note": "x"})
        assert r.status_code == 400


# --------------- Suppliers / Customers ---------------
class TestSuppliersCustomers:
    def test_list_suppliers(self, tokens):
        r = requests.get(f"{API}/suppliers", headers=h(tokens["admin"]))
        assert r.status_code == 200
        assert len(r.json()) >= 3

    def test_create_supplier(self, tokens):
        r = requests.post(f"{API}/suppliers", headers=h(tokens["admin"]),
                          json={"name": "TEST_Acme Supplier", "email": "s@t.com"})
        assert r.status_code == 200
        assert r.json()["name"] == "TEST_Acme Supplier"

    def test_create_customer(self, tokens):
        r = requests.post(f"{API}/customers", headers=h(tokens["admin"]),
                          json={"name": "TEST_Customer", "email": "c@t.com"})
        assert r.status_code == 200


# --------------- Purchase Orders ---------------
class TestPurchaseOrders:
    po_id = None
    pre_stock = None
    prod_id = None
    qty = 25

    def test_create_po(self, tokens):
        sup = requests.get(f"{API}/suppliers", headers=h(tokens["admin"])).json()[0]
        prods = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        prod = next(p for p in prods if p["sku"] == "HX-M10-50")
        TestPurchaseOrders.prod_id = prod["id"]
        TestPurchaseOrders.pre_stock = prod["stock"]
        r = requests.post(f"{API}/purchase-orders", headers=h(tokens["admin"]), json={
            "supplier_id": sup["id"],
            "lines": [{"product_id": prod["id"], "quantity": TestPurchaseOrders.qty, "price": 0.40}],
        })
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["status"] == "draft"
        TestPurchaseOrders.po_id = body["id"]

    def test_receive_po_increases_stock(self, tokens):
        r = requests.patch(f"{API}/purchase-orders/{TestPurchaseOrders.po_id}/receive", headers=h(tokens["admin"]))
        assert r.status_code == 200
        assert r.json()["status"] == "received"
        prods = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        prod = next(p for p in prods if p["id"] == TestPurchaseOrders.prod_id)
        assert prod["stock"] == TestPurchaseOrders.pre_stock + TestPurchaseOrders.qty


# --------------- Sales Orders ---------------
class TestSalesOrders:
    so_id = None
    prod_id = None
    pre_stock = None
    qty = 10

    def test_create_so(self, tokens):
        prods = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        prod = next(p for p in prods if p["sku"] == "NT-M8")
        TestSalesOrders.prod_id = prod["id"]
        TestSalesOrders.pre_stock = prod["stock"]
        r = requests.post(f"{API}/sales-orders", headers=h(tokens["admin"]), json={
            "lines": [{"product_id": prod["id"], "quantity": TestSalesOrders.qty, "price": 0.20}]
        })
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["status"] == "pending"
        TestSalesOrders.so_id = body["id"]

    def test_confirm_so_deducts_stock(self, tokens):
        r = requests.patch(f"{API}/sales-orders/{TestSalesOrders.so_id}/status",
                           headers=h(tokens["admin"]), json={"status": "confirmed"})
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "confirmed"
        prods = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        prod = next(p for p in prods if p["id"] == TestSalesOrders.prod_id)
        assert prod["stock"] == TestSalesOrders.pre_stock - TestSalesOrders.qty


# --------------- Reports ---------------
class TestReports:
    def test_overview(self, tokens):
        r = requests.get(f"{API}/reports/overview", headers=h(tokens["admin"]))
        assert r.status_code == 200
        b = r.json()
        for k in ("total_skus", "total_units", "inventory_value", "low_stock_items",
                  "pending_sales_orders", "pending_purchase_orders", "category_breakdown"):
            assert k in b

    def test_sales_trend(self, tokens):
        r = requests.get(f"{API}/reports/sales-trend", headers=h(tokens["admin"]))
        assert r.status_code == 200
        arr = r.json()
        assert isinstance(arr, list)
        if arr:
            assert "date" in arr[0] and "total" in arr[0]


# --------------- Users / RBAC ---------------
class TestUsers:
    def test_list_users_admin(self, tokens):
        r = requests.get(f"{API}/users", headers=h(tokens["admin"]))
        assert r.status_code == 200
        emails = {u["email"] for u in r.json()}
        assert any(e.endswith("@globalfasteners.test") for e in emails)

    def test_list_users_forbidden_for_user(self, tokens):
        r = requests.get(f"{API}/users", headers=h(tokens["user"]))
        assert r.status_code == 403

    def test_promote_user_role(self, tokens):
        uid = tokens["user_id"]
        r = requests.patch(f"{API}/users/{uid}/role", headers=h(tokens["admin"]), json={"role": "admin"})
        assert r.status_code == 200
        assert r.json()["role"] == "admin"
        # revert for subsequent tests
        requests.patch(f"{API}/users/{uid}/role", headers=h(tokens["admin"]), json={"role": "user"})


# --------------- AI Chat (Gemini 3 Flash via Emergent) ---------------
class TestAIChat:
    def test_ai_chat_basic(self, tokens):
        r = requests.post(f"{API}/ai/chat", headers=h(tokens["admin"]),
                          json={"message": "How many products do we have?"}, timeout=60)
        assert r.status_code == 200, r.text
        b = r.json()
        assert "session_id" in b
        assert "message" in b
        assert isinstance(b.get("actions", []), list)

    def test_ai_chat_admin_stock_in_action(self, tokens):
        # snapshot stock
        prods = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        before = next(p for p in prods if p["sku"] == "HX-M8-30")["stock"]
        prompt = "Add 200 units of stock to SKU HX-M8-30 with note testing"
        r = requests.post(f"{API}/ai/chat", headers=h(tokens["admin"]),
                          json={"message": prompt}, timeout=90)
        assert r.status_code == 200, r.text
        b = r.json()
        # action should have been executed
        assert any(a.get("type") == "stock_in" and a.get("ok") for a in b.get("actions", [])), f"actions={b.get('actions')}"
        prods2 = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        after = next(p for p in prods2 if p["sku"] == "HX-M8-30")["stock"]
        assert after == before + 200, f"expected {before+200}, got {after}"

    def test_ai_chat_admin_create_product(self, tokens):
        # ensure SKU not present
        prods = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        for p in prods:
            if p["sku"] == "AI-NUT-99":
                requests.delete(f"{API}/products/{p['id']}", headers=h(tokens["admin"]))
        prompt = "Create a new product: SKU AI-NUT-99, Hex Nut M12, category nut, stock 80, price 0.15"
        r = requests.post(f"{API}/ai/chat", headers=h(tokens["admin"]),
                          json={"message": prompt}, timeout=90)
        assert r.status_code == 200, r.text
        b = r.json()
        assert any(a.get("type") == "create_product" and a.get("ok") for a in b.get("actions", [])), f"actions={b.get('actions')}"
        prods2 = requests.get(f"{API}/products", headers=h(tokens["admin"])).json()
        assert any(p["sku"] == "AI-NUT-99" for p in prods2)

    def test_ai_chat_non_admin_no_actions_executed(self, tokens):
        r = requests.post(f"{API}/ai/chat", headers=h(tokens["user"]),
                          json={"message": "Add 50 units of stock to SKU HX-M8-30"}, timeout=60)
        assert r.status_code == 200, r.text
        b = r.json()
        # For non-admin, _execute_actions returns []
        assert b.get("actions") == []
