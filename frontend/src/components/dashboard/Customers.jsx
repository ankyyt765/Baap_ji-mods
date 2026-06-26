import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

export default function Customers({ user }) {
  const [items, setItems] = useState([]);
  const [modal, setModal] = useState(null);
  const isAdmin = user.role === "admin";

  const load = async () => {
    const { data } = await api.get("/customers");
    setItems(data);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    try {
      await api.post("/customers", modal);
      toast.success("Customer added");
      setModal(null);
      load();
    } catch { toast.error("Failed"); }
  };

  const del = async (id) => {
    if (!window.confirm("Delete?")) return;
    await api.delete(`/customers/${id}`);
    load();
  };

  return (
    <div className="space-y-5" data-testid="customers-panel">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
          <span className="text-[#00f0ff]">[</span> CUSTOMERS <span className="text-[#00f0ff]">]</span>
        </h1>
        <button className="btn-neon flex items-center gap-2" onClick={() => setModal({ name: "", company: "", email: "", phone: "", address: "" })} data-testid="add-customer-btn">
          <Plus className="w-3.5 h-3.5" /> NEW CUSTOMER
        </button>
      </div>

      <div className="kpi-card overflow-x-auto" style={{ borderTopColor: "transparent" }}>
        <table className="tbl">
          <thead>
            <tr><th>NAME</th><th>COMPANY</th><th>EMAIL</th><th>PHONE</th>{isAdmin && <th></th>}</tr>
          </thead>
          <tbody>
            {items.map(c => (
              <tr key={c.id}>
                <td className="text-[#00f0ff]">{c.name}</td>
                <td>{c.company}</td>
                <td className="text-[#94a3b8]">{c.email}</td>
                <td className="text-[#94a3b8]">{c.phone}</td>
                {isAdmin && <td className="num">
                  <button onClick={() => del(c.id)} className="btn-ghost p-1.5 hover:!text-[#ff003c]"><Trash2 className="w-3.5 h-3.5" /></button>
                </td>}
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={5} className="text-center text-[#475569] py-10 font-mono">{">"} No customers</td></tr>}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass neon-border-strong max-w-lg w-full p-6 relative">
            <button onClick={() => setModal(null)} className="absolute top-3 right-3 text-[#94a3b8] hover:text-[#00f0ff]"><X className="w-5 h-5" /></button>
            <div className="font-display text-xl text-[#e2e8f0] mb-4">[ NEW CUSTOMER ]</div>
            <div className="space-y-3">
              {[["name", "Name"], ["company", "Company"], ["email", "Email"], ["phone", "Phone"], ["address", "Address"]].map(([k, l]) => (
                <div key={k}>
                  <label className="block text-[10px] font-mono uppercase tracking-widest text-[#94a3b8] mb-1">{l}</label>
                  <input className="input-neon" value={modal[k]} onChange={(e) => setModal(m => ({ ...m, [k]: e.target.value }))} data-testid={`customer-${k}`} />
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setModal(null)}>CANCEL</button>
              <button className="btn-neon" onClick={save} data-testid="save-customer">SAVE</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
