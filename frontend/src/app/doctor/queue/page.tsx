"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";

interface QueueItem {
  queue_id: number;
  appointment_id: number;
  registration_number: string;
  token_number: number;
  queue_status: string;
  estimated_wait_mins: number;
  time_slot: string;
  appointment_status: string;
  patient_name: string;
  patient_code: string;
  symptom_description: string;
}

export default function DoctorQueuePage() {
  const { showToast } = useToast();
  const [dateStr, setDateStr] = useState(new Date().toISOString().split("T")[0]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<{ queue: QueueItem[] }>(`/api/doctor/queue?date=${dateStr}`)
      .then((res) => setQueue(res.queue))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateStr]);

  const setStatus = async (apptId: number, status: string) => {
    try {
      await apiFetch(`/api/doctor/appointments/${apptId}/consultation`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      showToast(`Queue updated: ${status}`, "success");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Patient Queue</h1>
          <p className="text-sm text-slate-500">Call patients in token order and auto-recalculate estimated wait times.</p>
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
      ) : queue.length === 0 ? (
        <div className="card p-10 text-center text-slate-500">No tokens queued for {dateStr}.</div>
      ) : (
        <div className="space-y-3">
          {queue.map((q) => (
            <div key={q.queue_id} className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#1769FF] to-[#00B8A9] text-white flex flex-col items-center justify-center shrink-0">
                  <span className="text-[10px] uppercase font-semibold">Token</span>
                  <span className="text-xl font-bold leading-none">{String(q.token_number).padStart(2, "0")}</span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="font-bold text-slate-900">{q.patient_name}</span>
                    <StatusBadge status={q.queue_status} />
                    <span className="font-mono text-xs text-slate-400">{q.registration_number}</span>
                  </div>
                  <p className="text-xs text-slate-500">Slot {q.time_slot} &bull; Est. wait: {q.estimated_wait_mins} min</p>
                  <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{q.symptom_description}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {q.queue_status === "Waiting" && (
                  <button onClick={() => setStatus(q.appointment_id, "Arrived")} className="btn-outline text-xs py-1.5 px-3">Mark Arrived</button>
                )}
                {["Waiting", "Arrived"].includes(q.queue_status) && (
                  <button onClick={() => setStatus(q.appointment_id, "In Consultation")} className="btn-teal text-xs py-1.5 px-3">Start</button>
                )}
                {q.queue_status === "In Consultation" && (
                  <button onClick={() => setStatus(q.appointment_id, "Completed")} className="btn-primary text-xs py-1.5 px-3">Complete</button>
                )}
                <Link href={`/doctor/patients/${q.appointment_id}`} className="btn-outline text-xs py-1.5 px-3">
                  Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
