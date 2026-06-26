import React, { useEffect, useState, useRef } from "react";
import api from "@/lib/api";
import { Bot, Send, X, User as UserIcon, Sparkles } from "lucide-react";

const QUICK_PROMPTS_ADMIN = [
  "Show me low-stock items",
  "Add 500 units to HX-M8-30",
  "Create a new product: SKU TST-001, Hex Bolt, category bolt, stock 100, price 0.50",
  "Generate a sales summary",
];

const QUICK_PROMPTS_USER = [
  "What products are available?",
  "Show me bolts under $1",
  "What's the status of my orders?",
];

export default function AIChat({ open, onClose, user }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: `[ NEXUS ONLINE ] Hello ${user?.name?.split(" ")[0] || "Operator"}. I'm your AI co-pilot for Global Fasteners. ${
        user?.role === "admin"
          ? "Tell me what to do — add products, adjust stock, generate reports."
          : "Ask me about stock, products, or your orders."
      }`,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content }]);
    setLoading(true);
    try {
      const { data } = await api.post("/ai/chat", { message: content, session_id: sessionId });
      if (!sessionId) setSessionId(data.session_id);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: data.message, actions: data.actions || [] },
      ]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: `[ ERROR ] ${e?.response?.data?.detail || e.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const prompts = user?.role === "admin" ? QUICK_PROMPTS_ADMIN : QUICK_PROMPTS_USER;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />
      {/* Drawer */}
      <aside
        data-testid="ai-chat-panel"
        className={`fixed top-0 right-0 h-full w-full sm:w-[480px] z-50 bg-[#0a0a0c]/95 backdrop-blur-2xl border-l border-[#00f0ff]/50 flex flex-col transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
        style={{ boxShadow: "-12px 0 40px rgba(0,240,255,0.15)" }}
      >
        <div className="scan-bar" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#00f0ff]/30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 border border-[#00f0ff] flex items-center justify-center pulse-neon">
              <Bot className="w-4 h-4 text-[#00f0ff]" />
            </div>
            <div>
              <div className="font-display text-sm text-[#e2e8f0] tracking-tight">
                NEXUS <span className="text-[#00f0ff]">//</span> AI CO-PILOT
              </div>
              <div className="text-[10px] font-mono text-[#475569] tracking-widest flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" /> GEMINI-3-FLASH
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-[#94a3b8] hover:text-[#00f0ff]" data-testid="close-ai-chat-btn">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3" data-testid="ai-chat-messages">
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={
                  m.role === "user"
                    ? "max-w-[85%] bg-[#007aff]/15 border border-[#007aff]/50 text-[#e2e8f0] p-3 font-mono text-xs"
                    : "max-w-[90%] bg-[#00f0ff]/8 border border-[#00f0ff]/30 text-[#e2e8f0] p-3 font-mono text-xs"
                }
                style={
                  m.role === "assistant"
                    ? { boxShadow: "0 0 12px rgba(0,240,255,0.08)" }
                    : {}
                }
              >
                <div className="flex items-center gap-2 mb-1.5 opacity-70">
                  {m.role === "user" ? (
                    <UserIcon className="w-3 h-3" />
                  ) : (
                    <Bot className="w-3 h-3 text-[#00f0ff]" />
                  )}
                  <span className="text-[9px] uppercase tracking-widest">
                    {m.role === "user" ? user?.name?.split(" ")[0] || "You" : "NEXUS"}
                  </span>
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-[#00f0ff]/20 space-y-1">
                    {m.actions.map((a, j) => (
                      <div
                        key={j}
                        className={`text-[10px] font-mono ${
                          a.ok ? "text-[#10ffaa]" : "text-[#ff003c]"
                        }`}
                      >
                        [{a.ok ? "OK" : "FAIL"}] {a.type}
                        {a.error ? `: ${a.error}` : ""}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-[#00f0ff]/8 border border-[#00f0ff]/30 p-3 font-mono text-xs text-[#00f0ff]">
                [ PROCESSING<span className="animate-pulse">...</span> ]
              </div>
            </div>
          )}
        </div>

        {/* Quick prompts */}
        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {prompts.map((p, i) => (
            <button
              key={i}
              className="text-[10px] font-mono uppercase tracking-wider border border-[#00f0ff]/30 text-[#94a3b8] hover:text-[#00f0ff] hover:border-[#00f0ff] px-2 py-1 transition-all"
              onClick={() => send(p)}
              disabled={loading}
              data-testid={`quick-prompt-${i}`}
            >
              {p.length > 38 ? p.slice(0, 36) + "..." : p}
            </button>
          ))}
        </div>

        <div className="border-t border-[#00f0ff]/30 p-3 flex gap-2">
          <input
            className="input-neon flex-1"
            placeholder="> Issue command..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            disabled={loading}
            data-testid="ai-chat-input"
          />
          <button
            className="btn-neon flex items-center gap-2"
            onClick={() => send()}
            disabled={loading || !input.trim()}
            data-testid="ai-chat-send-btn"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </>
  );
}
