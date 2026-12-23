"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, FileText, Pill, Plus, Trash2, Upload } from "lucide-react";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { AppointmentItem, Medication } from "@/lib/types";

export default function DoctorPatientDetailPage() {
  const params = useParams<{ appointmentId: string }>();
  const { showToast } = useToast();

  const [appt, setAppt] = useState<AppointmentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");

  // Prescription form
  const [diagnosis, setDiagnosis] = useState("");
  const [advice, setAdvice] = useState("");
  const [meds, setMeds] = useState<Medication[]>([
    { name: "", dosage: "", frequency: "Once daily", duration: "5 days", instructions: "After meals" },
  ]);
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    if (!params.appointmentId) return;
    setLoading(true);
    apiFetch<AppointmentItem>(`/api/doctor/appointments/${params.appointmentId}`)
      .then((d) => {
        setAppt(d);
        setNotes(d.consultation_notes || "");
        setFollowUpDate(d.follow_up_date || "");
        setError("");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Access denied."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.appointmentId]);

  const updateStatus = async (status: string) => {
    if (!appt) return;
    setSaving(true);
    try {
      await apiFetch(`/api/doctor/appointments/${appt.id}/consultation`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          consultation_notes: notes,
          follow_up_date: followUpDate || null,
        }),
      });
      showToast(`Status updated to ${status}.`, "success");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update status.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appt) return;
    const validMeds = meds.filter((m) => m.name.trim() && m.dosage.trim());
    if (validMeds.length === 0) {
      showToast("Add at least one medication.", "error");
      return;
    }
    setSaving(true);
    try {
      const rx = await apiFetch<{ id: number }>("/api/doctor/prescriptions", {
        method: "POST",
        body: JSON.stringify({
          appointment_id: appt.id,
          diagnosis,
          medications: validMeds,
          advice,
          follow_up_date: followUpDate || null,
        }),
      });
      if (rxFile) {
        const fd = new FormData();
        fd.append("file", rxFile);
        await apiFetch(`/api/doctor/prescriptions/${rx.id}/upload`, { method: "POST", body: fd });
      }
      showToast("Digital prescription issued & sent to patient portal!", "success");
      setDiagnosis("");
      setAdvice("");
      setRxFile(null);
      setMeds([{ name: "", dosage: "", frequency: "Once daily", duration: "5 days", instructions: "" }]);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Prescription creation failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Opening authorized patient record..." />;
  if (error || !appt) {
    return (
      <div className="card p-8 text-center space-y-4">
        <p className="text-rose-600 font-semibold">{error || "Appointment not found."}</p>
        <Link href="/doctor/appointments" className="btn-primary text-sm">Back to Appointments</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/doctor/appointments" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#1769FF] mb-1">
            <ArrowLeft className="h-4 w-4" /> Back to Appointments
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{appt.patient_name}</h1>
            <span className="font-mono text-xs font-bold bg-blue-50 text-[#1769FF] px-2.5 py-1 rounded-lg">
              {appt.registration_number}
            </span>
            <StatusBadge status={appt.status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button disabled={saving} onClick={() => updateStatus("Arrived")} className="btn-outline text-xs py-2 px-3">Mark Arrived</button>
          <button disabled={saving} onClick={() => updateStatus("In Consultation")} className="btn-teal text-xs py-2 px-3">Start Consultation</button>
          <button disabled={saving} onClick={() => updateStatus("Completed")} className="btn-primary text-xs py-2 px-3">Complete Consultation</button>
        </div>
      </div>

      {/* Patient Overview & Symptoms */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 space-y-2 text-sm">
          <h2 className="font-bold text-slate-900 mb-2">Patient Information</h2>
          <p><span className="text-slate-500">Patient ID:</span> <span className="font-mono font-semibold">{appt.patient_details?.patient_code}</span></p>
          <p><span className="text-slate-500">Gender:</span> {appt.patient_details?.gender}</p>
          <p><span className="text-slate-500">DOB:</span> {appt.patient_details?.date_of_birth}</p>
          <p><span className="text-slate-500">Blood Group:</span> {appt.patient_details?.blood_group || "Not specified"}</p>
          <p><span className="text-slate-500">Mobile:</span> {appt.patient_details?.mobile}</p>
          <p><span className="text-slate-500">Allergies:</span> {appt.patient_details?.allergies || "None reported"}</p>
        </div>

        <div className="lg:col-span-2 card p-5 space-y-4">
          <div>
            <h2 className="font-bold text-slate-900 mb-1">Reported Symptoms &amp; Reason for Visit</h2>
            <p className="text-sm text-slate-700 bg-slate-50 rounded-xl p-3">{appt.symptom_description}</p>
          </div>
          <div>
            <label className="label-text">Consultation Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field"
              placeholder="Record clinical findings, vitals, and discussion notes..."
            />
          </div>
          <div className="flex flex-wrap items-end gap-3 justify-between">
            <div>
              <label className="label-text">Recommended Follow-Up Date</label>
              <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="input-field w-auto" />
            </div>
            <button disabled={saving} onClick={() => updateStatus(appt.status)} className="btn-outline text-sm py-2">
              Save Notes
            </button>
          </div>
        </div>
      </div>

      {/* Uploaded Patient Records */}
      <div className="card p-5">
        <h2 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
          <FileText className="h-5 w-5 text-[#1769FF]" /> Uploaded Medical Reports
        </h2>
        {!appt.medical_records || appt.medical_records.length === 0 ? (
          <p className="text-sm text-slate-500">No documents uploaded by this patient.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {appt.medical_records.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{r.title}</p>
                  <p className="text-xs text-slate-500">{r.record_type} &bull; {r.file_name}</p>
                </div>
                <button
                  onClick={() =>
                    downloadProtectedFile(`/api/doctor/records/${r.id}/download`, r.file_name)
                      .catch((e) => showToast(e.message, "error"))
                  }
                  className="btn-outline text-xs py-1.5 px-3"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Issue Digital Prescription */}
      <form onSubmit={handleCreateRx} className="card p-6 space-y-4">
        <h2 className="font-bold text-slate-900 flex items-center gap-2">
          <Pill className="h-5 w-5 text-[#00B8A9]" /> Issue Digital Prescription
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Diagnosis / Clinical Assessment</label>
            <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="input-field" placeholder="e.g. Mild hypertension" />
          </div>
          <div>
            <label className="label-text">Attach Signed Prescription File (Optional)</label>
            <label className="flex items-center gap-2 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-600 cursor-pointer hover:border-[#1769FF]">
              <Upload className="h-4 w-4 text-[#1769FF]" />
              <span className="truncate">{rxFile ? rxFile.name : "Choose PDF / Image"}</span>
              <input type="file" className="hidden" onChange={(e) => setRxFile(e.target.files?.[0] || null)} />
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="label-text mb-0">Medications *</label>
            <button
              type="button"
              onClick={() =>
                setMeds([...meds, { name: "", dosage: "", frequency: "Once daily", duration: "5 days", instructions: "" }])
              }
              className="text-xs font-semibold text-[#1769FF] inline-flex items-center gap-1 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Add Medication
            </button>
          </div>
          {meds.map((m, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl">
              <input required placeholder="Medicine name" value={m.name} onChange={(e) => { const n = [...meds]; n[idx] = { ...m, name: e.target.value }; setMeds(n); }} className="input-field py-1.5 text-xs sm:col-span-2" />
              <input required placeholder="Dosage" value={m.dosage} onChange={(e) => { const n = [...meds]; n[idx] = { ...m, dosage: e.target.value }; setMeds(n); }} className="input-field py-1.5 text-xs" />
              <input required placeholder="Frequency" value={m.frequency} onChange={(e) => { const n = [...meds]; n[idx] = { ...m, frequency: e.target.value }; setMeds(n); }} className="input-field py-1.5 text-xs" />
              <input required placeholder="Duration" value={m.duration} onChange={(e) => { const n = [...meds]; n[idx] = { ...m, duration: e.target.value }; setMeds(n); }} className="input-field py-1.5 text-xs" />
              <div className="flex gap-1">
                <input placeholder="Notes" value={m.instructions || ""} onChange={(e) => { const n = [...meds]; n[idx] = { ...m, instructions: e.target.value }; setMeds(n); }} className="input-field py-1.5 text-xs" />
                {meds.length > 1 && (
                  <button type="button" onClick={() => setMeds(meds.filter((_, i) => i !== idx))} className="text-rose-500 px-1.5">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="label-text">Advice &amp; Lifestyle Guidance</label>
          <textarea rows={2} value={advice} onChange={(e) => setAdvice(e.target.value)} className="input-field" placeholder="Diet, rest, warning signs..." />
        </div>
        <button type="submit" disabled={saving} className="btn-teal">
          Save &amp; Send Prescription to Patient
        </button>
      </form>
    </div>
  );
}
