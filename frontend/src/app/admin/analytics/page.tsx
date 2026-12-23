"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface AnalyticsResp {
  kpis: {
    total_patients: number;
    total_doctors: number;
    total_appointments: number;
    completed_appointments: number;
    cancelled_appointments: number;
    total_revenue_inr: number;
  };
  department_breakdown: { department_id: number; department_name: string; count: number }[];
  weekly_trend: { date: string; label: string; appointments: number }[];
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsResp | null>(null);
  useEffect(() => {
    apiFetch<AnalyticsResp>("/api/admin/dashboard").then(setData).catch(() => {});
  }, []);

  if (!data) return <LoadingSpinner />;

  const completionRate = data.kpis.total_appointments
    ? Math.round((data.kpis.completed_appointments / data.kpis.total_appointments) * 100)
    : 0;
  const cancelRate = data.kpis.total_appointments
    ? Math.round((data.kpis.cancelled_appointments / data.kpis.total_appointments) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reports &amp; Analytics</h1>
        <p className="text-sm text-slate-500">Operational metrics generated directly from live hospital records.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-6">
          <p className="text-xs text-slate-500 uppercase font-semibold">Completion Rate</p>
          <p className="text-3xl font-bold text-[#00B8A9] mt-1">{completionRate}%</p>
        </div>
        <div className="card p-6">
          <p className="text-xs text-slate-500 uppercase font-semibold">Cancellation Rate</p>
          <p className="text-3xl font-bold text-rose-500 mt-1">{cancelRate}%</p>
        </div>
        <div className="card p-6">
          <p className="text-xs text-slate-500 uppercase font-semibold">Collected Revenue</p>
          <p className="text-3xl font-bold text-[#1769FF] mt-1">INR {data.kpis.total_revenue_inr.toFixed(2)}</p>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-bold text-slate-900 mb-4">Department Volume Report</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4">Total Appointments</th>
                <th className="py-2.5 px-4">Share</th>
              </tr>
            </thead>
            <tbody>
              {data.department_breakdown.map((d) => {
                const share = data.kpis.total_appointments
                  ? ((d.count / data.kpis.total_appointments) * 100).toFixed(1)
                  : "0.0";
                return (
                  <tr key={d.department_id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{d.department_name}</td>
                    <td className="py-2.5 px-4 font-bold text-[#1769FF]">{d.count}</td>
                    <td className="py-2.5 px-4 text-slate-600">{share}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
