import React, { useEffect, useState } from "react";
import { Routes, Route, NavLink, useNavigate } from "react-router-dom";
import api, { logout, fetchMe } from "@/lib/api";
import { toast } from "sonner";
import {
  LayoutDashboard, Boxes, ArrowDownUp, Truck, Users, ShoppingCart,
  ClipboardList, BarChart3, Bot, LogOut, ShieldCheck, Zap, UserCog,
} from "lucide-react";
import Overview from "@/components/dashboard/Overview";
import Products from "@/components/dashboard/Products";
import Stock from "@/components/dashboard/Stock";
import Suppliers from "@/components/dashboard/Suppliers";
import PurchaseOrders from "@/components/dashboard/PurchaseOrders";
import Customers from "@/components/dashboard/Customers";
import SalesOrders from "@/components/dashboard/SalesOrders";
import Reports from "@/components/dashboard/Reports";
import UsersPanel from "@/components/dashboard/UsersPanel";
import AIChat from "@/components/AIChat";

export default function Dashboard({ user: initial }) {
  const [user, setUser] = useState(initial || null);
  const [chatOpen, setChatOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (user) return;
    (async () => {
      try {
        const me = await fetchMe();
        setUser(me);
      } catch {
        navigate("/", { replace: true });
      }
    })();
  }, []); // eslint-disable-line

  const handleLogout = async () => {
    try { await logout(); } catch { /* ignore */ }
    toast.success("Session terminated");
    navigate("/", { replace: true });
  };

  const seedDemo = async () => {
    try {
      const { data } = await api.post("/seed/demo");
      toast.success(data.message || "Demo data seeded");
      window.location.reload();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Seed failed");
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505]">
        <div className="font-mono text-[#00f0ff] neon-text">[ LOADING... ]</div>
      </div>
    );
  }

  const isAdmin = user.role === "admin";

  const navItems = [
    { to: "/dashboard", end: true, icon: LayoutDashboard, label: "OVERVIEW", testid: "nav-overview" },
    { to: "/dashboard/products", icon: Boxes, label: "FASTENERS", testid: "nav-products" },
    { to: "/dashboard/stock", icon: ArrowDownUp, label: "STOCK FLOW", testid: "nav-stock", admin: true },
    { to: "/dashboard/suppliers", icon: Truck, label: "SUPPLIERS", testid: "nav-suppliers" },
    { to: "/dashboard/purchase-orders", icon: ClipboardList, label: "PURCHASE ORD.", testid: "nav-pos" },
    { to: "/dashboard/customers", icon: Users, label: "CUSTOMERS", testid: "nav-customers" },
    { to: "/dashboard/sales-orders", icon: ShoppingCart, label: "SALES ORD.", testid: "nav-sos" },
    { to: "/dashboard/reports", icon: BarChart3, label: "REPORTS", testid: "nav-reports" },
    { to: "/dashboard/users", icon: UserCog, label: "USERS", testid: "nav-users", admin: true },
  ];

  return (
    <div className="min-h-screen bg-[#050505] grid-bg flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-[#00f0ff]/15 bg-[#0a0a0c]/80 backdrop-blur-xl flex flex-col" data-testid="sidebar">
        <div className="px-5 py-5 border-b border-[#00f0ff]/15 flex items-center gap-3">
          <div className="w-9 h-9 border border-[#00f0ff] flex items-center justify-center neon-border-strong">
            <Zap className="w-5 h-5 text-[#00f0ff]" style={{ filter: "drop-shadow(0 0 6px #00f0ff)" }} />
          </div>
          <div>
            <div className="font-display text-sm text-[#e2e8f0] tracking-tight">GFS.SYS</div>
            <div className="text-[10px] font-mono text-[#475569] tracking-widest">CONTROL GRID</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.filter(n => !n.admin || isAdmin).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-testid={n.testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 text-xs font-mono uppercase tracking-widest transition-all ${
                  isActive
                    ? "text-[#00f0ff] bg-[#00f0ff]/10 border-l-2 border-[#00f0ff]"
                    : "text-[#94a3b8] hover:text-[#00f0ff] hover:bg-[#00f0ff]/5 border-l-2 border-transparent"
                }`
              }
            >
              <n.icon className="w-4 h-4" />
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-[#00f0ff]/15 space-y-2">
          {isAdmin && (
            <button onClick={seedDemo} className="w-full btn-ghost text-left" data-testid="seed-demo-btn">
              + Seed Demo Data
            </button>
          )}
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 border border-[#00f0ff]/40 overflow-hidden">
              {user.picture ? (
                <img src={user.picture} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-[#00f0ff]/10" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-[#e2e8f0] font-mono truncate" data-testid="user-name">
                {user.name}
              </div>
              <div className="text-[10px] uppercase font-mono tracking-widest text-[#00f0ff]" data-testid="user-role">
                <ShieldCheck className="w-3 h-3 inline mr-1" />
                {user.role}
              </div>
            </div>
          </div>
          <button onClick={handleLogout} className="w-full btn-neon-red flex items-center justify-center gap-2" data-testid="logout-btn">
            <LogOut className="w-3.5 h-3.5" /> LOG OUT
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-x-hidden relative">
        <header className="sticky top-0 z-30 border-b border-[#00f0ff]/15 bg-[#050505]/85 backdrop-blur-xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 bg-[#00f0ff] pulse-neon" />
            <div className="font-mono text-[10px] text-[#94a3b8] tracking-widest" data-testid="header-status">
              [ SYSTEM // OPERATIONAL ]
            </div>
          </div>
          <button onClick={() => setChatOpen(true)} className="btn-neon flex items-center gap-2" data-testid="open-ai-chat-btn">
            <Bot className="w-4 h-4" /> NEXUS AI
          </button>
        </header>

        <div className="p-6 lg:p-8" data-testid="dashboard-content">
          <Routes>
            <Route index element={<Overview user={user} />} />
            <Route path="products" element={<Products user={user} />} />
            <Route path="stock" element={<Stock user={user} />} />
            <Route path="suppliers" element={<Suppliers user={user} />} />
            <Route path="purchase-orders" element={<PurchaseOrders user={user} />} />
            <Route path="customers" element={<Customers user={user} />} />
            <Route path="sales-orders" element={<SalesOrders user={user} />} />
            <Route path="reports" element={<Reports user={user} />} />
            <Route path="users" element={<UsersPanel user={user} />} />
          </Routes>
        </div>
      </main>

      <AIChat open={chatOpen} onClose={() => setChatOpen(false)} user={user} />
    </div>
  );
}
