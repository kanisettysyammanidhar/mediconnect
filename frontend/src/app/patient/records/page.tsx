"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { apiFetch, downloadProtectedFile } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/components/Toast";
import type { MedicalRecordItem } from "@/lib/types";

export default function MedicalRecordsPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<MedicalRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [recordType, setRecordType] = useState("Lab Report");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = () => {
    setLoading(true);
    apiFetch<MedicalRecordItem[]>("/api/patient/records")
      .then(setRecords)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      showToast("Please select a file to upload.", "error");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("record_type", recordType);
      fd.append("description", description);
      fd.append("file", file);
      await apiFetch("/api/patient/records", { method: "POST", body: fd });
      showToast("Medical record uploaded securely.", "success");
      setTitle("");
      setDescription("");
      setFile(null);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed.", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (r: MedicalRecordItem) => {
    try {
      await downloadProtectedFile(`/api/patient/records/${r.id}/download`, r.file_name);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Download failed.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Medical Records</h1>
        <p className="text-sm text-slate-500">Securely upload lab reports, scans, or previous prescriptions for your doctors.</p>
      </div>

      <form onSubmit={handleUpload} className="card p-6 space-y-4">
        <h2 className="font-bold text-slate-900 flex items-center gap-2">
          <Upload className="h-5 w-5 text-[#1769FF]" /> Upload New Document
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Document Title *</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="e.g. Blood Test Report - Jan 2026" />
          </div>
          <div>
            <label className="label-text">Record Type</label>
            <select value={recordType} onChange={(e) => setRecordType(e.target.value)} className="input-field">
              <option>Lab Report</option>
              <option>Prior Prescription</option>
              <option>Scan / X-Ray</option>
              <option>Discharge Summary</option>
              <option>Other</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Notes (Optional)</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" placeholder="Short description" />
          </div>
          <div>
            <label className="label-text">File (PDF, Image, DOC — Max 10MB) *</label>
            <input
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="input-field py-2"
            />
          </div>
        </div>
        <button type="submit" disabled={uploading} className="btn-primary text-sm">
          {uploading ? "Uploading..." : "Upload Securely"}
        </button>
      </form>

      <div className="card p-6">
        <h2 className="font-bold text-slate-900 mb-4">Your Uploaded Documents</h2>
        {loading ? (
          <LoadingSpinner />
        ) : records.length === 0 ? (
          <p className="text-sm text-slate-500">No medical documents uploaded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {records.map((r) => (
              <div key={r.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#1769FF] flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 text-sm">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {r.record_type} &bull; {r.file_name} &bull; {(r.file_size / 1024).toFixed(1)} KB &bull; {new Date(r.uploaded_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <button onClick={() => handleDownload(r)} className="btn-outline text-xs py-2 px-3 shrink-0">
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
