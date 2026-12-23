"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, Clock, IndianRupee, MapPin, Star, UserCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { apiFetch } from "@/lib/api";
import type { DoctorPublic } from "@/lib/types";

export default function DoctorDetailPage() {
  const params = useParams<{ id: string }>();
  const [doctor, setDoctor] = useState<DoctorPublic | null>(null);
  const [dates, setDates] = useState<{ date: string; day_name: string; available_slots: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params.id) return;
    Promise.all([
      apiFetch<DoctorPublic>(`/api/public/doctors/${params.id}`),
      apiFetch<{ date: string; day_name: string; available_slots: number }[]>(
        `/api/public/doctors/${params.id}/available-dates?days_ahead=14`
      ),
    ])
      .then(([doc, availDates]) => {
        setDoctor(doc);
        setDates(availDates);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.id]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        <Link href="/doctors" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#1769FF] mb-6">
          <ArrowLeft className="h-4 w-4" />
          Back to Find a Doctor
        </Link>

        {loading ? (
          <LoadingSpinner label="Loading doctor profile..." />
        ) : !doctor ? (
          <div className="card p-10 text-center text-slate-600">Doctor not found.</div>
        ) : (
          <div className="space-y-6">
            <div className="card p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
              <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-[#1769FF] to-[#00B8A9] text-white font-bold text-3xl flex items-center justify-center shrink-0">
                {doctor.full_name.replace(/^Dr\.\s*/i, "").split(" ").map((p) => p[0]).join("").slice(0, 2)}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{doctor.full_name}</h1>
                  <StatusBadge status={doctor.availability_status} />
                </div>
                <p className="text-[#1769FF] font-semibold">{doctor.department_name} &middot; {doctor.qualification}</p>
                <p className="text-sm text-slate-600">{doctor.bio}</p>
                <div className="flex flex-wrap gap-4 pt-2 text-sm text-slate-700">
                  <span className="inline-flex items-center gap-1.5"><UserCheck className="h-4 w-4 text-[#00B8A9]" /> {doctor.experience_years} Years Exp.</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-[#1769FF]" /> ~{doctor.avg_consultation_minutes} mins/visit</span>
                  <span className="inline-flex items-center gap-1.5"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {doctor.rating_avg.toFixed(1)} ({doctor.rating_count} reviews)</span>
                  <span className="inline-flex items-center gap-1.5 font-bold"><IndianRupee className="h-4 w-4" />{doctor.consultation_fee}</span>
                </div>
                <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-1">
                  <MapPin className="h-3.5 w-3.5 text-[#1769FF]" /> {doctor.hospital_location}
                </p>
              </div>
              <div className="sm:self-center w-full sm:w-auto">
                <Link
                  href={`/patient/book?doctor_id=${doctor.id}&department_id=${doctor.department_id}`}
                  className="btn-primary w-full sm:w-auto"
                >
                  Book Appointment
                </Link>
              </div>
            </div>

            <div className="card p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#1769FF]" />
                Upcoming Availability Calendar (Next 14 Days)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
                {dates.map((d) => (
                  <Link
                    key={d.date}
                    href={`/patient/book?doctor_id=${doctor.id}&department_id=${doctor.department_id}&date=${d.date}`}
                    className="rounded-xl border border-slate-200 hover:border-[#1769FF] hover:bg-blue-50/40 p-3 text-center transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-500">{d.day_name.slice(0, 3)}</p>
                    <p className="text-sm font-bold text-slate-900 my-0.5">{d.date.slice(5)}</p>
                    <p className="text-[11px] font-semibold text-[#00B8A9]">{d.available_slots} free</p>
                  </Link>
                ))}
              </div>
            </div>

            {doctor.reviews && doctor.reviews.length > 0 && (
              <div className="card p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-4">Recent Patient Feedback</h2>
                <div className="space-y-3">
                  {doctor.reviews.map((r) => (
                    <div key={r.id} className="border-b border-slate-100 last:border-0 pb-3 last:pb-0">
                      <div className="flex items-center gap-1 text-amber-500 text-sm mb-1">
                        {Array.from({ length: r.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-amber-400" />
                        ))}
                        <span className="text-xs text-slate-400 ml-2">
                          {new Date(r.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {r.comment && <p className="text-sm text-slate-600">{r.comment}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
