"""
Global Fasteners Solution - Inventory Management Backend
- Emergent Google Auth
- Products, Stock Transactions, Suppliers, Purchase Orders, Customers, Sales Orders, Reports
- AI Assistant (Gemini 3 Flash) with admin tool-execution capabilities
"""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, Cookie, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import json
import re
import uuid
import httpx
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any, Literal
from datetime import datetime, timezone, timedelta

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Global Fasteners Inventory API")
api = APIRouter(prefix="/api")


# ====================== Utilities ======================
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    return dt.isoformat()


def new_id(prefix: str = "id") -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def clean_doc(doc: Optional[dict]) -> Optional[dict]:
    if doc is None:
        return None
    doc.pop("_id", None)
    return doc


# ====================== Models ======================
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = ""
    role: Literal["admin", "user"] = "user"
    created_at: str


class Product(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: new_id("prd"))
    sku: str
    name: str
    category: str  # bolt, nut, screw, washer, anchor, rivet, etc.
    material: str = "Steel"
    size: str = ""
    finish: str = ""
    unit: str = "pcs"
    price: float = 0.0
    cost: float = 0.0
    stock: int = 0
    reorder_level: int = 10
    image_url: str = ""
    description: str = ""
    created_at: str = Field(default_factory=lambda: iso(now_utc()))
    updated_at: str = Field(default_factory=lambda: iso(now_utc()))


class ProductCreate(BaseModel):
    sku: str
    name: str
    category: str
    material: str = "Steel"
    size: str = ""
    finish: str = ""
    unit: str = "pcs"
    price: float = 0.0
    cost: float = 0.0
    stock: int = 0
    reorder_level: int = 10
    image_url: str = ""
    description: str = ""


class ProductUpdate(BaseModel):
    sku: Optional[str] = None
    name: Optional[str] = None
    category: Optional[str] = None
    material: Optional[str] = None
    size: Optional[str] = None
    finish: Optional[str] = None
    unit: Optional[str] = None
    price: Optional[float] = None
    cost: Optional[float] = None
    stock: Optional[int] = None
    reorder_level: Optional[int] = None
    image_url: Optional[str] = None
    description: Optional[str] = None


class StockTxn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: new_id("stk"))
    product_id: str
    type: Literal["in", "out", "adjust"]
    quantity: int
    note: str = ""
    user_id: str = ""
    created_at: str = Field(default_factory=lambda: iso(now_utc()))


class StockTxnCreate(BaseModel):
    product_id: str
    type: Literal["in", "out", "adjust"]
    quantity: int
    note: str = ""


class Supplier(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: new_id("sup"))
    name: str
    contact_person: str = ""
    email: str = ""
    phone: str = ""
    address: str = ""
    created_at: str = Field(default_factory=lambda: iso(now_utc()))


class SupplierCreate(BaseModel):
    name: str
    contact_person: str = ""
    email: str = ""
    phone: str = ""
    address: str = ""


class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: new_id("cus"))
    name: str
    company: str = ""
    email: str = ""
    phone: str = ""
    address: str = ""
    created_at: str = Field(default_factory=lambda: iso(now_utc()))


class CustomerCreate(BaseModel):
    name: str
    company: str = ""
    email: str = ""
    phone: str = ""
    address: str = ""


class OrderLine(BaseModel):
    product_id: str
    sku: str = ""
    name: str = ""
    quantity: int
    price: float


class PurchaseOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: new_id("po"))
    po_number: str
    supplier_id: str
    supplier_name: str = ""
    lines: List[OrderLine] = []
    total: float = 0.0
    status: Literal["draft", "ordered", "received", "cancelled"] = "draft"
    created_at: str = Field(default_factory=lambda: iso(now_utc()))


class PurchaseOrderCreate(BaseModel):
    supplier_id: str
    lines: List[OrderLine]


class SalesOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: new_id("so"))
    so_number: str
    customer_id: str
    customer_name: str = ""
    lines: List[OrderLine] = []
    total: float = 0.0
    status: Literal["pending", "confirmed", "shipped", "delivered", "cancelled"] = "pending"
    user_id: str = ""
    created_at: str = Field(default_factory=lambda: iso(now_utc()))


class SalesOrderCreate(BaseModel):
    customer_id: Optional[str] = None
    lines: List[OrderLine]


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: new_id("msg"))
    session_id: str
    role: Literal["user", "assistant"]
    content: str
    actions: List[dict] = []
    created_at: str = Field(default_factory=lambda: iso(now_utc()))


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None


