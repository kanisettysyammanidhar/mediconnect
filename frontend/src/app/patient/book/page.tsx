"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  ShieldCheck,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { AppointmentItem, DoctorPublic, TimeSlot } from "@/lib/types";

function BookAppointmentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const doctorIdParam = searchParams.get("doctor_id") || "";
  const deptIdParam = searchParams.get("department_id") || "";
  const dateParam = searchParams.get("date") || "";
  const symptomsParam = searchParams.get("symptoms") || "";
  const parentApptParam = searchParams.get("parent_appointment_id");

  const [doctor, setDoctor] = useState<DoctorPublic | null>(null);
  const [dates, setDates] = useState<{ date: string; day_name: string; available_slots: number }[]>([]);
  const [selectedDate, setSelectedDate] = useState(dateParam);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [symptoms, setSymptoms] = useState(symptomsParam);
  const [paymentMethod, setPaymentMethod] = useState<"pay_at_hospital" | "razorpay">("pay_at_hospital");
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!symptoms && typeof window !== "undefined") {
      try {
        const draft = JSON.parse(window.sessionStorage.getItem("mediconnect_booking_draft") || "{}");
        if (draft.symptoms) setSymptoms(draft.symptoms);
      } catch {
        // ignore
      }
    }
  }, [symptoms]);

  useEffect(() => {
    if (!doctorIdParam) {
      setLoading(false);
      return;
    }
    Promise.all([
      apiFetch<DoctorPublic>(`/api/public/doctors/${doctorIdParam}`),
      apiFetch<{ date: string; day_name: string; available_slots: number }[]>(
        `/api/public/doctors/${doctorIdParam}/available-dates?days_ahead=14`
      ),
    ])
      .then(([doc, availDates]) => {
        setDoctor(doc);
        setDates(availDates);
        if (!dateParam && availDates.length > 0) {
          const firstOpen = availDates.find((d) => d.available_slots > 0) || availDates[0];
          setSelectedDate(firstOpen.date);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [doctorIdParam, dateParam]);

  useEffect(() => {
    if (!doctorIdParam || !selectedDate) return;
    setLoadingSlots(true);
    setSelectedSlot("");
    apiFetch<{ slots: TimeSlot[] }>(`/api/public/doctors/${doctorIdParam}/slots?date=${selectedDate}`)
      .then((res) => setSlots(res.slots))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [doctorIdParam, selectedDate]);

  const handleConfirm = async () => {
    if (!doctor) return;
    if (!selectedDate || !selectedSlot) {
      showToast("Please select a consultation date and time slot.", "error");
      return;
    }
    if (symptoms.trim().length < 5) {
      showToast("Please enter a short description of your health problem.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const appt = await apiFetch<AppointmentItem>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          doctor_id: doctor.id,
          department_id: Number(deptIdParam) || doctor.department_id,
          hospital_name: doctor.hospital_name || searchParams.get("hospital_name") || undefined,
          symptom_description: symptoms.trim(),
          appointment_date: selectedDate,
          time_slot: selectedSlot,
          payment_method: paymentMethod,
          parent_appointment_id: parentApptParam ? Number(parentApptParam) : null,
        }),
      });

      // Handle online payment (Razorpay order & sandbox demo verification)
      if (paymentMethod === "razorpay") {
        const order = await apiFetch<{
          payment_id: number;
          order_id: string;
          mode: string;
        }>("/api/appointments/payments/create-order", {
          method: "POST",
          body: JSON.stringify({ appointment_id: appt.id }),
        });

        if (order.mode === "sandbox_demo") {
          await apiFetch("/api/appointments/payments/verify", {
            method: "POST",
            body: JSON.stringify({
              payment_id: order.payment_id,
              razorpay_order_id: order.order_id,
              razorpay_payment_id: `pay_demo_${Date.now()}`,
              razorpay_signature: `sig_demo_${order.order_id}`,
            }),
          });
          showToast("Online payment (Sandbox Demo) verified & appointment confirmed!", "success");
        }
      } else {
        showToast(`Appointment confirmed! Reg No: ${appt.registration_number}`, "success");
      }

      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("mediconnect_booking_draft");
      }
      router.push(`/patient/confirmation/${appt.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Booking failed.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading doctor schedule..." />;

  if (!doctor) {
    return (
      <div className="card p-10 text-center space-y-4">
        <p className="font-medium text-slate-700">No specialist selected yet.</p>
        <Link href="/patient/select-problem" className="btn-primary">
          Start Appointment Booking
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/patient/specialists?department_id=${doctor.department_id}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#1769FF] mb-2"
        >
          <ArrowLeft className="h-4 w-4" /> Choose Another Specialist
        </Link>
        <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-1">
          Step 3 of 3 &bull; Date, Time Slot &amp; Confirmation
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Book Your Appointment</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Date Picker */}
          <div className="card p-6">
            <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#1769FF]" />
              1. Select Available Date
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
              {dates.map((d) => {
                const active = selectedDate === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDate(d.date)}
                    className={`rounded-xl border p-3 text-center transition-all cursor-pointer ${
                      active
                        ? "border-[#1769FF] bg-[#1769FF] text-white shadow-sm"
                        : "border-slate-200 hover:border-[#1769FF] bg-white text-slate-800"
                    }`}
                  >
                    <p className={`text-[11px] font-semibold ${active ? "text-blue-100" : "text-slate-500"}`}>
                      {d.day_name.slice(0, 3)}
                    </p>
                    <p className="text-sm font-bold my-0.5">{d.date.slice(5)}</p>
                    <p className={`text-[11px] font-medium ${active ? "text-teal-100" : "text-[#00B8A9]"}`}>
                      {d.available_slots} open
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slot Picker */}
          <div className="card p-6">
            <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#00B8A9]" />
              2. Select Consultation Time Slot
            </h2>
            {loadingSlots ? (
              <LoadingSpinner label="Checking available slots..." />
            ) : slots.length === 0 ? (
              <p className="text-sm text-slate-500">No slots scheduled on this date.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                {slots.map((slot) => {
                  const selected = selectedSlot === slot.time_slot;
                  return (
                    <button
                      key={slot.time_slot}
                      type="button"
                      disabled={!slot.is_available}
                      onClick={() => setSelectedSlot(slot.time_slot)}
                      className={`py-2.5 px-2 rounded-xl text-sm font-semibold border transition-all ${
                        !slot.is_available
                          ? "bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed"
                          : selected
                          ? "bg-[#00B8A9] border-[#00B8A9] text-white shadow-sm cursor-pointer"
                          : "bg-white border-slate-200 text-slate-700 hover:border-[#00B8A9] cursor-pointer"
                      }`}
                    >
                      {slot.time_slot}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-slate-400 mt-4">
              Greyed slots are already reserved or past. Double-booking is blocked at the database level.
            </p>
          </div>

          {/* Symptoms */}
          <div className="card p-6 space-y-4">
            <h2 className="font-bold text-slate-900">3. Health Problem Summary</h2>
            <textarea
              rows={3}
              required
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              className="input-field"
              placeholder="Briefly describe your symptoms for the doctor..."
            />

            <div className="pt-2">
              <p className="label-text mb-2 flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-[#1769FF]" />
                Payment Option
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("pay_at_hospital")}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    paymentMethod === "pay_at_hospital"
                      ? "border-[#1769FF] bg-blue-50/50"
                      : "border-slate-200"
                  }`}
                >
                  <p className="font-semibold text-sm text-slate-900">Pay at Hospital Desk</p>
                  <p className="text-xs text-slate-500">Confirm booking now &amp; pay during check-in</p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("razorpay")}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    paymentMethod === "razorpay"
                      ? "border-[#00B8A9] bg-teal-50/50"
                      : "border-slate-200"
                  }`}
                >
                  <p className="font-semibold text-sm text-slate-900">Pay Online (Razorpay)</p>
                  <p className="text-xs text-slate-500">Instant digital receipt (Sandbox Demo ready)</p>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4">
          <div className="card p-6 sticky top-20 space-y-4">
            <h2 className="font-bold text-slate-900 text-lg border-b border-slate-100 pb-3">
              Appointment Summary
            </h2>
            <div>
              <p className="text-xs text-slate-500">Hospital</p>
              <p className="font-semibold text-slate-900 text-sm">
                {doctor.hospital_name || searchParams.get("hospital_name") || "MediConnect Hospital"}
              </p>
              <p className="text-xs text-slate-500">{doctor.hospital_location}</p>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-500">Doctor</p>
              <p className="font-bold text-slate-900">{doctor.full_name}</p>
              <p className="text-xs font-semibold text-[#1769FF]">{doctor.department_name}</p>
              <p className="text-xs text-slate-500">{doctor.qualification}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 rounded-xl p-3">
              <div>
                <p className="text-xs text-slate-500">Date</p>
                <p className="font-semibold text-slate-900">{selectedDate || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Time Slot</p>
                <p className="font-semibold text-slate-900">{selectedSlot || "—"}</p>
              </div>
            </div>
            <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-100">
              <span className="text-slate-600">Consultation Fee</span>
              <span className="text-xl font-bold text-slate-900 inline-flex items-center">
                <IndianRupee className="h-4 w-4" />
                {doctor.consultation_fee}
              </span>
            </div>
            <button
              type="button"
              disabled={submitting || !selectedSlot}
              onClick={handleConfirm}
              className="btn-primary w-full py-3"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? "Confirming..." : "Confirm Appointment"}
            </button>
            <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#00B8A9] shrink-0 mt-0.5" />
              Your appointment details are securely transferred ONLY to {doctor.full_name} and authorized hospital staff.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BookAppointmentPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <BookAppointmentContent />
    </Suspense>
  );
}
