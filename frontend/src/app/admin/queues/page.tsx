"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface AdminQueueData {
  date: string;
  doctors: {
    doctor_id: number;
    doctor_name: string;
    department_name: string;
    items: {
      appointment_id: number;
      registration_number: string;
      token_number: number;
      queue_status: string;
      estimated_wait_mins: number;
      patient_name: string;
      time_slot: string;
    }[];
  }[];
}

export default function AdminQueuesPage() {
  const [dateStr, setDateStr] = useState(new Date().toISOString().split("T")[0]);
  const [data, setData] = useState<AdminQueueData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<AdminQueueData>(`/api/admin/queues?date=${dateStr}`)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateStr]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hospital Queue Monitor</h1>
          <p className="text-sm text-slate-500">Live token boards across every department and doctor.</p>
        </div>
        <div className="flex gap-2">
          <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} className="input-field w-auto py-2" />
          <button onClick={load} className="btn-outline text-xs py-2 px-3">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : !data || data.doctors.length === 0 ? (
        <div className="card p-10 text-center text-slate-500">No active queues for {dateStr}.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {data.doctors.map((doc) => (
            <div key={doc.doctor_id} className="card p-5 space-y-3">
              <div className="border-b border-slate-100 pb-2">
                <h2 className="font-bold text-slate-900">{doc.doctor_name}</h2>
                <p className="text-xs font-semibold text-[#1769FF]">{doc.department_name}</p>
              </div>
              <div className="space-y-2">
                {doc.items.map((it) => (
                  <div key={it.appointment_id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2 text-sm">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-[#00B8A9] font-mono">#{String(it.token_number).padStart(2, "0")}</span>
                      <div>
                        <p className="font-semibold text-slate-900 text-xs">{it.patient_name}</p>
                        <p className="text-[11px] text-slate-500">{it.registration_number} &bull; {it.time_slot}</p>
                      </div>
                    </div>
                    <StatusBadge status={it.queue_status} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
