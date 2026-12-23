import React from "react";

const STATUS_STYLES: Record<string, string> = {
  Confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Arrived: "bg-teal-50 text-teal-700 border-teal-200",
  "In Consultation": "bg-indigo-50 text-indigo-700 border-indigo-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",
  Rescheduled: "bg-violet-50 text-violet-700 border-violet-200",
  "No Show": "bg-slate-100 text-slate-600 border-slate-300",
  Waiting: "bg-sky-50 text-sky-700 border-sky-200",
  Skipped: "bg-slate-100 text-slate-600 border-slate-300",
  Available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Busy: "bg-amber-50 text-amber-700 border-amber-200",
  "On Leave": "bg-orange-50 text-orange-700 border-orange-200",
  Unavailable: "bg-slate-100 text-slate-600 border-slate-300",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Failed: "bg-rose-50 text-rose-700 border-rose-200",
  "Pay at Hospital": "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({ status }: { status?: string | null }) {
  const label = status || "Unknown";
  const cls = STATUS_STYLES[label] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}
