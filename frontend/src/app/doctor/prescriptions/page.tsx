"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Pill } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { PrescriptionItem } from "@/lib/types";

export default function DoctorPrescriptionsPage() {
  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<PrescriptionItem[]>("/api/doctor/prescriptions")
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Prescription Management</h1>
          <p className="text-sm text-slate-500">All digital prescriptions issued under your authorization.</p>
        </div>
        <Link href="/doctor/appointments" className="btn-teal text-sm">
          Issue from Appointment
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="card p-10 text-center text-slate-500">No prescriptions issued yet.</div>
      ) : (
        <div className="space-y-4">
          {items.map((p) => (
            <div key={p.id} className="card p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Pill className="h-4 w-4 text-[#00B8A9]" />
                  <span className="font-bold text-slate-900">{p.patient_name}</span>
                  <span className="font-mono text-xs text-slate-400">{p.registration_number}</span>
                </div>
                <span className="text-xs text-slate-500">{new Date(p.created_at).toLocaleDateString()}</span>
              </div>
              {p.diagnosis && <p className="text-sm text-slate-700"><strong>Assessment:</strong> {p.diagnosis}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                {p.medications.map((m, i) => (
                  <span key={i} className="text-xs bg-blue-50 text-[#1769FF] px-2.5 py-1 rounded-lg font-medium">
                    {m.name} ({m.dosage})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
