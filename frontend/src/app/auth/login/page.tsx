"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, User } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { UserSummary } from "@/lib/types";

export default function PatientLoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<"login" | "forgot" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [demoToken, setDemoToken] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: UserSummary }>(
        "/api/auth/login/patient",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        }
      );
      setSession(res.access_token, res.user);
      showToast(`Welcome back, ${res.user.full_name}!`, "success");
      router.push("/patient/dashboard");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Login failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; reset_token_demo?: string }>(
        "/api/auth/forgot-password",
        { method: "POST", body: JSON.stringify({ email }) }
      );
      showToast(res.message, "info");
      if (res.reset_token_demo) {
        setDemoToken(res.reset_token_demo);
        setResetToken(res.reset_token_demo);
      }
      setMode("reset");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Request failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, reset_token: resetToken, new_password: newPassword }),
      });
      showToast(res.message, "success");
      setMode("login");
      setPassword("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Reset failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="card p-6 sm:p-8 max-w-md w-full">
          <div className="text-center mb-6">
            <div className="h-12 w-12 rounded-2xl bg-blue-50 text-[#1769FF] flex items-center justify-center mx-auto mb-3">
              {mode === "login" ? <User className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === "login"
                ? "Patient Portal Login"
                : mode === "forgot"
                ? "Forgot Password"
                : "Reset Password"}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {mode === "login"
                ? "Access your appointments, queue tokens & prescriptions."
                : "Securely recover access to your patient account."}
            </p>
          </div>

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label-text">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="patient@example.com"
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
                  placeholder="Enter password"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="text-xs font-semibold text-[#1769FF] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? "Signing in..." : "Sign In to Patient Portal"}
              </button>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-700 mb-0.5">Demo Patient Credentials:</p>
                <p className="font-mono">patient@mediconnect.demo / Patient@123</p>
              </div>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <label className="label-text">Registered Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="you@example.com"
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? "Sending code..." : "Send Reset Code"}
              </button>
              <button type="button" onClick={() => setMode("login")} className="btn-outline w-full text-sm">
                Back to Login
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              {demoToken && (
                <p className="text-xs bg-teal-50 border border-teal-200 text-teal-800 rounded-lg p-2.5">
                  Demo Reset Code: <strong className="font-mono">{demoToken}</strong>
                </p>
              )}
              <div>
                <label className="label-text">Reset Code</label>
                <input
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="input-field font-mono"
                />
              </div>
              <div>
                <label className="label-text">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field"
                />
              </div>
              <button type="submit" disabled={loading} className="btn-teal w-full">
                {loading ? "Updating..." : "Reset Password"}
              </button>
              <button type="button" onClick={() => setMode("login")} className="btn-outline w-full text-sm">
                Back to Login
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-2 text-sm text-slate-600">
            <p>
              New patient?{" "}
              <Link href="/auth/register" className="text-[#1769FF] font-semibold hover:underline">
                Register here
              </Link>
            </p>
            <p className="text-xs text-slate-400">
              Are you a <Link href="/auth/doctor-login" className="text-[#00B8A9] hover:underline">Doctor</Link> or{" "}
              <Link href="/auth/admin-login" className="text-slate-600 hover:underline">Administrator</Link>?
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
