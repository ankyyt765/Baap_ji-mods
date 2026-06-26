import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { ArrowDownCircle, ArrowUpCircle, Settings2 } from "lucide-react";
import { toast } from "sonner";

export default function Stock({ user }) {
  const [products, setProducts] = useState([]);
  const [txns, setTxns] = useState([]);
  const [form, setForm] = useState({ product_id: "", type: "in", quantity: 0, note: "" });

  const load = async () => {
    const [p, t] = await Promise.all([api.get("/products"), api.get("/stock-txns")]);
    setProducts(p.data);
    setTxns(t.data);
  };
  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!form.product_id || !form.quantity) {
      toast.error("Select product and quantity");
      return;
    }
    try {
      await api.post("/stock-txns", { ...form, quantity: parseInt(form.quantity) });
      toast.success("Stock movement recorded");
      setForm({ product_id: "", type: "in", quantity: 0, note: "" });
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  const productMap = Object.fromEntries(products.map(p => [p.id, p]));

  return (
    <div className="space-y-5" data-testid="stock-panel">
      <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
        <span className="text-[#00f0ff]">[</span> STOCK FLOW <span className="text-[#00f0ff]">]</span>
      </h1>

      <div className="kpi-card" style={{ borderTopColor: "transparent" }}>
        <div className="font-display text-sm text-[#e2e8f0] mb-3">RECORD MOVEMENT</div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">Product</label>
            <select className="input-neon" value={form.product_id} onChange={(e) => setForm(f => ({ ...f, product_id: e.target.value }))} data-testid="stock-product">
              <option value="">-- Select --</option>
              {products.map(p => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">Type</label>
            <select className="input-neon" value={form.type} onChange={(e) => setForm(f => ({ ...f, type: e.target.value }))} data-testid="stock-type">
              <option value="in">IN</option>
              <option value="out">OUT</option>
              <option value="adjust">ADJUST</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">Quantity</label>
            <input type="number" className="input-neon" value={form.quantity} onChange={(e) => setForm(f => ({ ...f, quantity: e.target.value }))} data-testid="stock-qty" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">Note</label>
            <input className="input-neon" value={form.note} onChange={(e) => setForm(f => ({ ...f, note: e.target.value }))} data-testid="stock-note" />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button className="btn-neon" onClick={submit} data-testid="stock-submit">EXECUTE</button>
        </div>
      </div>

      <div className="kpi-card overflow-x-auto" style={{ borderTopColor: "transparent" }}>
        <div className="font-display text-sm text-[#e2e8f0] mb-3">RECENT MOVEMENTS</div>
        <table className="tbl">
          <thead>
            <tr><th>TIME</th><th>TYPE</th><th>SKU</th><th>NAME</th><th className="num">QTY</th><th>NOTE</th></tr>
          </thead>
          <tbody>
            {txns.map(t => {
              const p = productMap[t.product_id];
              const Icon = t.type === "in" ? ArrowDownCircle : t.type === "out" ? ArrowUpCircle : Settings2;
              const color = t.type === "in" ? "text-[#10ffaa]" : t.type === "out" ? "text-[#ff003c]" : "text-[#fce205]";
              return (
                <tr key={t.id}>
                  <td className="text-[#475569] text-xs">{new Date(t.created_at).toLocaleString()}</td>
                  <td className={color}><span className="inline-flex items-center gap-1"><Icon className="w-3.5 h-3.5" />{t.type.toUpperCase()}</span></td>
                  <td className="text-[#00f0ff]">{p?.sku || t.product_id}</td>
                  <td>{p?.name || "-"}</td>
                  <td className={`num ${color}`}>{t.quantity}</td>
                  <td className="text-[#94a3b8]">{t.note}</td>
                </tr>
              );
            })}
            {txns.length === 0 && (
              <tr><td colSpan={6} className="text-center text-[#475569] py-10 font-mono">{">"} No movements yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