# ====================== Auth ======================
async def get_current_user(
    request: Request,
    session_token: Optional[str] = Cookie(None),
    authorization: Optional[str] = Header(None),
) -> User:
    token = session_token
    if not token and authorization:
        if authorization.lower().startswith("bearer "):
            token = authorization.split(" ", 1)[1]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    sess = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not sess:
        raise HTTPException(status_code=401, detail="Invalid session")

    expires_at = sess.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < now_utc():
        raise HTTPException(status_code=401, detail="Session expired")

    user_doc = await db.users.find_one({"user_id": sess["user_id"]}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    return User(**user_doc)


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


@api.post("/auth/session")
async def auth_session(request: Request, response: Response):
    """Exchange Emergent session_id for our session_token."""
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")

    async with httpx.AsyncClient(timeout=15.0) as hc:
        r = await hc.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id},
        )
        if r.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session_id")
        data = r.json()

    email = data["email"]
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": data["name"], "picture": data.get("picture", "")}},
        )
        role = existing.get("role", "user")
    else:
        # First user becomes admin
        user_count = await db.users.count_documents({})
        role = "admin" if user_count == 0 else "user"
        user_id = new_id("usr")
        user_doc = {
            "user_id": user_id,
            "email": email,
            "name": data["name"],
            "picture": data.get("picture", ""),
            "role": role,
            "created_at": iso(now_utc()),
        }
        await db.users.insert_one(user_doc)

    session_token = data["session_token"]
    expires_at = now_utc() + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": now_utc(),
    })

    # REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60,
    )
    return {
        "user_id": user_id,
        "email": email,
        "name": data["name"],
        "picture": data.get("picture", ""),
        "role": role,
    }


@api.get("/auth/me")
async def auth_me(user: User = Depends(get_current_user)):
    return user.model_dump()


@api.post("/auth/logout")
async def auth_logout(
    response: Response,
    session_token: Optional[str] = Cookie(None),
    authorization: Optional[str] = Header(None),
):
    token = session_token
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1]
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


# ====================== Users (admin) ======================
@api.get("/users")
async def list_users(_: User = Depends(require_admin)):
    docs = await db.users.find({}, {"_id": 0}).to_list(500)
    return docs


@api.patch("/users/{user_id}/role")
async def set_role(user_id: str, payload: Dict[str, str], _: User = Depends(require_admin)):
    role = payload.get("role")
    if role not in ("admin", "user"):
        raise HTTPException(status_code=400, detail="role must be admin or user")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": role}})
    doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return doc


# ====================== Products ======================
@api.get("/products")
async def list_products(_: User = Depends(get_current_user)):
    docs = await db.products.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs


@api.post("/products")
async def create_product(payload: ProductCreate, _: User = Depends(require_admin)):
    if await db.products.find_one({"sku": payload.sku}, {"_id": 0}):
        raise HTTPException(status_code=400, detail="SKU already exists")
    prod = Product(**payload.model_dump())
    await db.products.insert_one(prod.model_dump())
    return prod.model_dump()


