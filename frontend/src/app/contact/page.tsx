"use client";

import React, { useState } from "react";
import { Clock, Mail, Phone, Send } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HospitalMap } from "@/components/HospitalMap";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";

export default function ContactPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/public/contact", {
        method: "POST",
        body: JSON.stringify(form),
      });
      showToast("Your message has been submitted. Our hospital team will respond soon.", "success");
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to send message.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full space-y-10">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9] mb-2">Get in Touch</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">Contact &amp; Hospital Location</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-6">
            <HospitalMap />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="card p-4">
                <Phone className="h-5 w-5 text-[#1769FF] mb-2" />
                <p className="text-xs text-slate-500">Helpdesk</p>
                <p className="font-semibold text-sm text-slate-900">+91-80-4000-1234</p>
              </div>
              <div className="card p-4">
                <Mail className="h-5 w-5 text-[#00B8A9] mb-2" />
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-semibold text-xs text-slate-900 break-all">care@mediconnect-hospital.example</p>
              </div>
              <div className="card p-4">
                <Clock className="h-5 w-5 text-[#1769FF] mb-2" />
                <p className="text-xs text-slate-500">OPD Hours</p>
                <p className="font-semibold text-sm text-slate-900">Mon–Sat, 9AM–7PM</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <form onSubmit={handleSubmit} className="card p-6 sm:p-8 space-y-4">
              <h2 className="text-xl font-bold text-slate-900">Send Us a Message</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Full Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="label-text">Email Address</label>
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
                  <label className="label-text">Phone (Optional)</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field"
                    placeholder="+91 98XXXXXXXX"
                  />
                </div>
                <div>
                  <label className="label-text">Subject</label>
                  <input
                    required
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="input-field"
                    placeholder="Appointment inquiry"
                  />
                </div>
              </div>
              <div>
                <label className="label-text">Message</label>
                <textarea
                  required
                  minLength={10}
                  rows={5}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="input-field"
                  placeholder="How can we help you?"
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                <Send className="h-4 w-4" />
                {submitting ? "Sending..." : "Submit Message"}
              </button>
            </form>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
