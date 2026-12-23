"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface AuditEntry {
  id: number;
  user_id: number | null;
  user_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  ip_address: string | null;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AuditEntry[]>("/api/admin/audit-logs?limit=150")
      .then(setLogs)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-[#1769FF]" /> Security Audit Logs
        </h1>
        <p className="text-sm text-slate-500">Immutable record of logins, bookings, sensitive medical data access, and admin actions.</p>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Role / User</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Details</th>
                <th className="py-3 px-4">IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 px-4 whitespace-nowrap text-slate-500">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#1769FF]">{l.action}</td>
                  <td className="py-2.5 px-4">
                    <span className="capitalize font-semibold">{l.user_role || "system"}</span>
                    {l.user_id ? ` #${l.user_id}` : ""}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{l.entity_type} {l.entity_id ? `#${l.entity_id}` : ""}</td>
                  <td className="py-2.5 px-4 text-slate-600">{l.details || "—"}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-400">{l.ip_address}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
