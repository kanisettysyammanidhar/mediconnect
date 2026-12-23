"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { AppointmentItem, Department } from "@/lib/types";

export default function AdminAppointmentsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<AppointmentItem[]>([]);
  const [depts, setDepts] = useState<Department[]>([]);
  const [deptId, setDeptId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (deptId) params.set("department_id", deptId);
    if (statusFilter) params.set("status", statusFilter);
    if (dateFilter) params.set("date", dateFilter);
    apiFetch<AppointmentItem[]>(`/api/admin/appointments?${params.toString()}`)
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    apiFetch<Department[]>("/api/admin/departments").then(setDepts).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deptId, statusFilter, dateFilter]);

  const cancelAppt = async (a: AppointmentItem) => {
    if (!confirm(`Cancel ${a.registration_number}?`)) return;
    try {
      await apiFetch(`/api/appointments/${a.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Cancelled by hospital administrator" }),
      });
      showToast("Appointment cancelled.", "success");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Appointment Management</h1>
        <p className="text-sm text-slate-500">Filter and monitor all hospital appointments.</p>
      </div>

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="input-field py-2 text-sm">
          <option value="">All Departments</option>
          {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field py-2 text-sm">
          <option value="">All Statuses</option>
          {["Confirmed", "Rescheduled", "Arrived", "In Consultation", "Completed", "Cancelled"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="input-field py-2 text-sm" />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Reg No.</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor / Dept</th>
                  <th className="py-3 px-4">Date &amp; Slot</th>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#1769FF]">{a.registration_number}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{a.patient_name}</td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold text-slate-900">{a.doctor_name}</p>
                      <p className="text-slate-500">{a.department_name}</p>
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">{a.appointment_date} {a.time_slot}</td>
                    <td className="py-3 px-4 font-semibold text-[#00B8A9]">
                      {a.queue?.token_number ? `#${String(a.queue.token_number).padStart(2, "0")}` : "—"}
                    </td>
                    <td className="py-3 px-4"><StatusBadge status={a.status} /></td>
                    <td className="py-3 px-4">
                      {!["Completed", "Cancelled"].includes(a.status) && (
                        <button onClick={() => cancelAppt(a)} className="text-xs font-semibold text-rose-600 hover:underline">
                          Cancel
                        </button>
                      )}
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
