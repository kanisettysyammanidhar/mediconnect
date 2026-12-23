"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ListOrdered,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { AppointmentItem } from "@/lib/types";

interface DoctorDash {
  profile: {
    doctor_code: string;
    full_name: string;
    department_name: string;
    qualification: string;
    availability_status: string;
    rating_avg: number;
  };
  stats: {
    today_total: number;
    upcoming_total: number;
    completed_total: number;
    cancelled_total: number;
    in_queue_today: number;
    unread_notifications: number;
  };
  today_appointments: AppointmentItem[];
  upcoming_appointments: AppointmentItem[];
  completed_appointments: AppointmentItem[];
  cancelled_appointments: AppointmentItem[];
}

export default function DoctorDashboardPage() {
  const [data, setData] = useState<DoctorDash | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DoctorDash>("/api/doctor/dashboard")
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading doctor dashboard..." />;
  if (!data) return <div className="card p-8 text-slate-600">Unable to load doctor dashboard.</div>;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#009185] to-[#1769FF] p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-100 mb-1">
            {data.profile.doctor_code} &bull; {data.profile.department_name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold">{data.profile.full_name}</h1>
          <p className="text-blue-100 text-sm mt-1">{data.profile.qualification} &bull; Status: {data.profile.availability_status}</p>
        </div>
        <Link
          href="/doctor/queue"
          className="inline-flex items-center justify-center gap-2 bg-white text-[#009185] hover:bg-teal-50 font-semibold px-5 py-3 rounded-xl shadow shrink-0"
        >
          <ListOrdered className="h-4 w-4" /> Open Live Queue
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Today's Appts", value: data.stats.today_total, icon: Clock, color: "text-[#1769FF] bg-blue-50" },
          { label: "Upcoming", value: data.stats.upcoming_total, icon: CalendarCheck, color: "text-[#00B8A9] bg-teal-50" },
          { label: "Completed", value: data.stats.completed_total, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
          { label: "Cancelled", value: data.stats.cancelled_total, icon: XCircle, color: "text-rose-600 bg-rose-50" },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card p-5">
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center mb-3 ${k.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{k.value}</p>
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
            </div>
          );
        })}
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">Today&apos;s Assigned Patients</h2>
          <Link href="/doctor/appointments" className="text-sm font-semibold text-[#1769FF] hover:underline inline-flex items-center gap-1">
            All Appointments <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {data.today_appointments.length === 0 ? (
          <p className="text-sm text-slate-500 bg-slate-50 rounded-xl p-6 text-center">
            No appointments scheduled for today yet.
          </p>
        ) : (
          <div className="space-y-3">
            {data.today_appointments.map((a) => (
              <div key={a.id} className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold bg-blue-50 text-[#1769FF] px-2 py-0.5 rounded">{a.registration_number}</span>
                    {a.queue?.token_number && (
                      <span className="text-xs font-bold bg-teal-50 text-[#00B8A9] px-2 py-0.5 rounded">
                        Token #{String(a.queue.token_number).padStart(2, "0")}
                      </span>
                    )}
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="font-bold text-slate-900">{a.patient_name} <span className="text-xs font-mono text-slate-400">({a.patient_code})</span></p>
                  <p className="text-xs text-slate-600 line-clamp-1">{a.time_slot} &bull; {a.symptom_description}</p>
                </div>
                <Link href={`/doctor/patients/${a.id}`} className="btn-primary text-xs py-2 px-4 shrink-0">
                  Open Patient Case
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Upcoming Appointments</h2>
        {data.upcoming_appointments.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming appointments.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Reg No.</th>
                  <th className="py-2 pr-4">Patient</th>
                  <th className="py-2 pr-4">Date &amp; Slot</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.upcoming_appointments.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#1769FF]">{a.registration_number}</td>
                    <td className="py-3 pr-4 font-medium text-slate-900">{a.patient_name}</td>
                    <td className="py-3 pr-4 text-slate-600">{a.appointment_date} at {a.time_slot}</td>
                    <td className="py-3 pr-4"><StatusBadge status={a.status} /></td>
                    <td className="py-3">
                      <Link href={`/doctor/patients/${a.id}`} className="text-xs font-semibold text-[#1769FF] hover:underline">
                        View Details &rarr;
                      </Link>
                    </td>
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
