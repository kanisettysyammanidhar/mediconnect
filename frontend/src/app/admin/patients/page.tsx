"use client";

import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";

interface AdminPatientRow {
  id: number;
  patient_code: string;
  full_name: string;
  email: string;
  mobile: string;
  gender: string;
  blood_group: string | null;
  is_active: boolean;
  is_verified: boolean;
  appointments_count: number;
}

export default function AdminPatientsPage() {
  const { showToast } = useToast();
  const [patients, setPatients] = useState<AdminPatientRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = (term = search) => {
    setLoading(true);
    const qs = term.trim() ? `?search=${encodeURIComponent(term.trim())}` : "";
    apiFetch<AdminPatientRow[]>(`/api/admin/patients${qs}`)
      .then(setPatients)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleActive = async (p: AdminPatientRow) => {
    try {
      await apiFetch(`/api/admin/patients/${p.id}/status?is_active=${!p.is_active}`, { method: "PATCH" });
      showToast(`Patient account ${!p.is_active ? "activated" : "deactivated"}.`, "success");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Management</h1>
          <p className="text-sm text-slate-500">Search registered patients and manage account status.</p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); load(search); }} className="flex gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, email, or PAT ID..."
              className="input-field pl-9 py-2 text-sm"
            />
          </div>
          <button type="submit" className="btn-primary text-xs py-2 px-4">Search</button>
        </form>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Patient ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Gender / Blood</th>
                  <th className="py-3 px-4">Visits</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#1769FF]">{p.patient_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{p.full_name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{p.email}<br />{p.mobile}</td>
                    <td className="py-3 px-4 text-xs">{p.gender} {p.blood_group ? `• ${p.blood_group}` : ""}</td>
                    <td className="py-3 px-4 font-semibold">{p.appointments_count}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${p.is_active ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                        {p.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button onClick={() => toggleActive(p)} className="btn-outline text-xs py-1 px-2.5">
                        {p.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
