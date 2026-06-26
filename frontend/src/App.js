import React from "react";
import { BrowserRouter, Routes, Route, useLocation, Navigate, useNavigate } from "react-router-dom";
import Landing from "@/pages/Landing";
import AuthCallback from "@/pages/AuthCallback";
import Dashboard from "@/pages/Dashboard";
import { useEffect, useState } from "react";
import { fetchMe } from "@/lib/api";
import { Toaster } from "sonner";

function AppRouter() {
  const location = useLocation();
  // CRITICAL: detect session_id during render (synchronous) — before any other auth check
  if (location.hash && location.hash.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/dashboard/*" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function ProtectedRoute({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState(location.state?.user ? "ok" : "checking");
  const [user, setUser] = useState(location.state?.user || null);

  useEffect(() => {
    // skip /me if returning from oauth callback
    if (window.location.hash?.includes("session_id=")) return;
    if (location.state?.user) return;
    (async () => {
      try {
        const me = await fetchMe();
        setUser(me);
        setState("ok");
      } catch {
        setState("no");
        navigate("/", { replace: true });
      }
    })();
  }, []); // eslint-disable-line

  if (state === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505]">
        <div className="font-mono text-[#00f0ff] tracking-widest neon-text text-sm" data-testid="auth-checking">
          [ AUTHENTICATING... ]
        </div>
      </div>
    );
  }
  if (state !== "ok") return null;
  return React.cloneElement(children, { user });
}

export default function App() {
  return (
    <div className="App scanlines grain">
      <BrowserRouter>
        <AppRouter />
        <Toaster
          position="top-right"
          theme="dark"
          toastOptions={{
            style: {
              background: "#0a0a0c",
              color: "#e2e8f0",
              border: "1px solid rgba(0,240,255,0.4)",
              borderRadius: 0,
              fontFamily: "JetBrains Mono, monospace",
            },
          }}
        />
      </BrowserRouter>
    </div>
  );
}
