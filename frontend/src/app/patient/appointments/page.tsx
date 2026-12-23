"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Plus, Star, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { AppointmentItem, TimeSlot } from "@/lib/types";

export default function MyAppointmentsPage() {
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reschedAppt, setReschedAppt] = useState<AppointmentItem | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newSlot, setNewSlot] = useState("");
  const [availSlots, setAvailSlots] = useState<TimeSlot[]>([]);
  const [feedbackAppt, setFeedbackAppt] = useState<AppointmentItem | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const load = () => {
    setLoading(true);
    apiFetch<AppointmentItem[]>("/api/patient/appointments")
      .then(setAppointments)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!reschedAppt || !newDate) return;
    apiFetch<{ slots: TimeSlot[] }>(`/api/public/doctors/${reschedAppt.doctor_id}/slots?date=${newDate}`)
      .then((res) => setAvailSlots(res.slots))
      .catch(() => setAvailSlots([]));
  }, [reschedAppt, newDate]);

  const handleCancel = async (appt: AppointmentItem) => {
    if (!confirm(`Cancel appointment ${appt.registration_number}?`)) return;
    try {
      await apiFetch(`/api/appointments/${appt.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Cancelled by patient" }),
      });
      showToast("Appointment cancelled.", "success");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to cancel.", "error");
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedAppt || !newDate || !newSlot) return;
    try {
      await apiFetch(`/api/appointments/${reschedAppt.id}/reschedule`, {
        method: "POST",
        body: JSON.stringify({ new_date: newDate, new_time_slot: newSlot }),
      });
      showToast("Appointment rescheduled successfully.", "success");
      setReschedAppt(null);
      setNewSlot("");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Reschedule failed.", "error");
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackAppt) return;
    try {
      await apiFetch("/api/patient/feedback", {
        method: "POST",
        body: JSON.stringify({ appointment_id: feedbackAppt.id, rating, comment }),
      });
      showToast("Thank you for rating your consultation!", "success");
      setFeedbackAppt(null);
      setComment("");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not submit feedback.", "error");
    }
  };

  if (loading) return <LoadingSpinner label="Loading your appointments..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Appointments</h1>
          <p className="text-sm text-slate-500">Track queues, reschedule, cancel, book follow-ups, or rate completed visits.</p>
        </div>
        <Link href="/patient/select-problem" className="btn-primary text-sm">
          <Plus className="h-4 w-4" /> Book New Appointment
        </Link>
      </div>

      {appointments.length === 0 ? (
        <div className="card p-12 text-center text-slate-500">
          <p className="font-semibold text-slate-700 mb-3">You have no appointments yet.</p>
          <Link href="/patient/select-problem" className="btn-primary text-sm">Book Your First Appointment</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((a) => {
            const canModify = !["Completed", "Cancelled"].includes(a.status);
            return (
              <div key={a.id} className="card p-5 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold bg-blue-50 text-[#1769FF] px-2 py-0.5 rounded">
                        {a.registration_number}
                      </span>
                      <StatusBadge status={a.status} />
                      {a.queue?.token_number && a.status !== "Cancelled" && (
                        <span className="text-xs font-semibold bg-teal-50 text-[#00B8A9] px-2 py-0.5 rounded">
                          Token #{String(a.queue.token_number).padStart(2, "0")}
                        </span>
                      )}
                      {a.payment && <StatusBadge status={a.payment.status} />}
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {a.doctor_name} <span className="font-normal text-sm text-slate-500">• {a.department_name}</span>
                    </h2>
                    <p className="text-xs text-slate-600 flex flex-wrap gap-4">
                      <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-[#1769FF]" /> {a.appointment_date}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#00B8A9]" /> {a.time_slot}</span>
                      <span>Est. Wait: {a.queue?.estimated_wait_mins ?? 0} mins</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link href={`/patient/confirmation/${a.id}`} className="btn-outline text-xs py-2 px-3">
                      View Slip &amp; Queue
                    </Link>
                    {canModify && (
                      <>
                        <button
                          onClick={() => {
                            setReschedAppt(a);
                            setNewDate(a.appointment_date);
                          }}
                          className="btn-outline text-xs py-2 px-3"
                        >
                          Reschedule
                        </button>
                        <button
                          onClick={() => handleCancel(a)}
                          className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {a.status === "Completed" && (
                      <>
                        <Link
                          href={`/patient/book?doctor_id=${a.doctor_id}&department_id=${a.department_id}&parent_appointment_id=${a.id}&symptoms=${encodeURIComponent("Follow-up consultation")}`}
                          className="btn-teal text-xs py-2 px-3"
                        >
                          Book Follow-up
                        </Link>
                        {!a.has_feedback && (
                          <button
                            onClick={() => setFeedbackAppt(a)}
                            className="btn-outline text-xs py-2 px-3 text-amber-600 border-amber-200 hover:bg-amber-50"
                          >
                            <Star className="h-3.5 w-3.5" /> Rate Doctor
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5">{a.symptom_description}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      {reschedAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleReschedule} className="card p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Reschedule {reschedAppt.registration_number}</h3>
              <button type="button" onClick={() => setReschedAppt(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div>
              <label className="label-text">New Date</label>
              <input
                type="date"
                required
                min={new Date().toISOString().split("T")[0]}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Available Time Slot</label>
              <select required value={newSlot} onChange={(e) => setNewSlot(e.target.value)} className="input-field">
                <option value="">Choose slot</option>
                {availSlots.filter((s) => s.is_available).map((s) => (
                  <option key={s.time_slot} value={s.time_slot}>{s.time_slot}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setReschedAppt(null)} className="btn-outline flex-1">Cancel</button>
              <button type="submit" className="btn-primary flex-1">Confirm Reschedule</button>
            </div>
          </form>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleFeedback} className="card p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Rate {feedbackAppt.doctor_name}</h3>
              <button type="button" onClick={() => setFeedbackAppt(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="flex justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setRating(n)}
                  className="p-1 cursor-pointer"
                >
                  <Star className={`h-8 w-8 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="input-field"
              placeholder="Share your experience (optional)"
            />
            <button type="submit" className="btn-primary w-full">Submit Rating</button>
          </form>
        </div>
      )}
    </div>
  );
}
