"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, HeartPulse, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { UserSummary } from "@/lib/types";

interface RegisterResponse {
  access_token: string;
  user: UserSummary;
  verification_code_demo?: string;
  message: string;
}

export default function PatientRegisterPage() {
  const router = useRouter();
  const { setSession, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    mobile: "",
    date_of_birth: "",
    gender: "Male",
    blood_group: "",
    address: "",
    password: "",
    confirm_password: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [registeredInfo, setRegisteredInfo] = useState<{
    email: string;
    patientCode: string;
    demoCode: string;
  } | null>(null);
  const [verifCode, setVerifCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm_password) {
      showToast("Passwords do not match.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<RegisterResponse>("/api/auth/register/patient", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          blood_group: form.blood_group || null,
        }),
      });
      setSession(res.access_token, res.user);
      showToast(res.message, "success");
      setRegisteredInfo({
        email: res.user.email,
        patientCode: res.user.patient_code || "",
        demoCode: res.verification_code_demo || "",
      });
      setVerifCode(res.verification_code_demo || "");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Registration failed.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeredInfo) return;
    setVerifying(true);
    try {
      await apiFetch("/api/auth/verify", {
        method: "POST",
        body: JSON.stringify({ email: registeredInfo.email, verification_code: verifCode }),
      });
      await refreshUser();
      showToast("Account verified! Redirecting to your dashboard.", "success");
      router.push("/patient/dashboard");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Verification failed.", "error");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-2xl mx-auto px-4 py-12 w-full">
        {registeredInfo ? (
          <div className="card p-8 text-center space-y-5">
            <div className="h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Registration Successful!</h1>
            <p className="text-slate-600 text-sm">
              Your unique Patient ID has been generated:
            </p>
            <div className="inline-block bg-blue-50 border border-blue-200 text-[#1769FF] font-mono text-2xl font-bold px-6 py-3 rounded-xl">
              {registeredInfo.patientCode}
            </div>
            <form onSubmit={handleVerify} className="max-w-sm mx-auto space-y-3 text-left pt-2">
              <label className="label-text">Verify Email / Mobile (Code sent: <span className="font-mono text-[#00B8A9]">{registeredInfo.demoCode}</span>)</label>
              <input
                value={verifCode}
                onChange={(e) => setVerifCode(e.target.value)}
                required
                className="input-field font-mono text-center tracking-widest"
                placeholder="6-digit code"
              />
              <button type="submit" disabled={verifying} className="btn-teal w-full">
                {verifying ? "Verifying..." : "Verify & Continue to Dashboard"}
              </button>
              <button
                type="button"
                onClick={() => router.push("/patient/dashboard")}
                className="btn-outline w-full text-sm"
              >
                Skip for Now &amp; Go to Dashboard
              </button>
            </form>
          </div>
        ) : (
          <div className="card p-6 sm:p-8">
            <div className="text-center mb-8">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#1769FF] to-[#00B8A9] flex items-center justify-center mx-auto mb-3">
                <HeartPulse className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900">Patient Registration</h1>
              <p className="text-sm text-slate-500 mt-1">
                Create your personal MediConnect account to book appointments online.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Full Name *</label>
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="input-field"
                    placeholder="e.g. Aarav Sharma"
                  />
                </div>
                <div>
                  <label className="label-text">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-field"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Mobile Number *</label>
                  <input
                    required
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="input-field"
                    placeholder="+919876543210"
                  />
                </div>
                <div>
                  <label className="label-text">Date of Birth *</label>
                  <input
                    type="date"
                    required
                    max={new Date().toISOString().split("T")[0]}
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Gender *</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="input-field"
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                    <option>Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Blood Group (Optional)</label>
                  <select
                    value={form.blood_group}
                    onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Select (Optional)</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label-text">Residential Address *</label>
                <textarea
                  required
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="input-field"
                  placeholder="House no., street, city, pincode"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="input-field"
                    placeholder="Minimum 8 characters"
                  />
                </div>
                <div>
                  <label className="label-text">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.confirm_password}
                    onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                    className="input-field"
                    placeholder="Re-enter password"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
                {submitting ? "Creating Patient Account..." : "Create Patient Account"}
              </button>

              <p className="text-xs text-slate-500 flex items-center justify-center gap-1.5 pt-2">
                <ShieldCheck className="h-3.5 w-3.5 text-[#00B8A9]" />
                Your password is encrypted with bcrypt and your records stay private.
              </p>
            </form>

            <p className="text-center text-sm text-slate-600 mt-6 pt-5 border-t border-slate-100">
              Already have a patient account?{" "}
              <Link href="/auth/login" className="text-[#1769FF] font-semibold hover:underline">
                Sign in here
              </Link>
            </p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
