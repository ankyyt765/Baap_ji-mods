import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { ShieldCheck, User as UserIcon } from "lucide-react";

export default function UsersPanel({ user }) {
  const [users, setUsers] = useState([]);

  const load = async () => {
    try {
      const { data } = await api.get("/users");
      setUsers(data);
    } catch { toast.error("Failed"); }
  };
  useEffect(() => { load(); }, []);

  const setRole = async (uid, role) => {
    try {
      await api.patch(`/users/${uid}/role`, { role });
      toast.success("Role updated");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  return (
    <div className="space-y-5" data-testid="users-panel">
      <h1 className="font-display text-3xl text-[#e2e8f0] tracking-tight">
        <span className="text-[#00f0ff]">[</span> ACCESS CONTROL <span className="text-[#00f0ff]">]</span>
      </h1>
      <div className="kpi-card overflow-x-auto" style={{ borderTopColor: "transparent" }}>
        <table className="tbl">
          <thead><tr><th></th><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>JOINED</th><th></th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.user_id}>
                <td><div className="w-7 h-7 border border-[#00f0ff]/40 overflow-hidden">{u.picture ? <img src={u.picture} alt="" className="w-full h-full object-cover" /> : <UserIcon className="w-4 h-4 m-1.5 text-[#94a3b8]" />}</div></td>
                <td>{u.name}</td>
                <td className="text-[#94a3b8]">{u.email}</td>
                <td>
                  <span className={`badge ${u.role === "admin" ? "badge-cyan" : "badge-blue"}`}>
                    <ShieldCheck className="w-2.5 h-2.5 inline mr-1" />{u.role}
                  </span>
                </td>
                <td className="text-[#475569] text-xs">{new Date(u.created_at).toLocaleDateString()}</td>
                <td className="num">
                  {u.user_id !== user.user_id && (
                    <button
                      onClick={() => setRole(u.user_id, u.role === "admin" ? "user" : "admin")}
                      className="btn-ghost text-xs"
                      data-testid={`role-toggle-${u.user_id}`}
                    >
                      {u.role === "admin" ? "Demote" : "Promote"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
