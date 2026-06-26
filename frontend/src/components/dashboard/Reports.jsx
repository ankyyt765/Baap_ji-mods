import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

const COLORS = ["#00f0ff", "#007aff", "#fce205", "#10ffaa", "#ff003c", "#a855f7", "#94a3b8"];

export default function Reports({ user }) {
  const [overview, setOverview] = useState(null);
  const [trend, setTrend] = useState([]);

  useEffect(() => {
    (async () => {
      const [o, t] = await Promise.all([api.get("/reports/overview"), api.get("/reports/sales-trend")]);
      setOverview(o.data); setTrend(t.data);
    })();
  }, []);

  if (!overview) return <div className="text-[#94a3b8] font-mono text-sm">[ Loading reports... ]</div>;

  return (
    <div className="space-y-6" data-testid="reports-panel">
      <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
        <span className="text-[#00f0ff]">[</span> REPORTS &amp; ANALYTICS <span className="text-[#00f0ff]">]</span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="kpi-card" style={{ borderTopColor: "transparent" }}>
          <div className="font-display text-sm text-[#e2e8f0] mb-3">CATEGORY DISTRIBUTION</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={overview.category_breakdown} dataKey="stock" nameKey="category" outerRadius={100} innerRadius={50} stroke="#050505">
                  {overview.category_breakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: 11, color: "#94a3b8" }} />
                <Tooltip contentStyle={{ background: "#0a0a0c", border: "1px solid #00f0ff", fontFamily: "JetBrains Mono" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: "transparent" }}>
          <div className="font-display text-sm text-[#e2e8f0] mb-3">SALES BY DAY</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <CartesianGrid stroke="#00f0ff10" />
                <XAxis dataKey="date" stroke="#475569" tick={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fontFamily: "JetBrains Mono", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "#0a0a0c", border: "1px solid #00f0ff", fontFamily: "JetBrains Mono", fontSize: 12 }} />
                <Bar dataKey="total" fill="#00f0ff" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="kpi-card overflow-x-auto" style={{ borderTopColor: "transparent" }}>
        <div className="font-display text-sm text-[#e2e8f0] mb-3">LOW STOCK WATCHLIST</div>
        <table className="tbl">
          <thead><tr><th>SKU</th><th>NAME</th><th>CATEGORY</th><th className="num">STOCK</th><th className="num">REORDER LVL</th></tr></thead>
          <tbody>
            {overview.low_stock_items.map(p => (
              <tr key={p.id}>
                <td className="text-[#00f0ff]">{p.sku}</td>
                <td>{p.name}</td>
                <td className="text-[#94a3b8]">{p.category}</td>
                <td className="num text-[#ff003c]">{p.stock}</td>
                <td className="num">{p.reorder_level}</td>
              </tr>
            ))}
            {overview.low_stock_items.length === 0 && <tr><td colSpan={5} className="text-center text-[#10ffaa] py-8 font-mono">[ ALL STOCK LEVELS HEALTHY ]</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
