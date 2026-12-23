"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { UserSummary } from "@/lib/types";

export default function AdminLoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: UserSummary }>(
        "/api/auth/login/admin",
        { method: "POST", body: JSON.stringify({ email, password }) }
      );
      setSession(res.access_token, res.user);
      showToast("Administrator session started.", "success");
      router.push("/admin/dashboard");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Admin login failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="card p-6 sm:p-8 max-w-md w-full border-t-4 border-t-slate-800">
          <div className="text-center mb-6">
            <div className="h-12 w-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-3">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Administrator Portal</h1>
            <p className="text-sm text-slate-500 mt-1">
              Authorized hospital operations &amp; compliance access only.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="label-text">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="admin@mediconnect.demo"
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
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold transition-colors cursor-pointer"
            >
              {loading ? "Authenticating..." : "Sign In as Administrator"}
            </button>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600">
              <p className="font-semibold text-slate-800 mb-0.5">Demo Administrator Credentials:</p>
              <p className="font-mono">admin@mediconnect.demo / Admin@123</p>
            </div>
          </form>

          <p className="text-center text-xs text-slate-500 mt-6 pt-4 border-t border-slate-100">
            All administrative actions are recorded in the security audit log.{" "}
            <Link href="/" className="text-[#1769FF] hover:underline">Home</Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
