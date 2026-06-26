import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Plus, X, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function PurchaseOrders({ user }) {
  const [pos, setPos] = useState([]);
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [modal, setModal] = useState(null);
  const isAdmin = user.role === "admin";

  const load = async () => {
    const [a, b, c] = await Promise.all([
      api.get("/purchase-orders"),
      api.get("/products"),
      api.get("/suppliers"),
    ]);
    setPos(a.data); setProducts(b.data); setSuppliers(c.data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => setModal({ supplier_id: "", lines: [{ product_id: "", quantity: 1, price: 0 }] });

  const addLine = () => setModal(m => ({ ...m, lines: [...m.lines, { product_id: "", quantity: 1, price: 0 }] }));
  const updateLine = (i, k, v) => setModal(m => {
    const lines = [...m.lines];
    lines[i] = { ...lines[i], [k]: k === "quantity" ? parseInt(v) || 0 : k === "price" ? parseFloat(v) || 0 : v };
    if (k === "product_id") {
      const p = products.find(x => x.id === v);
      if (p) lines[i].price = p.cost || 0;
    }
    return { ...m, lines };
  });
  const rmLine = (i) => setModal(m => ({ ...m, lines: m.lines.filter((_, idx) => idx !== i) }));

  const save = async () => {
    if (!modal.supplier_id || modal.lines.length === 0) return toast.error("Select supplier and add lines");
    try {
      await api.post("/purchase-orders", modal);
      toast.success("PO created");
      setModal(null);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  const receive = async (id) => {
    try {
      await api.patch(`/purchase-orders/${id}/receive`);
      toast.success("PO received — stock updated");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  return (
    <div className="space-y-5" data-testid="po-panel">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
          <span className="text-[#00f0ff]">[</span> PURCHASE ORDERS <span className="text-[#00f0ff]">]</span>
        </h1>
        {isAdmin && (
          <button className="btn-neon flex items-center gap-2" onClick={openNew} data-testid="add-po-btn">
            <Plus className="w-3.5 h-3.5" /> NEW PO
          </button>
        )}
      </div>

      <div className="kpi-card overflow-x-auto" style={{ borderTopColor: "transparent" }}>
        <table className="tbl">
          <thead>
            <tr><th>PO #</th><th>SUPPLIER</th><th>LINES</th><th className="num">TOTAL</th><th>STATUS</th><th>DATE</th>{isAdmin && <th></th>}</tr>
          </thead>
          <tbody>
            {pos.map(po => (
              <tr key={po.id}>
                <td className="text-[#00f0ff]">{po.po_number}</td>
                <td>{po.supplier_name}</td>
                <td className="text-[#94a3b8]">{po.lines.length}</td>
                <td className="num">${po.total.toFixed(2)}</td>
                <td>
                  <span className={`badge ${po.status === "received" ? "badge-green" : po.status === "cancelled" ? "badge-red" : "badge-yellow"}`}>
                    {po.status}
                  </span>
                </td>
                <td className="text-[#475569] text-xs">{new Date(po.created_at).toLocaleDateString()}</td>
                {isAdmin && (
                  <td className="num">
                    {po.status !== "received" && (
                      <button onClick={() => receive(po.id)} className="btn-ghost p-1.5 hover:!text-[#10ffaa]" data-testid={`receive-${po.po_number}`}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {pos.length === 0 && <tr><td colSpan={7} className="text-center text-[#475569] py-10 font-mono">{">"} No purchase orders</td></tr>}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass neon-border-strong max-w-3xl w-full p-6 relative">
            <button onClick={() => setModal(null)} className="absolute top-3 right-3 text-[#94a3b8] hover:text-[#00f0ff]"><X className="w-5 h-5" /></button>
            <div className="font-display text-xl text-[#e2e8f0] mb-4">[ NEW PURCHASE ORDER ]</div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">Supplier</label>
              <select className="input-neon" value={modal.supplier_id} onChange={(e) => setModal(m => ({ ...m, supplier_id: e.target.value }))} data-testid="po-supplier">
                <option value="">-- Select --</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="mt-4">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-2">Lines</div>
              <div className="space-y-2">
                {modal.lines.map((ln, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <select className="input-neon col-span-6" value={ln.product_id} onChange={(e) => updateLine(i, "product_id", e.target.value)} data-testid={`po-line-prod-${i}`}>
                      <option value="">-- product --</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                    </select>
                    <input type="number" className="input-neon col-span-2" placeholder="qty" value={ln.quantity} onChange={(e) => updateLine(i, "quantity", e.target.value)} />
                    <input type="number" step="0.01" className="input-neon col-span-3" placeholder="unit cost" value={ln.price} onChange={(e) => updateLine(i, "price", e.target.value)} />
                    <button onClick={() => rmLine(i)} className="btn-ghost col-span-1 hover:!text-[#ff003c]"><X className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
              <button onClick={addLine} className="btn-ghost mt-2" data-testid="po-add-line">+ ADD LINE</button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setModal(null)}>CANCEL</button>
              <button className="btn-neon" onClick={save} data-testid="save-po">CREATE PO</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
