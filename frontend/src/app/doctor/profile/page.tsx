"use client";

import React, { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/Toast";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { AvailabilityWindow } from "@/lib/types";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface DoctorProfile {
  doctor_code: string;
  full_name: string;
  email: string;
  mobile: string;
  department_name: string;
  qualification: string;
  experience_years: number;
  consultation_fee: number;
  avg_consultation_minutes: number;
  hospital_location: string;
  bio: string;
  availability_status: string;
  availabilities: AvailabilityWindow[];
}

export default function DoctorProfilePage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [windows, setWindows] = useState<AvailabilityWindow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<DoctorProfile>("/api/doctor/profile")
      .then((d) => {
        setProfile(d);
        setWindows(d.availabilities || []);
      })
      .catch(() => {});
  }, []);

  if (!profile) return <LoadingSpinner label="Loading doctor profile..." />;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiFetch<DoctorProfile>("/api/doctor/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: profile.full_name,
          mobile: profile.mobile,
          qualification: profile.qualification,
          experience_years: Number(profile.experience_years),
          consultation_fee: Number(profile.consultation_fee),
          avg_consultation_minutes: Number(profile.avg_consultation_minutes),
          hospital_location: profile.hospital_location,
          bio: profile.bio,
          availability_status: profile.availability_status,
        }),
      });
      setProfile(updated);
      showToast("Doctor profile updated.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSchedule = async () => {
    setSaving(true);
    try {
      const updated = await apiFetch<DoctorProfile>("/api/doctor/availability", {
        method: "PUT",
        body: JSON.stringify(
          windows.map((w) => ({
            day_of_week: Number(w.day_of_week),
            start_time: w.start_time,
            end_time: w.end_time,
            slot_duration_mins: Number(w.slot_duration_mins),
            max_patients: Number(w.max_patients),
            is_active: true,
          }))
        ),
      });
      setWindows(updated.availabilities);
      showToast("Consultation schedule saved.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Schedule update failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Doctor Profile &amp; Availability</h1>
        <p className="text-sm text-slate-500">
          {profile.doctor_code} &bull; Assigned Department: <strong>{profile.department_name}</strong>
        </p>
      </div>

      <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
        <h2 className="font-bold text-slate-900">Profile Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Full Name</label>
            <input value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Availability Status</label>
            <select value={profile.availability_status} onChange={(e) => setProfile({ ...profile, availability_status: e.target.value })} className="input-field">
              <option>Available</option>
              <option>Busy</option>
              <option>On Leave</option>
              <option>Unavailable</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="label-text">Qualification</label>
            <input value={profile.qualification} onChange={(e) => setProfile({ ...profile, qualification: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Consultation Fee (INR)</label>
            <input type="number" value={profile.consultation_fee} onChange={(e) => setProfile({ ...profile, consultation_fee: Number(e.target.value) })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Avg. Consult (mins)</label>
            <input type="number" min={5} max={120} value={profile.avg_consultation_minutes} onChange={(e) => setProfile({ ...profile, avg_consultation_minutes: Number(e.target.value) })} className="input-field" />
          </div>
        </div>
        <div>
          <label className="label-text">Hospital Room / Location</label>
          <input value={profile.hospital_location} onChange={(e) => setProfile({ ...profile, hospital_location: e.target.value })} className="input-field" />
        </div>
        <div>
          <label className="label-text">Bio</label>
          <textarea rows={2} value={profile.bio || ""} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} className="input-field" />
        </div>
        <button type="submit" disabled={saving} className="btn-primary text-sm">
          <Save className="h-4 w-4" /> Save Profile
        </button>
      </form>

      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900">Weekly Consultation Schedule</h2>
          <button
            type="button"
            onClick={() =>
              setWindows([
                ...windows,
                { day_of_week: 0, start_time: "09:00", end_time: "13:00", slot_duration_mins: 15, max_patients: 16 },
              ])
            }
            className="btn-outline text-xs py-1.5 px-3"
          >
            <Plus className="h-3.5 w-3.5" /> Add Window
          </button>
        </div>
        <div className="space-y-2.5">
          {windows.map((w, i) => (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center bg-slate-50 p-3 rounded-xl">
              <select
                value={w.day_of_week}
                onChange={(e) => {
                  const next = [...windows];
                  next[i] = { ...w, day_of_week: Number(e.target.value) };
                  setWindows(next);
                }}
                className="input-field py-1.5 text-xs"
              >
                {DAYS.map((d, idx) => <option key={d} value={idx}>{d}</option>)}
              </select>
              <input
                type="time"
                value={w.start_time}
                onChange={(e) => {
                  const next = [...windows];
                  next[i] = { ...w, start_time: e.target.value };
                  setWindows(next);
                }}
                className="input-field py-1.5 text-xs"
              />
              <input
                type="time"
                value={w.end_time}
                onChange={(e) => {
                  const next = [...windows];
                  next[i] = { ...w, end_time: e.target.value };
                  setWindows(next);
                }}
                className="input-field py-1.5 text-xs"
              />
              <input
                type="number"
                min={5}
                max={120}
                value={w.slot_duration_mins}
                onChange={(e) => {
                  const next = [...windows];
                  next[i] = { ...w, slot_duration_mins: Number(e.target.value) };
                  setWindows(next);
                }}
                className="input-field py-1.5 text-xs"
                title="Slot duration (mins)"
              />
              <input
                type="number"
                min={1}
                max={100}
                value={w.max_patients}
                onChange={(e) => {
                  const next = [...windows];
                  next[i] = { ...w, max_patients: Number(e.target.value) };
                  setWindows(next);
                }}
                className="input-field py-1.5 text-xs"
                title="Max patients"
              />
              <button
                type="button"
                onClick={() => setWindows(windows.filter((_, idx) => idx !== i))}
                className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg justify-self-end"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={handleSaveSchedule} disabled={saving} className="btn-teal text-sm">
          <Save className="h-4 w-4" /> Save Weekly Schedule
        </button>
      </div>
    </div>
  );
}
