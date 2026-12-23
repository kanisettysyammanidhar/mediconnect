"use client";

import React, { useEffect, useState } from "react";
import { Database, Save } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";

interface DbStatus {
  engine: string;
  status: string;
  tables: Record<string, number>;
  contact_messages_open: number;
}

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [dbStatus, setDbStatus] = useState<DbStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch<Record<string, string>>("/api/admin/settings"),
      apiFetch<DbStatus>("/api/admin/database-status"),
    ])
      .then(([s, d]) => {
        setSettings(s);
        setDbStatus(d);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ settings }),
      });
      showToast("System settings updated.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">System Settings &amp; Database Monitor</h1>
        <p className="text-sm text-slate-500">Safe administrative controls—credentials and raw SQL access are never exposed.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-7 card p-6 space-y-4">
          <h2 className="font-bold text-slate-900">Hospital Configuration</h2>
          {Object.entries(settings).map(([k, v]) => (
            <div key={k}>
              <label className="label-text capitalize">{k.replace(/_/g, " ")}</label>
              <input
                value={v}
                onChange={(e) => setSettings({ ...settings, [k]: e.target.value })}
                className="input-field"
              />
            </div>
          ))}
          <button type="submit" disabled={saving} className="btn-primary text-sm">
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Settings"}
          </button>
        </form>

        <div className="lg:col-span-5 card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Database className="h-5 w-5 text-[#1769FF]" /> Database Health
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 uppercase">
              {dbStatus?.status || "unknown"}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Active Engine: <strong className="text-slate-800">{dbStatus?.engine}</strong>
          </p>
          <div className="divide-y divide-slate-100 text-sm">
            {dbStatus &&
              Object.entries(dbStatus.tables).map(([table, count]) => (
                <div key={table} className="py-2 flex justify-between">
                  <span className="font-mono text-xs text-slate-600">{table}</span>
                  <span className="font-bold text-slate-900">{count}</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