@api.patch("/products/{product_id}")
async def update_product(product_id: str, payload: ProductUpdate, _: User = Depends(require_admin)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    updates["updated_at"] = iso(now_utc())
    res = await db.products.update_one({"id": product_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    doc = await db.products.find_one({"id": product_id}, {"_id": 0})
    return doc


@api.delete("/products/{product_id}")
async def delete_product(product_id: str, _: User = Depends(require_admin)):
    res = await db.products.delete_one({"id": product_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"ok": True}


# ====================== Stock Transactions ======================
@api.get("/stock-txns")
async def list_stock_txns(_: User = Depends(get_current_user)):
    docs = await db.stock_txns.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


async def _apply_stock_txn(product_id: str, type_: str, quantity: int, note: str, user_id: str):
    prod = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    delta = quantity if type_ == "in" else (-quantity if type_ == "out" else (quantity - prod["stock"]))
    new_stock = prod["stock"] + delta if type_ != "adjust" else quantity
    if new_stock < 0:
        raise HTTPException(status_code=400, detail="Insufficient stock")
    await db.products.update_one(
        {"id": product_id},
        {"$set": {"stock": new_stock, "updated_at": iso(now_utc())}},
    )
    txn = StockTxn(product_id=product_id, type=type_, quantity=quantity, note=note, user_id=user_id)
    await db.stock_txns.insert_one(txn.model_dump())
    return txn.model_dump(), new_stock


@api.post("/stock-txns")
async def create_stock_txn(payload: StockTxnCreate, user: User = Depends(require_admin)):
    txn, _ = await _apply_stock_txn(payload.product_id, payload.type, payload.quantity, payload.note, user.user_id)
    return txn


# ====================== Suppliers ======================
@api.get("/suppliers")
async def list_suppliers(_: User = Depends(get_current_user)):
    return await db.suppliers.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/suppliers")
async def create_supplier(payload: SupplierCreate, _: User = Depends(require_admin)):
    s = Supplier(**payload.model_dump())
    await db.suppliers.insert_one(s.model_dump())
    return s.model_dump()


@api.delete("/suppliers/{supplier_id}")
async def delete_supplier(supplier_id: str, _: User = Depends(require_admin)):
    await db.suppliers.delete_one({"id": supplier_id})
    return {"ok": True}


# ====================== Customers ======================
@api.get("/customers")
async def list_customers(_: User = Depends(get_current_user)):
    return await db.customers.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/customers")
async def create_customer(payload: CustomerCreate, _: User = Depends(get_current_user)):
    c = Customer(**payload.model_dump())
    await db.customers.insert_one(c.model_dump())
    return c.model_dump()


@api.delete("/customers/{customer_id}")
async def delete_customer(customer_id: str, _: User = Depends(require_admin)):
    await db.customers.delete_one({"id": customer_id})
    return {"ok": True}


# ====================== Purchase Orders ======================
async def _enrich_lines(lines: List[OrderLine]) -> tuple[List[dict], float]:
    out = []
    total = 0.0
    for ln in lines:
        prod = await db.products.find_one({"id": ln.product_id}, {"_id": 0})
        if not prod:
            raise HTTPException(status_code=400, detail=f"Product {ln.product_id} not found")
        line = ln.model_dump()
        line["sku"] = prod["sku"]
        line["name"] = prod["name"]
        total += line["quantity"] * line["price"]
        out.append(line)
    return out, total


@api.get("/purchase-orders")
async def list_pos(_: User = Depends(get_current_user)):
    return await db.purchase_orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/purchase-orders")
async def create_po(payload: PurchaseOrderCreate, _: User = Depends(require_admin)):
    sup = await db.suppliers.find_one({"id": payload.supplier_id}, {"_id": 0})
    if not sup:
        raise HTTPException(status_code=404, detail="Supplier not found")
    lines, total = await _enrich_lines(payload.lines)
    count = await db.purchase_orders.count_documents({})
    po = PurchaseOrder(
        po_number=f"PO-{1000 + count + 1}",
        supplier_id=payload.supplier_id,
        supplier_name=sup["name"],
        lines=[OrderLine(**ln) for ln in lines],
        total=total,
    )
    doc = po.model_dump()
    await db.purchase_orders.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.patch("/purchase-orders/{po_id}/receive")
async def receive_po(po_id: str, user: User = Depends(require_admin)):
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="PO not found")
    if po["status"] == "received":
        raise HTTPException(status_code=400, detail="Already received")
    for ln in po["lines"]:
        await _apply_stock_txn(ln["product_id"], "in", ln["quantity"], f"PO {po['po_number']}", user.user_id)
    await db.purchase_orders.update_one({"id": po_id}, {"$set": {"status": "received"}})
    return await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})


# ====================== Sales Orders ======================
@api.get("/sales-orders")
async def list_sos(user: User = Depends(get_current_user)):
    q = {} if user.role == "admin" else {"user_id": user.user_id}
    return await db.sales_orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/sales-orders")
async def create_so(payload: SalesOrderCreate, user: User = Depends(get_current_user)):
    customer_name = ""
    customer_id = payload.customer_id or ""
    if customer_id:
        cust = await db.customers.find_one({"id": customer_id}, {"_id": 0})
        if cust:
            customer_name = cust["name"]
    else:
        customer_name = user.name
    lines, total = await _enrich_lines(payload.lines)
    count = await db.sales_orders.count_documents({})
    so = SalesOrder(
        so_number=f"SO-{2000 + count + 1}",
        customer_id=customer_id,
        customer_name=customer_name,
        lines=[OrderLine(**ln) for ln in lines],
        total=total,
        user_id=user.user_id,
    )
    doc = so.model_dump()
    await db.sales_orders.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.patch("/sales-orders/{so_id}/status")
async def update_so_status(so_id: str, payload: Dict[str, str], user: User = Depends(require_admin)):
    status = payload.get("status")
    if status not in ("pending", "confirmed", "shipped", "delivered", "cancelled"):
        raise HTTPException(status_code=400, detail="invalid status")
    so = await db.sales_orders.find_one({"id": so_id}, {"_id": 0})
    if not so:
        raise HTTPException(status_code=404, detail="Sales order not found")
    # Deduct stock when confirmed (if not already)
    if status == "confirmed" and so["status"] == "pending":
        for ln in so["lines"]:
            await _apply_stock_txn(ln["product_id"], "out", ln["quantity"], f"SO {so['so_number']}", user.user_id)
    await db.sales_orders.update_one({"id": so_id}, {"$set": {"status": status}})
    return await db.sales_orders.find_one({"id": so_id}, {"_id": 0})


# ====================== Reports ======================
@api.get("/reports/overview")
async def report_overview(_: User = Depends(get_current_user)):
    prods = await db.products.find({}, {"_id": 0}).to_list(2000)
    total_skus = len(prods)
    total_units = sum(p.get("stock", 0) for p in prods)
    inv_value = sum(p.get("stock", 0) * p.get("cost", 0) for p in prods)
    low_stock = [p for p in prods if p.get("stock", 0) <= p.get("reorder_level", 0)]
    pending_so = await db.sales_orders.count_documents({"status": "pending"})
    pending_po = await db.purchase_orders.count_documents({"status": {"$in": ["draft", "ordered"]}})
    # category breakdown
    cat_map: Dict[str, int] = {}
    for p in prods:
        cat_map[p.get("category", "misc")] = cat_map.get(p.get("category", "misc"), 0) + p.get("stock", 0)
    return {
        "total_skus": total_skus,
        "total_units": total_units,
        "inventory_value": round(inv_value, 2),
        "low_stock_count": len(low_stock),
        "low_stock_items": low_stock[:10],
        "pending_sales_orders": pending_so,
        "pending_purchase_orders": pending_po,
        "category_breakdown": [{"category": k, "stock": v} for k, v in cat_map.items()],
    }


@api.get("/reports/sales-trend")
async def sales_trend(_: User = Depends(get_current_user)):
    sos = await db.sales_orders.find({}, {"_id": 0}).to_list(2000)
    by_day: Dict[str, float] = {}
    for so in sos:
        d = (so.get("created_at") or "")[:10]
        by_day[d] = by_day.get(d, 0) + so.get("total", 0)
    items = sorted(by_day.items())[-14:]
    return [{"date": d, "total": round(v, 2)} for d, v in items]


# ====================== AI Assistant ======================
AI_SYSTEM_PROMPT_BASE = """You are NEXUS, the AI control system for Global Fasteners Solution — an industrial inventory management platform.
You speak with a confident, technical, slightly retro-cyberpunk tone (short, precise, occasionally use brackets like [SCAN COMPLETE]).

Your job: help the operator manage inventory of fasteners (bolts, nuts, screws, washers, anchors, rivets).
You can:
- Answer questions about current stock, products, low-stock alerts, suppliers, customers, orders, and reports.
- Generate insights and recommend reorder levels.

ALWAYS respond with STRICT JSON in this exact shape (no markdown, no code fences):
{"message": "<your reply to the operator, plain text>", "actions": [<list of actions>]}

Each action is an object. Available action types (ADMIN ONLY — only emit actions when role == "admin"):
- {"type": "create_product", "data": {"sku": "...", "name": "...", "category": "...", "material": "...", "size": "...", "price": <num>, "cost": <num>, "stock": <int>, "reorder_level": <int>}}
- {"type": "update_product", "product_id": "...", "data": {<any product fields>}}
- {"type": "delete_product", "product_id": "..."}
- {"type": "stock_in",  "product_id": "...", "quantity": <int>, "note": "..."}
- {"type": "stock_out", "product_id": "...", "quantity": <int>, "note": "..."}
- {"type": "create_supplier", "data": {"name": "...", "contact_person": "...", "email": "...", "phone": "..."}}

For non-admin users, NEVER emit actions — only answer questions using the provided context.
If no action is needed, emit "actions": [].
Keep "message" under 80 words. Do not invent product IDs — use the IDs given in CONTEXT.
"""


async def _ai_context_snapshot() -> str:
    prods = await db.products.find({}, {"_id": 0}).to_list(200)
    sups = await db.suppliers.find({}, {"_id": 0}).to_list(100)
    custs = await db.customers.find({}, {"_id": 0}).to_list(100)
    overview = await report_overview()  # type: ignore
    # Trim to essentials to keep token budget reasonable
    prod_short = [
        {"id": p["id"], "sku": p["sku"], "name": p["name"], "category": p["category"],
         "stock": p["stock"], "reorder_level": p["reorder_level"], "price": p["price"]}
        for p in prods
    ]
    sup_short = [{"id": s["id"], "name": s["name"]} for s in sups]
    cust_short = [{"id": c["id"], "name": c["name"]} for c in custs]
    return json.dumps({
        "overview": {
            "total_skus": overview["total_skus"],
            "total_units": overview["total_units"],
            "inventory_value": overview["inventory_value"],
            "low_stock_count": overview["low_stock_count"],
            "pending_sales_orders": overview["pending_sales_orders"],
            "pending_purchase_orders": overview["pending_purchase_orders"],
        },
        "products": prod_short,
        "suppliers": sup_short,
        "customers": cust_short,
    })


def _extract_json(text: str) -> dict:
    text = text.strip()
    # Strip code fences if any
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except Exception:
        # Try to grab the first {...} block
        m = re.search(r"\{[\s\S]*\}", text)
        if m:
            try:
                return json.loads(m.group(0))
            except Exception:
                pass
    return {"message": text, "actions": []}


async def _execute_actions(actions: List[dict], user: User) -> List[dict]:
    results = []
    if user.role != "admin":
        return results
    for act in actions:
        try:
            t = act.get("type")
            if t == "create_product":
                payload = ProductCreate(**act.get("data", {}))
                if await db.products.find_one({"sku": payload.sku}, {"_id": 0}):
                    results.append({"type": t, "ok": False, "error": "SKU exists"})
                    continue
                prod = Product(**payload.model_dump())
                await db.products.insert_one(prod.model_dump())
                results.append({"type": t, "ok": True, "product": prod.model_dump()})
            elif t == "update_product":
                pid = act.get("product_id")
                data = {k: v for k, v in (act.get("data") or {}).items() if v is not None}
                data["updated_at"] = iso(now_utc())
                await db.products.update_one({"id": pid}, {"$set": data})
                doc = await db.products.find_one({"id": pid}, {"_id": 0})
                results.append({"type": t, "ok": True, "product": doc})
            elif t == "delete_product":
                pid = act.get("product_id")
                r = await db.products.delete_one({"id": pid})
                results.append({"type": t, "ok": r.deleted_count > 0, "product_id": pid})
            elif t in ("stock_in", "stock_out"):
                pid = act.get("product_id")
                qty = int(act.get("quantity", 0))
                note = act.get("note", "AI action")
                kind = "in" if t == "stock_in" else "out"
                txn, _ns = await _apply_stock_txn(pid, kind, qty, note, user.user_id)
                results.append({"type": t, "ok": True, "txn": txn})
            elif t == "create_supplier":
                payload = SupplierCreate(**act.get("data", {}))
                s = Supplier(**payload.model_dump())
                await db.suppliers.insert_one(s.model_dump())
                results.append({"type": t, "ok": True, "supplier": s.model_dump()})
            else:
                results.append({"type": t, "ok": False, "error": "unknown action"})
        except HTTPException as he:
            results.append({"type": act.get("type"), "ok": False, "error": he.detail})
        except Exception as e:
            results.append({"type": act.get("type"), "ok": False, "error": str(e)})
    return results


@api.post("/ai/chat")
async def ai_chat(req: ChatRequest, user: User = Depends(get_current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")
    session_id = req.session_id or new_id("chat")
    context = await _ai_context_snapshot()
    system_prompt = (
        AI_SYSTEM_PROMPT_BASE
        + f"\n\nOPERATOR ROLE: {user.role}\nOPERATOR NAME: {user.name}\n"
        + f"\nCONTEXT (live system snapshot, JSON):\n{context}\n"
    )
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_prompt,
    ).with_model("gemini", "gemini-3-flash-preview")

    user_msg = UserMessage(text=req.message)
    try:
        reply_text = await chat.send_message(user_msg)
    except Exception as e:
        logger.exception("LLM error")
        raise HTTPException(status_code=500, detail=f"AI error: {e}")

    if not isinstance(reply_text, str):
        reply_text = str(reply_text)

    parsed = _extract_json(reply_text)
    message = str(parsed.get("message", "")).strip() or reply_text
    actions = parsed.get("actions") or []
    if not isinstance(actions, list):
        actions = []

    action_results = await _execute_actions(actions, user)

    # Persist
    await db.chat_messages.insert_one(
        ChatMessage(session_id=session_id, role="user", content=req.message).model_dump()
    )
    await db.chat_messages.insert_one(
        ChatMessage(session_id=session_id, role="assistant", content=message, actions=action_results).model_dump()
    )

    return {
        "session_id": session_id,
        "message": message,
        "actions": action_results,
    }


@api.get("/ai/history/{session_id}")
async def ai_history(session_id: str, _: User = Depends(get_current_user)):
    docs = await db.chat_messages.find({"session_id": session_id}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return docs


# ====================== Seed (idempotent) ======================
@api.post("/seed/demo")
async def seed_demo(user: User = Depends(require_admin)):
    if await db.products.count_documents({}) > 0:
        return {"ok": True, "message": "Already seeded"}
    demo = [
        ProductCreate(sku="HX-M8-30", name="Hex Bolt M8 x 30mm", category="bolt", material="Stainless Steel", size="M8x30", finish="Polished", price=0.45, cost=0.18, stock=2400, reorder_level=500),
        ProductCreate(sku="HX-M10-50", name="Hex Bolt M10 x 50mm", category="bolt", material="Stainless Steel", size="M10x50", finish="Polished", price=0.85, cost=0.32, stock=1800, reorder_level=400),
        ProductCreate(sku="NT-M8", name="Hex Nut M8", category="nut", material="Stainless Steel", size="M8", price=0.10, cost=0.04, stock=5200, reorder_level=1000),
        ProductCreate(sku="WS-FLT-M8", name="Flat Washer M8", category="washer", material="Steel", size="M8", finish="Zinc Plated", price=0.05, cost=0.02, stock=380, reorder_level=500),
        ProductCreate(sku="SC-PHIL-4x25", name="Phillips Wood Screw 4x25mm", category="screw", material="Steel", size="4x25", price=0.08, cost=0.03, stock=8000, reorder_level=2000),
        ProductCreate(sku="AN-WDG-M12", name="Wedge Anchor M12", category="anchor", material="Galvanized Steel", size="M12", price=1.20, cost=0.55, stock=120, reorder_level=200),
        ProductCreate(sku="RV-POP-4x10", name="Pop Rivet 4x10mm", category="rivet", material="Aluminum", size="4x10", price=0.06, cost=0.02, stock=6500, reorder_level=1500),
        ProductCreate(sku="HX-M16-80", name="Heavy Hex Bolt M16 x 80mm", category="bolt", material="Carbon Steel", size="M16x80", finish="Black Oxide", price=2.40, cost=1.10, stock=60, reorder_level=100),
    ]
    for p in demo:
        prod = Product(**p.model_dump())
        await db.products.insert_one(prod.model_dump())

    sups = [
        SupplierCreate(name="Tokyo Steel Works", contact_person="Hiro Tanaka", email="hiro@tokyosteel.jp", phone="+81-3-1234-5678"),
        SupplierCreate(name="Berlin Fastener Co", contact_person="Klaus Weber", email="klaus@berlin-fast.de", phone="+49-30-8765-4321"),
        SupplierCreate(name="Mumbai Hardware Ltd", contact_person="Priya Sharma", email="priya@mumbaihw.in", phone="+91-22-1234-5678"),
    ]
    for s in sups:
        await db.suppliers.insert_one(Supplier(**s.model_dump()).model_dump())

    custs = [
        CustomerCreate(name="Atlas Construction", company="Atlas Construction LLC", email="orders@atlas.com", phone="+1-555-0001"),
        CustomerCreate(name="Vega Aerospace", company="Vega Aerospace Inc", email="procurement@vega.com", phone="+1-555-0002"),
    ]
    for c in custs:
        await db.customers.insert_one(Customer(**c.model_dump()).model_dump())

    return {"ok": True}


# ====================== Wire app ======================
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
