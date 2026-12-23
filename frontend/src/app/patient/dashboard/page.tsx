"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  Clock,
  FileText,
  Pill,
  Plus,
  Stethoscope,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { AppointmentItem } from "@/lib/types";

interface PatientDashboardData {
  profile: {
    patient_code: string;
    full_name: string;
    email: string;
    mobile: string;
    blood_group?: string | null;
    is_verified: boolean;
  };
  stats: {
    total_appointments: number;
    upcoming_count: number;
    completed_count: number;
    cancelled_count: number;
    records_count: number;
    prescriptions_count: number;
    unread_notifications: number;
  };
  upcoming_appointments: AppointmentItem[];
  previous_appointments: AppointmentItem[];
}

export default function PatientDashboardPage() {
  const [data, setData] = useState<PatientDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<PatientDashboardData>("/api/patient/dashboard")
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading your patient dashboard..." />;
  if (!data) return <div className="card p-8 text-slate-600">Unable to load dashboard.</div>;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1769FF] to-[#00B8A9] p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-100 mb-1">
            Patient ID: {data.profile.patient_code}
            {data.profile.blood_group ? ` • Blood Group: ${data.profile.blood_group}` : ""}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold">Welcome back, {data.profile.full_name}</h1>
          <p className="text-blue-100 text-sm mt-1">
            Book specialist appointments, track your live token queue, and manage medical records securely.
          </p>
        </div>
        <Link
          href="/patient/select-problem"
          className="inline-flex items-center justify-center gap-2 bg-white text-[#1769FF] hover:bg-blue-50 font-semibold px-5 py-3 rounded-xl shadow shrink-0"
        >
          <Plus className="h-4 w-4" />
          Book Appointment
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Upcoming", value: data.stats.upcoming_count, icon: CalendarCheck, color: "text-[#1769FF] bg-blue-50", href: "/patient/appointments" },
          { label: "Completed", value: data.stats.completed_count, icon: Stethoscope, color: "text-[#00B8A9] bg-teal-50", href: "/patient/appointments" },
          { label: "Prescriptions", value: data.stats.prescriptions_count, icon: Pill, color: "text-emerald-600 bg-emerald-50", href: "/patient/prescriptions" },
          { label: "Notifications", value: data.stats.unread_notifications, icon: Bell, color: "text-amber-600 bg-amber-50", href: "/patient/notifications" },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="card p-5 hover:border-[#1769FF] transition-colors">
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{card.value}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">{card.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Upcoming Appointments */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">Upcoming Appointments</h2>
          <Link href="/patient/appointments" className="text-sm font-semibold text-[#1769FF] hover:underline inline-flex items-center gap-1">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {data.upcoming_appointments.length === 0 ? (
          <div className="bg-slate-50 rounded-xl p-8 text-center">
            <p className="text-slate-600 font-medium mb-3">No upcoming appointments yet.</p>
            <Link href="/patient/select-problem" className="btn-primary text-sm">
              Select a Health Problem
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {data.upcoming_appointments.map((a) => (
              <div
                key={a.id}
                className="border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-blue-200 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-blue-50 text-[#1769FF] px-2 py-0.5 rounded">
                      {a.registration_number}
                    </span>
                    <StatusBadge status={a.status} />
                    {a.queue?.token_number && (
                      <span className="text-xs font-semibold bg-teal-50 text-[#00B8A9] px-2 py-0.5 rounded">
                        Token #{String(a.queue.token_number).padStart(2, "0")}
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-slate-900">{a.doctor_name} <span className="font-normal text-slate-500">({a.department_name})</span></p>
                  <p className="text-xs text-slate-500 flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <CalendarCheck className="h-3.5 w-3.5" /> {a.appointment_date} at {a.time_slot}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> Est. consult: {a.estimated_consultation_time || a.time_slot}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link href={`/patient/confirmation/${a.id}`} className="btn-outline text-xs py-2 px-3">
                    Token &amp; Slip
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Previous Appointments */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">Recent Visit History</h2>
          <Link href="/patient/records" className="text-sm font-semibold text-[#00B8A9] hover:underline inline-flex items-center gap-1">
            <FileText className="h-4 w-4" /> Medical Records ({data.stats.records_count})
          </Link>
        </div>
        {data.previous_appointments.length === 0 ? (
          <p className="text-sm text-slate-500">No previous consultations recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Reg No.</th>
                  <th className="py-2.5 pr-4">Doctor</th>
                  <th className="py-2.5 pr-4">Department</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.previous_appointments.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#1769FF]">
                      <Link href={`/patient/confirmation/${a.id}`} className="hover:underline">
                        {a.registration_number}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900">{a.doctor_name}</td>
                    <td className="py-3 pr-4 text-slate-600">{a.department_name}</td>
                    <td className="py-3 pr-4 text-slate-600">{a.appointment_date}</td>
                    <td className="py-3"><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
