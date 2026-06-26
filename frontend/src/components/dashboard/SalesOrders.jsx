import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Plus, X, ChevronDown } from "lucide-react";
import { toast } from "sonner";

const STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

export default function SalesOrders({ user }) {
  const [sos, setSos] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [modal, setModal] = useState(null);
  const isAdmin = user.role === "admin";

  const load = async () => {
    const [a, b, c] = await Promise.all([
      api.get("/sales-orders"),
      api.get("/products"),
      api.get("/customers"),
    ]);
    setSos(a.data); setProducts(b.data); setCustomers(c.data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => setModal({ customer_id: "", lines: [{ product_id: "", quantity: 1, price: 0 }] });

  const addLine = () => setModal(m => ({ ...m, lines: [...m.lines, { product_id: "", quantity: 1, price: 0 }] }));
  const updateLine = (i, k, v) => setModal(m => {
    const lines = [...m.lines];
    lines[i] = { ...lines[i], [k]: k === "quantity" ? parseInt(v) || 0 : k === "price" ? parseFloat(v) || 0 : v };
    if (k === "product_id") {
      const p = products.find(x => x.id === v);
      if (p) lines[i].price = p.price || 0;
    }
    return { ...m, lines };
  });
  const rmLine = (i) => setModal(m => ({ ...m, lines: m.lines.filter((_, idx) => idx !== i) }));

  const save = async () => {
    if (modal.lines.length === 0) return toast.error("Add at least one line");
    try {
      await api.post("/sales-orders", modal);
      toast.success("Sales order placed");
      setModal(null);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/sales-orders/${id}/status`, { status });
      toast.success("Status updated");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  return (
    <div className="space-y-5" data-testid="so-panel">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
          <span className="text-[#00f0ff]">[</span> SALES ORDERS <span className="text-[#00f0ff]">]</span>
        </h1>
        <button className="btn-neon flex items-center gap-2" onClick={openNew} data-testid="add-so-btn">
          <Plus className="w-3.5 h-3.5" /> NEW SO
        </button>
      </div>

      <div className="kpi-card overflow-x-auto" style={{ borderTopColor: "transparent" }}>
        <table className="tbl">
          <thead>
            <tr><th>SO #</th><th>CUSTOMER</th><th>LINES</th><th className="num">TOTAL</th><th>STATUS</th><th>DATE</th></tr>
          </thead>
          <tbody>
            {sos.map(so => (
              <tr key={so.id}>
                <td className="text-[#00f0ff]">{so.so_number}</td>
                <td>{so.customer_name}</td>
                <td className="text-[#94a3b8]">{so.lines.length}</td>
                <td className="num">${so.total.toFixed(2)}</td>
                <td>
                  {isAdmin ? (
                    <select className="input-neon !py-1 !text-xs" value={so.status} onChange={(e) => updateStatus(so.id, e.target.value)} data-testid={`status-${so.so_number}`}>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  ) : (
                    <span className={`badge ${so.status === "delivered" ? "badge-green" : so.status === "cancelled" ? "badge-red" : "badge-yellow"}`}>{so.status}</span>
                  )}
                </td>
                <td className="text-[#475569] text-xs">{new Date(so.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
            {sos.length === 0 && <tr><td colSpan={6} className="text-center text-[#475569] py-10 font-mono">{">"} No sales orders</td></tr>}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass neon-border-strong max-w-3xl w-full p-6 relative">
            <button onClick={() => setModal(null)} className="absolute top-3 right-3 text-[#94a3b8] hover:text-[#00f0ff]"><X className="w-5 h-5" /></button>
            <div className="font-display text-xl text-[#e2e8f0] mb-4">[ NEW SALES ORDER ]</div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">Customer (optional)</label>
              <select className="input-neon" value={modal.customer_id} onChange={(e) => setModal(m => ({ ...m, customer_id: e.target.value }))} data-testid="so-customer">
                <option value="">-- My account --</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="mt-4">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-2">Lines</div>
              <div className="space-y-2">
                {modal.lines.map((ln, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <select className="input-neon col-span-6" value={ln.product_id} onChange={(e) => updateLine(i, "product_id", e.target.value)} data-testid={`so-line-prod-${i}`}>
                      <option value="">-- product --</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.sku} — {p.name} (stock: {p.stock})</option>)}
                    </select>
                    <input type="number" className="input-neon col-span-2" placeholder="qty" value={ln.quantity} onChange={(e) => updateLine(i, "quantity", e.target.value)} />
                    <input type="number" step="0.01" className="input-neon col-span-3" placeholder="unit price" value={ln.price} onChange={(e) => updateLine(i, "price", e.target.value)} />
                    <button onClick={() => rmLine(i)} className="btn-ghost col-span-1 hover:!text-[#ff003c]"><X className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
              <button onClick={addLine} className="btn-ghost mt-2" data-testid="so-add-line">+ ADD LINE</button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setModal(null)}>CANCEL</button>
              <button className="btn-neon" onClick={save} data-testid="save-so">PLACE ORDER</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
