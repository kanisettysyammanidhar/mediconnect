"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  FileText,
  Lock,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { apiFetch } from "@/lib/api";
import type { Department } from "@/lib/types";

export default function HomePage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [info, setInfo] = useState<{ departments_count: number; doctors_count: number } | null>(null);

  useEffect(() => {
    apiFetch<Department[]>("/api/public/departments").then(setDepartments).catch(() => {});
    apiFetch<{ departments_count: number; doctors_count: number }>("/api/public/hospital-info")
      .then(setInfo)
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B3B95] via-[#1769FF] to-[#00B8A9] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 bg-white/15 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide">
              <ShieldCheck className="h-4 w-4 text-teal-200" />
              Role-Based Smart Hospital Platform
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold leading-tight tracking-tight">
              Smart Hospital Appointments &amp; Seamless Doctor Care
            </h1>
            <p className="text-lg text-blue-100 max-w-2xl leading-relaxed">
              Choose your health concern, connect with the right specialist doctor, book confirmed time slots, track your live queue token, and access digital prescriptions from one secure platform.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 bg-white text-[#1769FF] hover:bg-blue-50 font-semibold px-6 py-3 rounded-xl shadow-md transition-colors"
              >
                Book an Appointment
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/doctors"
                className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/30 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
              >
                Find a Specialist
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-6 pt-6 max-w-md border-t border-white/20">
              <div>
                <p className="text-2xl font-bold">{info?.departments_count ?? 13}</p>
                <p className="text-xs text-blue-100">Specialties</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{info?.doctors_count ?? 14}+</p>
                <p className="text-xs text-blue-100">Verified Doctors</p>
              </div>
              <div>
                <p className="text-2xl font-bold">3</p>
                <p className="text-xs text-blue-100">Secure Portals</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white/95 text-slate-900 rounded-2xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#00B8A9]">
                    Live Token Preview
                  </p>
                  <p className="font-bold text-slate-900">Cardiology Outpatient</p>
                </div>
                <span className="text-xs font-mono bg-blue-50 text-[#1769FF] px-2.5 py-1 rounded-lg font-semibold">
                  MED20260008
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-blue-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500">Your Token</p>
                  <p className="text-2xl font-bold text-[#1769FF]">08</p>
                </div>
                <div className="bg-teal-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500">Current</p>
                  <p className="text-2xl font-bold text-[#00B8A9]">05</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500">Est. Wait</p>
                  <p className="text-2xl font-bold text-slate-800">30m</p>
                </div>
              </div>
              <div className="space-y-2.5 text-sm pt-1">
                <div className="flex items-center gap-2.5 text-slate-700">
                  <CalendarCheck className="h-4 w-4 text-[#1769FF]" />
                  <span>Zero double-booking slot protection</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Lock className="h-4 w-4 text-[#00B8A9]" />
                  <span>Strict patient &amp; doctor data isolation</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <FileText className="h-4 w-4 text-[#1769FF]" />
                  <span>Instant digital prescriptions &amp; history</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                * Waiting times are estimates calculated from doctor queue duration and may vary.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-2">
            How MediConnect Works
          </p>
          <h2 className="text-3xl font-bold text-slate-900">Simple 4-Step Care Journey</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[
            {
              step: "01",
              title: "Select Health Problem",
              desc: "Choose the right medical department and describe your symptoms with optional reports.",
              icon: Stethoscope,
            },
            {
              step: "02",
              title: "Pick Specialist Doctor",
              desc: "View only verified doctors from the matching specialty, fees, and consultation days.",
              icon: Users,
            },
            {
              step: "03",
              title: "Book Slot & Get Token",
              desc: "Reserve an available date and time to receive a unique registration ID and queue token.",
              icon: Clock,
            },
            {
              step: "04",
              title: "Consult & Get Rx",
              desc: "Track live queue status, meet your doctor, and access your digital prescription online.",
              icon: FileText,
            },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.step} className="card p-6 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-4">
                  <div className="h-11 w-11 rounded-xl bg-blue-50 text-[#1769FF] flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-2xl font-bold text-slate-200">{s.step}</span>
                </div>
                <h3 className="font-bold text-slate-900 mb-1.5">{s.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Departments Grid */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1769FF] mb-2">
                13 Medical Specialties
              </p>
              <h2 className="text-3xl font-bold text-slate-900">Explore Our Departments</h2>
            </div>
            <Link href="/departments" className="text-sm font-semibold text-[#1769FF] hover:underline inline-flex items-center gap-1">
              View All Departments <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {departments.slice(0, 8).map((dept) => (
              <Link
                key={dept.id}
                href={`/doctors?department_id=${dept.id}`}
                className="group card p-5 hover:border-[#1769FF] hover:shadow-md transition-all"
              >
                <div className="h-11 w-11 rounded-xl bg-teal-50 text-[#00B8A9] group-hover:bg-[#1769FF] group-hover:text-white flex items-center justify-center transition-colors mb-3.5">
                  <DepartmentIcon name={dept.icon} className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 mb-1">{dept.name}</h3>
                <p className="text-xs text-slate-500 line-clamp-2 mb-3">{dept.description}</p>
                <span className="text-xs font-semibold text-[#1769FF]">
                  {dept.doctor_count ?? 0} specialist{dept.doctor_count === 1 ? "" : "s"} &rarr;
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Three Connected Portals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-2">
            Unified Hospital Ecosystem
          </p>
          <h2 className="text-3xl font-bold text-slate-900">Three Secure Connected Portals</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card p-6 border-t-4 border-t-[#1769FF] flex flex-col">
            <h3 className="text-xl font-bold text-slate-900 mb-2">Patient Portal</h3>
            <p className="text-sm text-slate-600 mb-6 flex-1">
              Register with a unique Patient ID, select health problems, book appointments, upload medical reports, track live tokens, and download prescriptions.
            </p>
            <div className="flex gap-2">
              <Link href="/auth/login" className="btn-primary text-sm flex-1">Login</Link>
              <Link href="/auth/register" className="btn-outline text-sm flex-1">Register</Link>
            </div>
          </div>
          <div className="card p-6 border-t-4 border-t-[#00B8A9] flex flex-col">
            <h3 className="text-xl font-bold text-slate-900 mb-2">Doctor Portal</h3>
            <p className="text-sm text-slate-600 mb-6 flex-1">
              Exclusive to verified doctors. View only assigned patients, manage live queues, record consultation notes, and issue digital prescriptions.
            </p>
            <Link href="/auth/doctor-login" className="btn-teal text-sm w-full">
              Doctor Portal Login
            </Link>
          </div>
          <div className="card p-6 border-t-4 border-t-slate-800 flex flex-col">
            <h3 className="text-xl font-bold text-slate-900 mb-2">Administrator Portal</h3>
            <p className="text-sm text-slate-600 mb-6 flex-1">
              Approve doctors, manage departments and appointments, monitor live queues, review hospital analytics, database health, and security audit logs.
            </p>
            <Link href="/auth/admin-login" className="btn-outline text-sm w-full">
              Admin Portal Login
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
