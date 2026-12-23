"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { apiFetch } from "@/lib/api";
import type { Department } from "@/lib/types";

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<Department[]>("/api/public/departments")
      .then(setDepartments)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-2">
            Hospital Specialties
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-3">
            Medical Departments
          </h1>
          <p className="text-slate-600">
            Browse all {departments.length || 13} medical departments at MediConnect and view verified specialists in each field.
          </p>
        </div>

        <div className="mb-8 rounded-xl border border-blue-200 bg-blue-50 p-4 flex items-start gap-3 text-sm text-blue-900">
          <Info className="h-5 w-5 text-[#1769FF] shrink-0 mt-0.5" />
          <p>
            Selecting a department helps match you with qualified specialists. MediConnect does not provide an automated medical diagnosis or replace professional medical advice.
          </p>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading medical departments..." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {departments.map((dept) => (
              <div key={dept.id} className="card p-6 flex flex-col hover:shadow-md hover:border-[#1769FF] transition-all">
                <div className="flex items-start justify-between mb-4">
                  <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-blue-50 to-teal-50 text-[#1769FF] flex items-center justify-center">
                    <DepartmentIcon name={dept.icon} className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
                    {dept.doctor_count ?? 0} Doctor{dept.doctor_count === 1 ? "" : "s"}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">{dept.name}</h2>
                <p className="text-sm text-slate-600 mb-3 flex-1">{dept.description}</p>
                {dept.common_symptoms && (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-2.5 mb-4">
                    <strong className="text-slate-700">Common concerns:</strong> {dept.common_symptoms}
                  </p>
                )}
                <div className="flex gap-2">
                  <Link
                    href={`/doctors?department_id=${dept.id}`}
                    className="btn-primary text-sm flex-1 py-2"
                  >
                    View Specialists
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={`/patient/select-problem?department_id=${dept.id}`}
                    className="btn-outline text-sm py-2 px-3"
                  >
                    Book
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
