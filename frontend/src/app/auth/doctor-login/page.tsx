"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Stethoscope } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Department, UserSummary } from "@/lib/types";

export default function DoctorLoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [reg, setReg] = useState({
    full_name: "",
    email: "",
    mobile: "",
    department_id: "",
    qualification: "",
    experience_years: 5,
    consultation_fee: 700,
    license_number: "",
    bio: "",
    password: "",
    confirm_password: "",
  });

  useEffect(() => {
    apiFetch<Department[]>("/api/public/departments").then(setDepartments).catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: UserSummary }>(
        "/api/auth/login/doctor",
        { method: "POST", body: JSON.stringify({ email, password }) }
      );
      setSession(res.access_token, res.user);
      showToast(`Welcome, ${res.user.full_name}`, "success");
      router.push("/doctor/dashboard");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Doctor login failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reg.password !== reg.confirm_password) {
      showToast("Passwords do not match.", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/register/doctor", {
        method: "POST",
        body: JSON.stringify({
          ...reg,
          department_id: Number(reg.department_id),
          experience_years: Number(reg.experience_years),
          consultation_fee: Number(reg.consultation_fee),
        }),
      });
      showToast(res.message, "success");
      setTab("login");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Registration request failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="card p-6 sm:p-8 max-w-lg w-full">
          <div className="text-center mb-6">
            <div className="h-12 w-12 rounded-2xl bg-teal-50 text-[#00B8A9] flex items-center justify-center mx-auto mb-3">
              <Stethoscope className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Doctor Portal</h1>
            <p className="text-sm text-slate-500 mt-1">
              Restricted to verified and administrator-approved medical specialists.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => setTab("login")}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
                tab === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Doctor Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab("register")}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
                tab === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Apply as Doctor
            </button>
          </div>

          {tab === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label-text">Doctor Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="doctor@mediconnect.demo"
                />
              </div>
              <div>
                <label className="label-text">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field"
                />
              </div>
              <button type="submit" disabled={loading} className="btn-teal w-full py-2.5">
                {loading ? "Signing in..." : "Sign In to Doctor Portal"}
              </button>
              <div className="bg-teal-50/70 border border-teal-100 rounded-xl p-3 text-xs text-slate-600">
                <p className="font-semibold text-teal-900 mb-0.5">Demo Specialist Credentials:</p>
                <p className="font-mono">arjun.mehta@mediconnect.demo / Doctor@123</p>
                <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                  sneha.kulkarni@mediconnect.demo / Doctor@123 (Dermatology)
                </p>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Full Name *</label>
                  <input required value={reg.full_name} onChange={(e) => setReg({ ...reg, full_name: e.target.value })} className="input-field" placeholder="Dr. Full Name" />
                </div>
                <div>
                  <label className="label-text">Department *</label>
                  <select required value={reg.department_id} onChange={(e) => setReg({ ...reg, department_id: e.target.value })} className="input-field">
                    <option value="">Select Specialty</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Email *</label>
                  <input type="email" required value={reg.email} onChange={(e) => setReg({ ...reg, email: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Mobile *</label>
                  <input required value={reg.mobile} onChange={(e) => setReg({ ...reg, mobile: e.target.value })} className="input-field" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Qualification *</label>
                  <input required value={reg.qualification} onChange={(e) => setReg({ ...reg, qualification: e.target.value })} className="input-field" placeholder="MD, DM" />
                </div>
                <div>
                  <label className="label-text">Medical License No. *</label>
                  <input required value={reg.license_number} onChange={(e) => setReg({ ...reg, license_number: e.target.value })} className="input-field" placeholder="KMC-XXXXX" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Experience (yrs)</label>
                  <input type="number" min={0} required value={reg.experience_years} onChange={(e) => setReg({ ...reg, experience_years: Number(e.target.value) })} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Fee (INR)</label>
                  <input type="number" min={0} required value={reg.consultation_fee} onChange={(e) => setReg({ ...reg, consultation_fee: Number(e.target.value) })} className="input-field" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Password *</label>
                  <input type="password" minLength={8} required value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Confirm *</label>
                  <input type="password" minLength={8} required value={reg.confirm_password} onChange={(e) => setReg({ ...reg, confirm_password: e.target.value })} className="input-field" />
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn-teal w-full py-2.5">
                {loading ? "Submitting..." : "Submit for Admin Approval"}
              </button>
            </form>
          )}

          <p className="text-center text-xs text-slate-500 mt-6 pt-4 border-t border-slate-100">
            Patient? <Link href="/auth/login" className="text-[#1769FF] font-semibold hover:underline">Go to Patient Login</Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
