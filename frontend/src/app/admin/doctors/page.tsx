"use client";

import React, { useEffect, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { Department } from "@/lib/types";

interface AdminDoctorRow {
  id: number;
  doctor_code: string;
  full_name: string;
  email: string;
  mobile: string;
  department_id: number;
  department_name: string;
  qualification: string;
  experience_years: number;
  consultation_fee: number;
  availability_status: string;
  is_approved: boolean;
  is_active: boolean;
}

export default function AdminDoctorsPage() {
  const { showToast } = useToast();
  const [doctors, setDoctors] = useState<AdminDoctorRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    mobile: "",
    password: "",
    department_id: "",
    qualification: "",
    experience_years: 5,
    consultation_fee: 700,
    license_number: "",
  });

  const load = () => {
    setLoading(true);
    Promise.all([
      apiFetch<AdminDoctorRow[]>("/api/admin/doctors"),
      apiFetch<Department[]>("/api/admin/departments"),
    ])
      .then(([docs, depts]) => {
        setDoctors(docs);
        setDepartments(depts);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updateDoctor = async (id: number, payload: Record<string, unknown>, msg: string) => {
    try {
      await apiFetch(`/api/admin/doctors/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      showToast(msg, "success");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/doctors", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          department_id: Number(form.department_id),
          experience_years: Number(form.experience_years),
          consultation_fee: Number(form.consultation_fee),
          is_approved: true,
        }),
      });
      showToast("Doctor added and activated.", "success");
      setShowAdd(false);
      setForm({ full_name: "", email: "", mobile: "", password: "", department_id: "", qualification: "", experience_years: 5, consultation_fee: 700, license_number: "" });
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add doctor.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctor Management</h1>
          <p className="text-sm text-slate-500">Approve registrations, add doctors, assign departments, and control access.</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary text-sm">
          <Plus className="h-4 w-4" /> Add New Doctor
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Fee / Exp</th>
                  <th className="py-3 px-4">Approval</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((d) => (
                  <tr key={d.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{d.full_name}</p>
                      <p className="text-xs text-slate-500 font-mono">{d.doctor_code} &bull; {d.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#1769FF]">{d.department_name}</td>
                    <td className="py-3 px-4 text-xs">INR {d.consultation_fee} &bull; {d.experience_years} yrs</td>
                    <td className="py-3 px-4">
                      {d.is_approved ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">Verified</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">Pending</span>
                      )}
                    </td>
                    <td className="py-3 px-4"><StatusBadge status={d.availability_status} /></td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {!d.is_approved && (
                          <button
                            onClick={() => updateDoctor(d.id, { is_approved: true }, "Doctor approved!")}
                            className="btn-teal text-xs py-1 px-2.5"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        <button
                          onClick={() =>
                            updateDoctor(
                              d.id,
                              { is_active: !d.is_active },
                              `Doctor ${!d.is_active ? "activated" : "deactivated"}.`
                            )
                          }
                          className="btn-outline text-xs py-1 px-2.5"
                        >
                          {d.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleAdd} className="card p-6 max-w-lg w-full space-y-3.5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-bold text-slate-900 text-lg">Add Specialist Doctor</h3>
              <button type="button" onClick={() => setShowAdd(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Full Name (Dr. ...)" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-field" />
              <select required value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} className="input-field">
                <option value="">Select Department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
              <input required placeholder="Mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="input-field" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="input-field" />
              <input required placeholder="License No." value={form.license_number} onChange={(e) => setForm({ ...form, license_number: e.target.value })} className="input-field" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input type="number" required placeholder="Exp yrs" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: Number(e.target.value) })} className="input-field" />
              <input type="number" required placeholder="Fee INR" value={form.consultation_fee} onChange={(e) => setForm({ ...form, consultation_fee: Number(e.target.value) })} className="input-field" />
              <input type="password" minLength={8} required placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-field" />
            </div>
            <button type="submit" className="btn-primary w-full mt-2">Create Doctor Account</button>
          </form>
        </div>
      )}
    </div>
  );
}
