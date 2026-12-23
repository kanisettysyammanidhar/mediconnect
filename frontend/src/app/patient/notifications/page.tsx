"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { NotificationItem } from "@/lib/types";

export default function PatientNotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<NotificationItem[]>("/api/patient/notifications")
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await apiFetch("/api/patient/notifications/read-all", { method: "POST" });
    load();
  };

  const markRead = async (id: number) => {
    await apiFetch(`/api/patient/notifications/${id}/read`, { method: "POST" });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">Booking updates, queue reminders, and prescription alerts.</p>
        </div>
        {items.some((n) => !n.is_read) && (
          <button onClick={markAllRead} className="btn-outline text-xs py-2 px-3">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card p-10 text-center text-slate-500">No notifications yet.</div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && markRead(n.id)}
              className={`card p-4 flex items-start gap-3 transition-colors ${
                !n.is_read ? "border-l-4 border-l-[#1769FF] bg-blue-50/30 cursor-pointer" : ""
              }`}
            >
              <div className="h-9 w-9 rounded-xl bg-blue-50 text-[#1769FF] flex items-center justify-center shrink-0">
                <Bell className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm text-slate-900">{n.title}</p>
                  <span className="text-[11px] text-slate-400">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-0.5">{n.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
