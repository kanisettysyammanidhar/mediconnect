"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { Department } from "@/lib/types";

export default function AdminDepartmentsPage() {
  const { showToast } = useToast();
  const [depts, setDepts] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [symptoms, setSymptoms] = useState("");

  const load = () => {
    setLoading(true);
    apiFetch<Department[]>("/api/admin/departments")
      .then(setDepts)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/departments", {
        method: "POST",
        body: JSON.stringify({ name, description, common_symptoms: symptoms, icon: "Stethoscope" }),
      });
      showToast("Department created.", "success");
      setName("");
      setDescription("");
      setSymptoms("");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Department Management</h1>
        <p className="text-sm text-slate-500">Manage hospital specialties and doctor assignments.</p>
      </div>

      <form onSubmit={handleAdd} className="card p-5 space-y-3">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-[#1769FF]" /> Add Department
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Department Name" className="input-field" />
          <input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description" className="input-field" />
          <input value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="Common symptoms" className="input-field" />
        </div>
        <button type="submit" className="btn-primary text-xs py-2 px-4">Add Department</button>
      </form>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {depts.map((d) => (
            <div key={d.id} className="card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="h-10 w-10 rounded-xl bg-teal-50 text-[#00B8A9] flex items-center justify-center">
                  <DepartmentIcon name={d.icon} className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold bg-blue-50 text-[#1769FF] px-2.5 py-0.5 rounded-full">
                  {d.doctor_count ?? 0} doctors
                </span>
              </div>
              <h3 className="font-bold text-slate-900">{d.name}</h3>
              <p className="text-xs text-slate-600">{d.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
