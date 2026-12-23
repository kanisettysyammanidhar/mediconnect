"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Building2, Calendar, IndianRupee, MapPin, Star, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { Department, DoctorPublic } from "@/lib/types";

function SpecialistsContent() {
  const searchParams = useSearchParams();
  const deptId = searchParams.get("department_id") || "";
  const hospitalName = searchParams.get("hospital_name") || "";
  const symptoms = searchParams.get("symptoms") || "";

  const [doctors, setDoctors] = useState<DoctorPublic[]>([]);
  const [department, setDepartment] = useState<Department | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!deptId) {
      setLoading(false);
      return;
    }
    const qs = new URLSearchParams({ department_id: deptId, sort_by: "recommended" });
    if (hospitalName) qs.set("hospital_name", hospitalName);
    Promise.all([
      apiFetch<DoctorPublic[]>(`/api/public/doctors?${qs.toString()}`),
      apiFetch<Department[]>("/api/public/departments"),
    ])
      .then(([docs, depts]) => {
        setDoctors(docs);
        setDepartment(depts.find((d) => String(d.id) === String(deptId)) || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [deptId, hospitalName]);

  if (loading) return <LoadingSpinner label="Finding matching specialists..." />;

  if (!deptId) {
    return (
      <div className="card p-10 text-center space-y-4">
        <p className="text-slate-700 font-medium">Please select your health problem and department first.</p>
        <Link href="/patient/select-problem" className="btn-primary">
          Select Health Problem
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={
            hospitalName
              ? `/patient/select-problem?hospital_name=${encodeURIComponent(hospitalName)}&department_id=${deptId}`
              : "/patient/select-problem"
          }
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-[#1769FF] mb-2"
        >
          <ArrowLeft className="h-4 w-4" /> Change Hospital or Department
        </Link>
        <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-1">
          Step 2 of 3 &bull; Specialist Selection
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          {department ? `${department.name} Specialists` : "Recommended Specialists"}
        </h1>
        <p className="text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-1.5">
          <span>
            Showing <strong>only</strong> verified {department?.name || "matching"} doctors
          </span>
          {hospitalName && (
            <span className="inline-flex items-center gap-1 bg-blue-50 text-[#1769FF] font-semibold px-2.5 py-0.5 rounded-full text-xs">
              <Building2 className="h-3.5 w-3.5" />
              {hospitalName}
            </span>
          )}
        </p>
      </div>

      {doctors.length === 0 ? (
        <div className="card p-10 text-center space-y-3 text-slate-600">
          <p>
            No active doctors are currently available for {department?.name || "this department"}
            {hospitalName ? ` at ${hospitalName}` : ""}.
          </p>
          <Link href="/patient/select-problem" className="btn-outline text-sm inline-flex">
            Choose Another Hospital or Department
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {doctors.map((doc, idx) => (
            <div key={doc.id} className="card p-6 flex flex-col relative">
              {idx === 0 && (
                <span className="absolute top-4 right-4 text-[11px] font-bold bg-teal-50 text-[#00B8A9] border border-teal-200 px-2.5 py-0.5 rounded-full">
                  Recommended Match
                </span>
              )}
              <div className="flex items-start gap-4 mb-4">
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#1769FF] to-[#00B8A9] text-white font-bold text-xl flex items-center justify-center shrink-0">
                  {doc.full_name.replace(/^Dr\.\s*/i, "").split(" ").map((p) => p[0]).join("").slice(0, 2)}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{doc.full_name}</h2>
                  <p className="text-sm font-semibold text-[#1769FF]">{doc.department_name}</p>
                  <p className="text-xs text-slate-500">{doc.qualification}</p>
                </div>
              </div>

              {doc.bio && <p className="text-sm text-slate-600 mb-4 flex-1">{doc.bio}</p>}

              <div className="space-y-2 text-xs text-slate-600 mb-4 bg-slate-50 rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1"><UserCheck className="h-3.5 w-3.5 text-[#00B8A9]" /> {doc.experience_years} yrs experience</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {doc.rating_avg.toFixed(1)} ({doc.rating_count})</span>
                </div>
                <div className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-slate-400" /> {doc.available_days.join(", ")}</div>
                <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-slate-400" /> {doc.hospital_location}</div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2.5">
                  <StatusBadge status={doc.availability_status} />
                  <span className="font-bold text-slate-900 inline-flex items-center text-sm">
                    <IndianRupee className="h-3.5 w-3.5" />{doc.consultation_fee}
                  </span>
                </div>
                <Link
                  href={`/patient/book?doctor_id=${doc.id}&department_id=${doc.department_id}&hospital_name=${encodeURIComponent(doc.hospital_name || hospitalName)}&symptoms=${encodeURIComponent(symptoms)}`}
                  className="btn-primary text-sm py-2 px-4"
                >
                  Select Doctor
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SpecialistsPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <SpecialistsContent />
    </Suspense>
  );
}
