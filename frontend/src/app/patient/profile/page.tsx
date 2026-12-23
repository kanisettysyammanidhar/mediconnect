"use client";

import React, { useEffect, useState } from "react";
import { Save, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/Toast";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface ProfileData {
  patient_code: string;
  full_name: string;
  email: string;
  mobile: string;
  is_verified: boolean;
  date_of_birth: string;
  gender: string;
  blood_group: string | null;
  address: string;
  emergency_contact: string | null;
  allergies: string | null;
}

export default function PatientProfilePage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<ProfileData>("/api/patient/profile").then(setProfile).catch(() => {});
  }, []);

  if (!profile) return <LoadingSpinner label="Loading profile..." />;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiFetch<ProfileData>("/api/patient/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: profile.full_name,
          mobile: profile.mobile,
          date_of_birth: profile.date_of_birth,
          gender: profile.gender,
          blood_group: profile.blood_group || null,
          address: profile.address,
          emergency_contact: profile.emergency_contact || null,
          allergies: profile.allergies || null,
        }),
      });
      setProfile(updated);
      await refreshUser();
      showToast("Profile updated successfully.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Profile</h1>
          <p className="text-sm text-slate-500">Manage your personal and emergency contact information.</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 px-4 py-2 rounded-xl text-sm font-mono font-bold text-[#1769FF]">
          {profile.patient_code}
        </div>
      </div>

      <form onSubmit={handleSave} className="card p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Full Name</label>
            <input
              required
              value={profile.full_name}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Email (Verified: {profile.is_verified ? "Yes" : "Pending"})</label>
            <input disabled value={profile.email} className="input-field bg-slate-100 text-slate-500" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="label-text">Mobile Number</label>
            <input
              required
              value={profile.mobile}
              onChange={(e) => setProfile({ ...profile, mobile: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Date of Birth</label>
            <input
              type="date"
              required
              value={profile.date_of_birth}
              onChange={(e) => setProfile({ ...profile, date_of_birth: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Gender</label>
            <select
              value={profile.gender}
              onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
              className="input-field"
            >
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
              <option>Prefer not to say</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Blood Group</label>
            <select
              value={profile.blood_group || ""}
              onChange={(e) => setProfile({ ...profile, blood_group: e.target.value })}
              className="input-field"
            >
              <option value="">Not specified</option>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Emergency Contact</label>
            <input
              value={profile.emergency_contact || ""}
              onChange={(e) => setProfile({ ...profile, emergency_contact: e.target.value })}
              className="input-field"
              placeholder="Name & phone number"
            />
          </div>
        </div>

        <div>
          <label className="label-text">Address</label>
          <textarea
            rows={2}
            required
            value={profile.address}
            onChange={(e) => setProfile({ ...profile, address: e.target.value })}
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Known Allergies (Optional)</label>
          <textarea
            rows={2}
            value={profile.allergies || ""}
            onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
            className="input-field"
            placeholder="e.g. Penicillin, dust, none"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#00B8A9]" />
            Only you and authorized assigned doctors can view clinical details.
          </p>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
