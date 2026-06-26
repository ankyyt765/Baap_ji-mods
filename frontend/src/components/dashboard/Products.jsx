import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Plus, Trash2, Edit3, X } from "lucide-react";
import { toast } from "sonner";

const empty = {
  sku: "", name: "", category: "bolt", material: "Steel", size: "",
  finish: "", unit: "pcs", price: 0, cost: 0, stock: 0, reorder_level: 10,
};

const CATEGORIES = ["bolt", "nut", "screw", "washer", "anchor", "rivet", "misc"];

export default function Products({ user }) {
  const [items, setItems] = useState([]);
  const [modal, setModal] = useState(null); // null | {mode:'create'|'edit', data}
  const [filter, setFilter] = useState("");
  const isAdmin = user.role === "admin";

  const load = async () => {
    try {
      const { data } = await api.get("/products");
      setItems(data);
    } catch (e) {
      toast.error("Failed to load products");
    }
  };
  useEffect(() => { load(); }, []);

  const filtered = items.filter(p =>
    !filter ||
    p.sku.toLowerCase().includes(filter.toLowerCase()) ||
    p.name.toLowerCase().includes(filter.toLowerCase()) ||
    p.category.toLowerCase().includes(filter.toLowerCase())
  );

  const save = async () => {
    try {
      if (modal.mode === "create") {
        await api.post("/products", modal.data);
        toast.success("Product created");
      } else {
        await api.patch(`/products/${modal.data.id}`, modal.data);
        toast.success("Product updated");
      }
      setModal(null);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Save failed");
    }
  };

  const del = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await api.delete(`/products/${id}`);
      toast.success("Deleted");
      load();
    } catch (e) {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="space-y-5" data-testid="products-panel">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
            <span className="text-[#00f0ff]">[</span> FASTENER CATALOG <span className="text-[#00f0ff]">]</span>
          </h1>
          <p className="text-xs font-mono text-[#475569] mt-1">{items.length} SKUs in inventory</p>
        </div>
        <div className="flex gap-2 items-center">
          <input
            placeholder="> filter sku / name / category"
            className="input-neon w-72"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            data-testid="products-search"
          />
          {isAdmin && (
            <button className="btn-neon flex items-center gap-2" onClick={() => setModal({ mode: "create", data: { ...empty } })} data-testid="add-product-btn">
              <Plus className="w-3.5 h-3.5" /> NEW SKU
            </button>
          )}
        </div>
      </div>

      <div className="kpi-card overflow-x-auto" style={{ borderTopColor: "transparent" }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>SKU</th>
              <th>NAME</th>
              <th>CATEGORY</th>
              <th>MATERIAL</th>
              <th>SIZE</th>
              <th className="num">PRICE</th>
              <th className="num">STOCK</th>
              <th className="num">REORDER</th>
              {isAdmin && <th></th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} data-testid={`product-row-${p.sku}`}>
                <td className="text-[#00f0ff]">{p.sku}</td>
                <td>{p.name}</td>
                <td><span className="badge badge-blue">{p.category}</span></td>
                <td className="text-[#94a3b8]">{p.material}</td>
                <td className="text-[#94a3b8]">{p.size}</td>
                <td className="num">${p.price?.toFixed(2)}</td>
                <td className={`num ${p.stock <= p.reorder_level ? "text-[#ff003c]" : "text-[#10ffaa]"}`}>{p.stock}</td>
                <td className="num text-[#94a3b8]">{p.reorder_level}</td>
                {isAdmin && (
                  <td className="num">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setModal({ mode: "edit", data: { ...p } })} className="btn-ghost p-1.5" data-testid={`edit-${p.sku}`}>
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => del(p.id)} className="btn-ghost p-1.5 hover:!text-[#ff003c]" data-testid={`del-${p.sku}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={isAdmin ? 9 : 8} className="text-center text-[#475569] py-12 font-mono">
                {">"} No products. {isAdmin ? "Click NEW SKU or use NEXUS AI to add fasteners." : "Ask admin to seed data."}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass neon-border-strong max-w-2xl w-full p-6 relative" data-testid="product-modal">
            <button onClick={() => setModal(null)} className="absolute top-3 right-3 text-[#94a3b8] hover:text-[#00f0ff]">
              <X className="w-5 h-5" />
            </button>
            <div className="font-display text-xl text-[#e2e8f0] mb-5">
              {modal.mode === "create" ? "[ NEW FASTENER ]" : "[ EDIT FASTENER ]"}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                ["sku", "SKU"], ["name", "Name"],
              ].map(([k, l]) => (
                <Field key={k} label={l} value={modal.data[k]} onChange={(v) => setModal(m => ({ ...m, data: { ...m.data, [k]: v } }))} testid={`field-${k}`} />
              ))}
              <div>
                <Label label="Category" />
                <select className="input-neon" value={modal.data.category} onChange={(e) => setModal(m => ({ ...m, data: { ...m.data, category: e.target.value } }))} data-testid="field-category">
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {[["material", "Material"], ["size", "Size"], ["finish", "Finish"], ["unit", "Unit"]].map(([k, l]) => (
                <Field key={k} label={l} value={modal.data[k]} onChange={(v) => setModal(m => ({ ...m, data: { ...m.data, [k]: v } }))} testid={`field-${k}`} />
              ))}
              {[["price", "Price (USD)"], ["cost", "Cost (USD)"], ["stock", "Stock"], ["reorder_level", "Reorder Level"]].map(([k, l]) => (
                <Field key={k} label={l} type="number" value={modal.data[k]} onChange={(v) => setModal(m => ({ ...m, data: { ...m.data, [k]: k === 'price' || k === 'cost' ? parseFloat(v) || 0 : parseInt(v) || 0 } }))} testid={`field-${k}`} />
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setModal(null)} data-testid="cancel-product">CANCEL</button>
              <button className="btn-neon" onClick={save} data-testid="save-product">
                {modal.mode === "create" ? "CREATE" : "SAVE"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const Label = ({ label }) => (
  <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">{label}</label>
);
const Field = ({ label, value, onChange, type = "text", testid }) => (
  <div>
    <Label label={label} />
    <input className="input-neon" type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} data-testid={testid} />
  </div>
);
