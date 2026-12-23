"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { AppointmentItem } from "@/lib/types";

export default function DoctorAppointmentsPage() {
  const [items, setItems] = useState<AppointmentItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
    apiFetch<AppointmentItem[]>(`/api/doctor/appointments${qs}`)
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Assigned Appointments</h1>
          <p className="text-sm text-slate-500">Showing exclusively patients assigned to your consultations.</p>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto">
          <option value="">All Statuses</option>
          {["Confirmed", "Rescheduled", "Arrived", "In Consultation", "Completed", "Cancelled"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <div className="card p-10 text-center text-slate-500">No appointments match the selected filter.</div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Reg No.</th>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#1769FF]">{a.registration_number}</td>
                    <td className="py-3 px-4 font-semibold text-[#00B8A9]">
                      {a.queue?.token_number ? `#${String(a.queue.token_number).padStart(2, "0")}` : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{a.patient_name}</p>
                      <p className="text-xs text-slate-500 line-clamp-1">{a.symptom_description}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{a.appointment_date} {a.time_slot}</td>
                    <td className="py-3 px-4"><StatusBadge status={a.status} /></td>
                    <td className="py-3 px-4">
                      <Link href={`/doctor/patients/${a.id}`} className="btn-outline text-xs py-1.5 px-3">
                        Open Case
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
