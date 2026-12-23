"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { AppointmentItem } from "@/lib/types";

export default function DoctorConsultationsPage() {
  const [items, setItems] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AppointmentItem[]>("/api/doctor/appointments")
      .then((all) => setItems(all.filter((a) => ["Arrived", "In Consultation", "Completed"].includes(a.status))))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Consultation Management</h1>
        <p className="text-sm text-slate-500">Review active and completed consultations with notes and follow-ups.</p>
      </div>
      {items.length === 0 ? (
        <div className="card p-10 text-center text-slate-500">No active or completed consultations yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((a) => (
            <div key={a.id} className="card p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#1769FF]">{a.registration_number}</span>
                <StatusBadge status={a.status} />
              </div>
              <p className="font-bold text-slate-900">{a.patient_name}</p>
              <p className="text-xs text-slate-500">{a.appointment_date} at {a.time_slot}</p>
              {a.consultation_notes && (
                <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 line-clamp-2">{a.consultation_notes}</p>
              )}
              <div className="flex justify-between items-center pt-1">
                <span className="text-xs text-[#00B8A9] font-semibold">
                  {a.has_prescription ? "Prescription Issued" : "No Prescription Yet"}
                </span>
                <Link href={`/doctor/patients/${a.id}`} className="text-xs font-semibold text-[#1769FF] hover:underline">
                  Manage Case &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
