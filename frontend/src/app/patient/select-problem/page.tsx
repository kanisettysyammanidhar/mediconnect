"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Building2, CheckCircle2, Info, MapPin, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { Department, HospitalOption } from "@/lib/types";

function SelectProblemContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [selectedHospital, setSelectedHospital] = useState<string>(
    searchParams.get("hospital_name") || ""
  );
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(
    searchParams.get("department_id") ? Number(searchParams.get("department_id")) : null
  );
  const [symptoms, setSymptoms] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // 1. Load hospital branches first
  useEffect(() => {
    apiFetch<HospitalOption[]>("/api/public/hospitals")
      .then((list) => {
        setHospitals(list);
        if (!searchParams.get("hospital_name") && list.length > 0) {
          setSelectedHospital(list[0].name);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Reload department doctor counts whenever the selected hospital changes
  useEffect(() => {
    if (!selectedHospital) return;
    setLoadingDepts(true);
    apiFetch<Department[]>(
      `/api/public/departments?hospital_name=${encodeURIComponent(selectedHospital)}`
    )
      .then((list) => {
        setDepartments(list);
        // Clear department selection if that department has no doctors at this hospital
        setSelectedDeptId((prev) => {
          if (!prev) return null;
          const match = list.find((d) => d.id === prev);
          return match && (match.doctor_count ?? 0) > 0 ? prev : null;
        });
      })
      .catch(() => setDepartments([]))
      .finally(() => setLoadingDepts(false));
  }, [selectedHospital]);

  const selectedDept = departments.find((d) => d.id === selectedDeptId) || null;

  const handleContinue = async () => {
    if (!selectedHospital) {
      showToast("Please select a hospital first.", "error");
      return;
    }
    if (!selectedDeptId) {
      showToast("Please select a medical department available at this hospital.", "error");
      return;
    }
    if (symptoms.trim().length < 5) {
      showToast("Please describe your symptoms (at least 5 characters).", "error");
      return;
    }

    setUploading(true);
    try {
      let uploadedRecordNote = "";
      if (file) {
        const fd = new FormData();
        fd.append("title", `Pre-visit Report - ${selectedDept?.name || "Consultation"}`);
        fd.append("record_type", "Prior Report");
        fd.append("description", symptoms.trim());
        fd.append("file", file);
        await apiFetch("/api/patient/records", { method: "POST", body: fd });
        uploadedRecordNote = "1";
        showToast("Medical report uploaded securely to your profile.", "success");
      }

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "mediconnect_booking_draft",
          JSON.stringify({
            hospital_name: selectedHospital,
            department_id: selectedDeptId,
            department_name: selectedDept?.name || "",
            symptoms: symptoms.trim(),
            has_report: Boolean(uploadedRecordNote),
          })
        );
      }

      router.push(
        `/patient/specialists?hospital_name=${encodeURIComponent(selectedHospital)}&department_id=${selectedDeptId}&symptoms=${encodeURIComponent(symptoms.trim())}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to upload report.", "error");
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading hospitals and departments..." />;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-1">
          Step 1 of 3 &bull; Hospital &amp; Health Problem Selection
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Select Hospital &amp; Health Problem
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          First choose your preferred hospital branch, then pick your medical department to see only doctors available at that hospital.
        </p>
      </div>

      {/* Step 1A: Hospital Selection */}
      <div className="card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-blue-50 text-[#1769FF] flex items-center justify-center">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">1. Choose Hospital Name *</h2>
            <p className="text-xs text-slate-500">
              Doctors and available departments below are filtered by your chosen hospital.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {hospitals.map((h) => {
            const active = selectedHospital === h.name;
            return (
              <button
                type="button"
                key={h.name}
                onClick={() => setSelectedHospital(h.name)}
                className={`text-left rounded-xl p-4 border transition-all cursor-pointer relative ${
                  active
                    ? "border-2 border-[#1769FF] bg-blue-50/50 shadow-sm"
                    : "border-slate-200 bg-white hover:border-[#1769FF]/50"
                }`}
              >
                {active && (
                  <CheckCircle2 className="h-5 w-5 text-[#1769FF] absolute top-3.5 right-3.5" />
                )}
                <p className="font-bold text-slate-900 text-sm pr-6">{h.name}</p>
                <p className="text-xs text-slate-500 flex items-start gap-1 mt-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#00B8A9]" />
                  <span>{h.address}</span>
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <span className="text-[11px] font-semibold bg-blue-50 text-[#1769FF] px-2 py-0.5 rounded-full">
                    {h.doctor_count} Doctor{h.doctor_count === 1 ? "" : "s"}
                  </span>
                  <span className="text-[11px] font-semibold bg-teal-50 text-[#00B8A9] px-2 py-0.5 rounded-full">
                    {h.department_count} Dept{h.department_count === 1 ? "" : "s"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-900">
        <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        <p>
          <strong>Important Notice:</strong> Selecting a department identifies appropriate specialist doctors at <strong>{selectedHospital}</strong>. MediConnect does not provide an automatic medical diagnosis or replace professional medical advice.
        </p>
      </div>

      {/* Step 1B: 13 Departments Grid filtered for selected hospital */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          2. Select Your Health Problem / Department at{" "}
          <span className="text-[#1769FF]">{selectedHospital}</span>
        </h2>

        {loadingDepts ? (
          <LoadingSpinner label="Checking available departments at this hospital..." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((dept) => {
              const count = dept.doctor_count ?? 0;
              const disabled = count === 0;
              const active = selectedDeptId === dept.id && !disabled;
              return (
                <button
                  type="button"
                  key={dept.id}
                  disabled={disabled}
                  onClick={() => setSelectedDeptId(dept.id)}
                  className={`text-left card p-5 transition-all relative ${
                    disabled
                      ? "opacity-55 bg-slate-50 cursor-not-allowed"
                      : active
                      ? "border-2 border-[#1769FF] bg-blue-50/40 shadow-md cursor-pointer"
                      : "hover:border-[#1769FF]/50 hover:shadow-sm cursor-pointer"
                  }`}
                >
                  {active && (
                    <CheckCircle2 className="h-5 w-5 text-[#1769FF] absolute top-4 right-4" />
                  )}
                  <div className="flex items-center gap-3 mb-2.5">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-[#1769FF] text-white"
                          : disabled
                          ? "bg-slate-200 text-slate-400"
                          : "bg-teal-50 text-[#00B8A9]"
                      }`}
                    >
                      <DepartmentIcon name={dept.icon} className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{dept.name}</h3>
                      <p
                        className={`text-[11px] font-semibold ${
                          disabled ? "text-slate-400" : "text-[#00B8A9]"
                        }`}
                      >
                        {disabled
                          ? "No doctors at this hospital"
                          : `${count} specialist${count === 1 ? "" : "s"} available`}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{dept.description}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Symptom description & report upload */}
      <div className="card p-6 space-y-5">
        <h2 className="text-lg font-bold text-slate-900">
          {selectedDept
            ? `3. Describe your symptoms for ${selectedDept.name}`
            : "3. Describe your symptoms & upload optional reports"}
        </h2>

        <div>
          <label className="label-text">Symptoms &amp; Health Problem Description *</label>
          <textarea
            rows={4}
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            className="input-field"
            placeholder="Briefly explain when the symptoms started, severity, and any relevant history..."
          />
        </div>

        <div>
          <label className="label-text">Upload Medical Report or Previous Prescription (Optional)</label>
          <label className="flex items-center justify-center gap-3 border-2 border-dashed border-slate-300 hover:border-[#1769FF] bg-slate-50 rounded-xl p-5 cursor-pointer transition-colors">
            <Upload className="h-5 w-5 text-[#1769FF]" />
            <span className="text-sm text-slate-700 font-medium">
              {file ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)` : "Click to upload PDF, PNG, JPG, DOC (Max 10 MB)"}
            </span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={uploading || !selectedHospital || !selectedDeptId}
            onClick={handleContinue}
            className="btn-primary px-6 py-3"
          >
            {uploading ? "Saving..." : "View Doctors at Selected Hospital"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SelectProblemPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <SelectProblemContent />
    </Suspense>
  );
}
