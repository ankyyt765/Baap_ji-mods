import React from "react";
import { loginWithGoogle } from "@/lib/api";
import { Cpu, Zap, Shield, Boxes, ScanLine, Bot } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#050505] grid-bg relative overflow-hidden">
      {/* Animated scan bar */}
      <div className="scan-bar" />

      {/* Background warehouse image */}
      <div
        className="absolute inset-0 opacity-15 mix-blend-screen"
        style={{
          backgroundImage:
            "url('https://images.pexels.com/photos/14944690/pexels-photo-14944690.jpeg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#050505] via-[#050505]/70 to-[#050505]" />

      {/* NAV */}
      <nav className="relative z-10 flex items-center justify-between px-6 lg:px-14 py-6">
        <div className="flex items-center gap-3" data-testid="brand-logo">
          <div className="w-9 h-9 border border-[#00f0ff] flex items-center justify-center neon-border-strong">
            <Zap className="w-5 h-5 text-[#00f0ff]" style={{ filter: "drop-shadow(0 0 6px #00f0ff)" }} />
          </div>
          <div className="font-display text-[#e2e8f0] text-lg tracking-tight">
            GLOBAL_FASTENERS<span className="text-[#00f0ff]">.</span>SYS
          </div>
        </div>
        <button
          className="btn-neon"
          onClick={loginWithGoogle}
          data-testid="nav-login-btn"
        >
          Initiate Access
        </button>
      </nav>

      {/* HERO */}
      <section className="relative z-10 px-6 lg:px-14 pt-12 lg:pt-20 pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 border border-[#00f0ff]/40 px-3 py-1 mb-6">
              <span className="w-2 h-2 bg-[#00f0ff] pulse-neon rounded-full" />
              <span className="text-[10px] uppercase tracking-[0.3em] text-[#00f0ff] font-mono">
                AI-CONTROLLED // v2.6
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl text-[#e2e8f0] leading-[1.05] tracking-tight">
              INDUSTRIAL
              <br />
              <span className="neon-text flicker">FASTENER</span>
              <br />
              CONTROL GRID
            </h1>

            <p className="mt-6 max-w-xl text-[#94a3b8] font-mono text-sm leading-relaxed">
              {">"} Real-time inventory orchestration for bolts, nuts, screws, anchors & rivets.
              <br />
              {">"} Commanded by <span className="text-[#00f0ff]">NEXUS</span>, an AI co-pilot that
              executes admin operations from natural language.
              <br />
              {">"} Built for warehouses that never sleep.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
              <button
                className="btn-neon"
                onClick={loginWithGoogle}
                data-testid="hero-cta-login"
              >
                {">"} Authenticate with Google
              </button>
              <a
                className="btn-ghost"
                href="#features"
                data-testid="hero-explore-link"
              >
                Explore Modules →
              </a>
            </div>

            <div className="mt-12 flex flex-wrap gap-8 text-xs font-mono text-[#475569]">
              <div>
                <span className="text-[#00f0ff]">99.97%</span> uptime
              </div>
              <div>
                <span className="text-[#00f0ff]">∞</span> SKUs
              </div>
              <div>
                <span className="text-[#00f0ff]">&lt; 80ms</span> AI response
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative glass p-6 neon-border-strong">
              <div className="absolute -top-3 left-4 bg-[#050505] px-2 text-[10px] font-mono text-[#00f0ff] tracking-widest">
                NEXUS // LIVE TERMINAL
              </div>
              <div className="space-y-3 font-mono text-xs">
                <div className="text-[#475569]">$ nexus.status()</div>
                <div className="text-[#00f0ff]">[OK] 8 modules online</div>
                <div className="text-[#475569]">$ nexus.scan_low_stock()</div>
                <div className="text-[#fce205]">
                  [WARN] 2 SKUs below reorder threshold
                </div>
                <div className="text-[#475569]">{'$ nexus.add_stock("HX-M8-30", 500)'}</div>
                <div className="text-[#00f0ff]">[OK] +500 units → 2900 total</div>
                <div className="text-[#475569]">{'$ nexus.report("today")'}</div>
                <div className="text-[#e2e8f0]">
                  Sales: $1,248 │ Orders: 14 │ Margin: 47%
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <span className="w-2 h-2 bg-[#00f0ff] animate-pulse" />
                  <span className="text-[#94a3b8]">Awaiting command...</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="relative z-10 px-6 lg:px-14 pb-24">
        <h2 className="font-display text-2xl sm:text-3xl text-[#e2e8f0] mb-10">
          [ <span className="neon-text">SUBSYSTEMS</span> ]
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: Boxes, title: "FASTENER CATALOG", text: "CRUD on every SKU — bolts, nuts, screws, washers, anchors, rivets." },
            { icon: ScanLine, title: "STOCK FLOW", text: "Track in/out movements with full audit trail." },
            { icon: Cpu, title: "PURCHASE / SALES", text: "Manage suppliers, customers, POs and SOs end-to-end." },
            { icon: Bot, title: "NEXUS AI CO-PILOT", text: "Gemini-3 controls the entire site via natural language." },
            { icon: Shield, title: "ROLE GUARD", text: "Admin vs. operator separation. First user = admin." },
            { icon: Zap, title: "LIVE REPORTS", text: "Inventory value, low-stock alerts, sales trends, category mix." },
          ].map((f, i) => (
            <div
              key={i}
              className="kpi-card group"
              data-testid={`feature-card-${i}`}
            >
              <f.icon
                className="w-6 h-6 text-[#00f0ff] mb-3"
                style={{ filter: "drop-shadow(0 0 8px rgba(0,240,255,0.6))" }}
              />
              <div className="font-display text-base text-[#e2e8f0] mb-1">
                {f.title}
              </div>
              <div className="text-xs text-[#94a3b8] font-mono leading-relaxed">
                {f.text}
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t border-[#00f0ff]/15 px-6 lg:px-14 py-6 flex items-center justify-between text-[10px] font-mono text-[#475569] tracking-widest">
        <div>© 2026 GLOBAL FASTENERS // CONTROL_GRID v2.6</div>
        <div>[ SECURE_CHANNEL_ESTABLISHED ]</div>
      </footer>
    </div>
  );
}
