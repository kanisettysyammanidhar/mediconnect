"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Calendar, IndianRupee, MapPin, Search, Star, UserCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { apiFetch } from "@/lib/api";
import type { Department, DoctorPublic, HospitalOption } from "@/lib/types";

function FindDoctorContent() {
  const searchParams = useSearchParams();
  const initialDept = searchParams.get("department_id") || "";
  const initialHospital = searchParams.get("hospital_name") || "";

  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<DoctorPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [hospitalName, setHospitalName] = useState(initialHospital);
  const [deptId, setDeptId] = useState(initialDept);
  const [sortBy, setSortBy] = useState("recommended");

  useEffect(() => {
    apiFetch<HospitalOption[]>("/api/public/hospitals").then(setHospitals).catch(() => {});
    apiFetch<Department[]>("/api/public/departments").then(setDepartments).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (hospitalName) params.set("hospital_name", hospitalName);
    if (deptId) params.set("department_id", deptId);
    if (search.trim()) params.set("search", search.trim());
    if (sortBy) params.set("sort_by", sortBy);
    apiFetch<DoctorPublic[]>(`/api/public/doctors?${params.toString()}`)
      .then(setDoctors)
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [hospitalName, deptId, search, sortBy]);

  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-2">
          Verified Medical Directory
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">Find a Specialist Doctor</h1>
        <p className="text-slate-600">
          Search and filter exclusively by verified doctors across all 13 medical departments.
        </p>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-8 grid grid-cols-1 md:grid-cols-5 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by doctor name, specialty, or qualification..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10"
          />
        </div>
        <select
          value={hospitalName}
          onChange={(e) => setHospitalName(e.target.value)}
          className="input-field"
        >
          <option value="">All Hospitals</option>
          {hospitals.map((h) => (
            <option key={h.name} value={h.name}>{h.name}</option>
          ))}
        </select>
        <select
          value={deptId}
          onChange={(e) => setDeptId(e.target.value)}
          className="input-field"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="input-field"
        >
          <option value="recommended">Recommended</option>
          <option value="rating">Highest Rated</option>
          <option value="experience">Most Experienced</option>
          <option value="fee_low">Fee: Low to High</option>
          <option value="fee_high">Fee: High to Low</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Finding specialist doctors..." />
      ) : doctors.length === 0 ? (
        <div className="card p-12 text-center text-slate-500">
          <p className="font-semibold text-slate-700 mb-1">No matching doctors found</p>
          <p className="text-sm">Try clearing filters or selecting another department.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {doctors.map((doc) => (
            <div key={doc.id} className="card p-6 flex flex-col hover:shadow-md transition-shadow">
              <div className="flex items-start gap-4 mb-4">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#1769FF] to-[#00B8A9] text-white font-bold text-lg flex items-center justify-center shrink-0">
                  {doc.full_name.replace(/^Dr\.\s*/i, "").split(" ").map((p) => p[0]).join("").slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold text-slate-900 truncate">{doc.full_name}</h2>
                  </div>
                  <p className="text-xs font-semibold text-[#1769FF]">{doc.department_name}</p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">{doc.qualification}</p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-600 mb-4 flex-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5 text-[#00B8A9]" />
                    {doc.experience_years} yrs experience
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {doc.rating_avg.toFixed(1)} ({doc.rating_count})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{doc.available_days.join(", ") || "Schedule updating"}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{doc.hospital_location}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 mb-4">
                <StatusBadge status={doc.availability_status} />
                <span className="inline-flex items-center font-bold text-slate-900 text-sm">
                  <IndianRupee className="h-3.5 w-3.5" />
                  {doc.consultation_fee}
                </span>
              </div>

              <div className="flex gap-2">
                <Link href={`/doctors/${doc.id}`} className="btn-outline text-xs py-2 flex-1">
                  View Profile
                </Link>
                <Link
                  href={`/patient/book?doctor_id=${doc.id}&department_id=${doc.department_id}`}
                  className="btn-primary text-xs py-2 flex-1"
                >
                  Book Slot
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

export default function DoctorsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <Suspense fallback={<LoadingSpinner />}>
        <FindDoctorContent />
      </Suspense>
      <Footer />
    </div>
  );
}
