"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Printer,
  RefreshCw,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { AppointmentItem } from "@/lib/types";

export default function AppointmentConfirmationPage() {
  const params = useParams<{ id: string }>();
  const [appt, setAppt] = useState<AppointmentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAppt = () => {
    if (!params.id) return;
    setLoading(true);
    apiFetch<AppointmentItem>(`/api/appointments/${params.id}`)
      .then((d) => {
        setAppt(d);
        setError("");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Access denied or not found."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAppt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  if (loading) return <LoadingSpinner label="Loading appointment slip..." />;
  if (error || !appt) {
    return (
      <div className="card p-8 text-center space-y-4">
        <p className="text-rose-600 font-semibold">{error || "Appointment not found."}</p>
        <Link href="/patient/appointments" className="btn-primary text-sm">
          Back to My Appointments
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link href="/patient/appointments" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#1769FF]">
          <ArrowLeft className="h-4 w-4" /> My Appointments
        </Link>
        <div className="flex gap-2">
          <button onClick={loadAppt} className="btn-outline text-xs py-2 px-3">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Queue
          </button>
          <button onClick={() => window.print()} className="btn-primary text-xs py-2 px-4">
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Confirmation Card */}
      <div className="card p-6 sm:p-8 print-only-card space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9]">
                MediConnect Appointment Slip
              </p>
              <h1 className="text-2xl font-bold text-slate-900">
                {appt.status === "Cancelled" ? "Appointment Cancelled" : "Booking Confirmed"}
              </h1>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-500">Registration Number</p>
            <p className="font-mono text-xl font-bold text-[#1769FF]">{appt.registration_number}</p>
            <div className="mt-1"><StatusBadge status={appt.status} /></div>
          </div>
        </div>

        {/* Live Digital Queue Token Box */}
        {appt.queue && appt.queue.token_number !== null && appt.status !== "Cancelled" && (
          <div className="rounded-2xl bg-gradient-to-r from-blue-50 to-teal-50 border border-blue-100 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
              Live Digital Queue / Token Status
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="bg-white rounded-xl p-3 border border-blue-100">
                <p className="text-xs text-slate-500">Your Token</p>
                <p className="text-2xl font-bold text-[#1769FF]">
                  {String(appt.queue.token_number).padStart(2, "0")}
                </p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-teal-100">
                <p className="text-xs text-slate-500">Current Token</p>
                <p className="text-2xl font-bold text-[#00B8A9]">
                  {String(appt.queue.current_token ?? 1).padStart(2, "0")}
                </p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Patients Ahead</p>
                <p className="text-2xl font-bold text-slate-800">{appt.queue.patients_ahead}</p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-slate-200">
                <p className="text-xs text-slate-500">Est. Waiting</p>
                <p className="text-2xl font-bold text-slate-800">{appt.queue.estimated_wait_mins} min</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 flex items-start gap-1.5 mt-3">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#1769FF]" />
              {appt.queue.disclaimer}
            </p>
          </div>
        )}

        {/* Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
          <div className="space-y-3">
            <div>
              <p className="text-xs text-slate-500">Patient Name</p>
              <p className="font-bold text-slate-900">{appt.patient_name}</p>
              <p className="text-xs font-mono text-slate-500">{appt.patient_code}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Specialist Doctor</p>
              <p className="font-bold text-slate-900">{appt.doctor_name}</p>
              <p className="text-xs font-semibold text-[#1769FF]">{appt.department_name}</p>
              <p className="text-xs text-slate-500">{appt.doctor_qualification}</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <Calendar className="h-4 w-4 text-[#1769FF] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Appointment Date &amp; Slot</p>
                <p className="font-bold text-slate-900">{appt.appointment_date} &bull; {appt.time_slot}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-[#00B8A9] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Reporting / Est. Consultation</p>
                <p className="font-semibold text-slate-900">
                  Report by {appt.estimated_reporting_time || appt.time_slot} &bull; Consult ~{appt.estimated_consultation_time || appt.time_slot}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-[#1769FF] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Hospital Location</p>
                <p className="font-semibold text-slate-900">{appt.hospital_location}</p>
                <p className="text-xs text-slate-500">{appt.hospital_address}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 rounded-xl p-4 text-sm">
          <p className="text-xs font-semibold text-slate-500 mb-1">Reported Health Concern</p>
          <p className="text-slate-700">{appt.symptom_description}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 text-sm">
          <div>
            <span className="text-slate-500">Consultation Fee: </span>
            <strong className="text-slate-900">INR {appt.consultation_fee}</strong>
          </div>
          {appt.payment && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Payment:</span>
              <StatusBadge status={appt.payment.status} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
