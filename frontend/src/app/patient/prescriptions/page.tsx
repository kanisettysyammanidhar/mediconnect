"use client";

import React, { useEffect, useState } from "react";
import { Download, Pill, Printer } from "lucide-react";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { PrescriptionItem } from "@/lib/types";

export default function PatientPrescriptionsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<PrescriptionItem[]>("/api/patient/prescriptions")
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading prescriptions..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Digital Prescriptions</h1>
          <p className="text-sm text-slate-500">View, print, or download prescriptions issued by your consulting doctors.</p>
        </div>
        {items.length > 0 && (
          <button onClick={() => window.print()} className="btn-outline text-xs py-2 px-3 no-print">
            <Printer className="h-4 w-4" /> Print Page
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card p-10 text-center text-slate-500">
          No prescriptions have been issued yet. Prescriptions appear here after your doctor completes a consultation.
        </div>
      ) : (
        <div className="space-y-5">
          {items.map((p) => (
            <div key={p.id} className="card p-6 space-y-4 print-only-card">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-teal-50 text-[#00B8A9] flex items-center justify-center shrink-0">
                    <Pill className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">{p.doctor_name} <span className="text-xs font-semibold text-[#1769FF]">({p.department_name})</span></p>
                    <p className="text-xs text-slate-500">
                      Ref: <span className="font-mono">{p.registration_number}</span> &bull; {new Date(p.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                {p.has_file && (
                  <button
                    onClick={() =>
                      downloadProtectedFile(`/api/patient/prescriptions/${p.id}/download`, p.file_name || "prescription.pdf")
                        .catch((e) => showToast(e.message, "error"))
                    }
                    className="btn-outline text-xs py-2 px-3 no-print"
                  >
                    <Download className="h-3.5 w-3.5" /> Attachment
                  </button>
                )}
              </div>

              {p.diagnosis && (
                <p className="text-sm"><strong className="text-slate-700">Diagnosis / Assessment:</strong> {p.diagnosis}</p>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="bg-slate-50 text-xs uppercase text-slate-500">
                      <th className="py-2 px-3 rounded-l-lg">Medication</th>
                      <th className="py-2 px-3">Dosage</th>
                      <th className="py-2 px-3">Frequency</th>
                      <th className="py-2 px-3">Duration</th>
                      <th className="py-2 px-3 rounded-r-lg">Instructions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.medications.map((m, idx) => (
                      <tr key={idx} className="border-b border-slate-100 last:border-0">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{m.name}</td>
                        <td className="py-2.5 px-3">{m.dosage}</td>
                        <td className="py-2.5 px-3">{m.frequency}</td>
                        <td className="py-2.5 px-3">{m.duration}</td>
                        <td className="py-2.5 px-3 text-slate-500">{m.instructions || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {p.advice && (
                <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-3 text-sm text-slate-700">
                  <strong>Doctor&apos;s Advice:</strong> {p.advice}
                </div>
              )}

              {p.follow_up_date && (
                <p className="text-xs font-semibold text-[#00B8A9]">
                  Recommended Follow-Up Date: {p.follow_up_date}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
