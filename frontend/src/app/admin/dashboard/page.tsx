"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  IndianRupee,
  Stethoscope,
  Users,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface AdminDash {
  kpis: {
    total_patients: number;
    total_doctors: number;
    pending_doctors: number;
    total_appointments: number;
    today_appointments: number;
    pending_appointments: number;
    completed_appointments: number;
    cancelled_appointments: number;
    total_revenue_inr: number;
  };
  department_breakdown: { department_id: number; department_name: string; count: number }[];
  weekly_trend: { date: string; label: string; appointments: number }[];
  doctor_availability: Record<string, number>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminDash | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AdminDash>("/api/admin/dashboard")
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading hospital overview..." />;
  if (!data) return <div className="card p-8 text-slate-600">Unable to load admin dashboard.</div>;

  const maxDept = Math.max(1, ...data.department_breakdown.map((d) => d.count));
  const maxTrend = Math.max(1, ...data.weekly_trend.map((t) => t.appointments));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Hospital Admin Dashboard</h1>
          <p className="text-sm text-slate-500">Live overview of patients, specialists, appointments, and queues.</p>
        </div>
        {data.kpis.pending_doctors > 0 && (
          <Link href="/admin/doctors" className="btn-teal text-sm">
            {data.kpis.pending_doctors} Doctor Approval{data.kpis.pending_doctors > 1 ? "s" : ""} Pending
          </Link>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Patients", value: data.kpis.total_patients, icon: Users, color: "bg-blue-50 text-[#1769FF]" },
          { label: "Total Doctors", value: data.kpis.total_doctors, icon: Stethoscope, color: "bg-teal-50 text-[#00B8A9]" },
          { label: "Total Appointments", value: data.kpis.total_appointments, icon: CalendarCheck, color: "bg-indigo-50 text-indigo-600" },
          { label: "Today's Appts", value: data.kpis.today_appointments, icon: Clock, color: "bg-amber-50 text-amber-600" },
          { label: "Pending / Active", value: data.kpis.pending_appointments, icon: Clock, color: "bg-sky-50 text-sky-600" },
          { label: "Completed", value: data.kpis.completed_appointments, icon: CheckCircle2, color: "bg-emerald-50 text-emerald-600" },
          { label: "Cancelled", value: data.kpis.cancelled_appointments, icon: XCircle, color: "bg-rose-50 text-rose-600" },
          { label: "Paid Revenue (INR)", value: data.kpis.total_revenue_inr.toFixed(0), icon: IndianRupee, color: "bg-emerald-50 text-emerald-700" },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card p-5">
              <div className={`h-9 w-9 rounded-xl flex items-center justify-center mb-3 ${k.color}`}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{k.value}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">{k.label}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card p-6">
          <h2 className="font-bold text-slate-900 mb-4">Department-Wise Appointments</h2>
          <div className="space-y-3">
            {data.department_breakdown.map((d) => (
              <div key={d.department_id} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>{d.department_name}</span>
                  <span className="font-bold text-[#1769FF]">{d.count}</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#1769FF] to-[#00B8A9] rounded-full"
                    style={{ width: `${Math.max(d.count > 0 ? 6 : 0, (d.count / maxDept) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="card p-6">
            <h2 className="font-bold text-slate-900 mb-4">7-Day Booking Volume</h2>
            <div className="flex items-end justify-between gap-2 h-40">
              {data.weekly_trend.map((t) => (
                <div key={t.date} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="text-[11px] font-bold text-slate-700">{t.appointments}</span>
                  <div
                    className="w-full rounded-t-lg bg-[#1769FF] transition-all min-h-[4px]"
                    style={{ height: `${Math.max(4, (t.appointments / maxTrend) * 100)}%` }}
                  />
                  <span className="text-[10px] text-slate-500">{t.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <h2 className="font-bold text-slate-900 mb-3">Doctor Availability Status</h2>
            <div className="space-y-2 text-sm">
              {Object.entries(data.doctor_availability).map(([label, count]) => (
                <div key={label} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-bold text-slate-900">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
