import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { Boxes, AlertTriangle, DollarSign, ShoppingCart, ClipboardList, Layers } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from "recharts";

const Kpi = ({ icon: Icon, label, value, alert, testid }) => (
  <div className={`kpi-card ${alert ? "alert" : ""}`} data-testid={testid}>
    <div className="flex items-center justify-between">
      <div className="text-[10px] font-mono uppercase tracking-widest text-[#94a3b8]">{label}</div>
      <Icon className={`w-4 h-4 ${alert ? "text-[#ff003c]" : "text-[#00f0ff]"}`} style={{
        filter: `drop-shadow(0 0 6px ${alert ? "#ff003c" : "#00f0ff"})`
      }} />
    </div>
    <div className={`mt-3 font-display text-2xl lg:text-3xl ${alert ? "neon-text-red" : "neon-text"}`}>{value}</div>
  </div>
);

export default function Overview({ user }) {
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [o, t] = await Promise.all([
          api.get("/reports/overview"),
          api.get("/reports/sales-trend"),
        ]);
        setData(o.data);
        setTrend(t.data);
      } catch { /* ignore */ }
    })();
  }, []);

  if (!data) return <div className="text-[#94a3b8] font-mono text-sm">[ Loading overview... ]</div>;

  return (
    <div className="space-y-6" data-testid="overview-panel">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
            <span className="text-[#00f0ff]">[</span> OPERATIONS OVERVIEW <span className="text-[#00f0ff]">]</span>
          </h1>
          <p className="text-xs font-mono text-[#475569] mt-1">Welcome back, {user.name}. Live inventory snapshot.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Kpi icon={Boxes} label="Total SKUs" value={data.total_skus} testid="kpi-skus" />
        <Kpi icon={Layers} label="Total Units" value={data.total_units.toLocaleString()} testid="kpi-units" />
        <Kpi icon={DollarSign} label="Inv. Value" value={`$${data.inventory_value.toLocaleString()}`} testid="kpi-value" />
        <Kpi icon={AlertTriangle} label="Low Stock" value={data.low_stock_count} alert={data.low_stock_count > 0} testid="kpi-low" />
        <Kpi icon={ShoppingCart} label="Pending SO" value={data.pending_sales_orders} testid="kpi-pending-so" />
        <Kpi icon={ClipboardList} label="Pending PO" value={data.pending_purchase_orders} testid="kpi-pending-po" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 kpi-card" style={{ borderTopColor: "transparent" }}>
          <div className="flex items-center justify-between mb-4">
            <div className="font-display text-sm tracking-tight text-[#e2e8f0]">SALES TREND // 14d</div>
            <div className="badge badge-cyan">USD</div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend}>
                <CartesianGrid stroke="#00f0ff10" />
                <XAxis dataKey="date" stroke="#475569" tick={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "#0a0a0c", border: "1px solid #00f0ff", fontFamily: "JetBrains Mono", fontSize: 12 }} />
                <Line type="monotone" dataKey="total" stroke="#00f0ff" strokeWidth={2} dot={{ fill: "#00f0ff", r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: "transparent" }}>
          <div className="font-display text-sm tracking-tight text-[#e2e8f0] mb-4">CATEGORY MIX</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.category_breakdown}>
                <CartesianGrid stroke="#00f0ff10" />
                <XAxis dataKey="category" stroke="#475569" tick={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "#0a0a0c", border: "1px solid #00f0ff", fontFamily: "JetBrains Mono", fontSize: 12 }} />
                <Bar dataKey="stock" fill="#00f0ff" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {data.low_stock_items?.length > 0 && (
        <div className="kpi-card alert" data-testid="low-stock-panel">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-[#ff003c]" />
            <div className="font-display text-sm text-[#ff003c]">LOW STOCK ALERTS</div>
          </div>
          <table className="tbl">
            <thead>
              <tr>
                <th>SKU</th>
                <th>NAME</th>
                <th>CATEGORY</th>
                <th className="num">STOCK</th>
                <th className="num">REORDER LVL</th>
              </tr>
            </thead>
            <tbody>
              {data.low_stock_items.map((p) => (
                <tr key={p.id}>
                  <td className="text-[#00f0ff]">{p.sku}</td>
                  <td>{p.name}</td>
                  <td className="text-[#94a3b8]">{p.category}</td>
                  <td className="num text-[#ff003c]">{p.stock}</td>
                  <td className="num">{p.reorder_level}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
