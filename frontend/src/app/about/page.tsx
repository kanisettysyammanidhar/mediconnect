import Link from "next/link";
import { Award, CheckCircle2, Lock, ShieldCheck, Users } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#00B8A9]">About MediConnect</p>
          <h1 className="text-4xl font-bold text-slate-900">Modern Healthcare Coordination Built Around Patient Privacy</h1>
          <p className="text-lg text-slate-600 leading-relaxed">
            MediConnect connects patients, verified specialist doctors, and hospital administrators on one centralized, role-secured REST platform—reducing outpatient wait uncertainty while keeping clinical records strictly private.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Lock,
              title: "Strict Role-Based Privacy",
              desc: "Patients only ever see their own appointments and prescriptions. Doctors only access patients assigned to their consultations.",
            },
            {
              icon: Users,
              title: "Department-Matched Routing",
              desc: "Our 13 specialized medical departments route patients to the right qualified doctors without making automated diagnoses.",
            },
            {
              icon: Award,
              title: "Digital Queue Transparency",
              desc: "Every confirmed appointment issues a unique MED registration number, token number, and live waiting-time estimate.",
            },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="card p-6">
                <div className="h-11 w-11 rounded-xl bg-blue-50 text-[#1769FF] flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 mb-2">{c.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{c.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="card p-8 bg-gradient-to-r from-blue-50 to-teal-50 border-blue-100">
          <h2 className="text-2xl font-bold text-slate-900 mb-4 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-[#1769FF]" />
            Platform Security &amp; Architecture Highlights
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700">
            {[
              "Next.js + TypeScript + Tailwind CSS responsive interface",
              "Python FastAPI REST backend with Pydantic input validation",
              "PostgreSQL relational schema with 12+ normalized tables",
              "Bcrypt password hashing & JWT bearer/cookie authentication",
              "Database-enforced double-booking prevention index",
              "Comprehensive audit logs for sensitive medical data access",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#00B8A9] shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <Link href="/auth/register" className="btn-primary text-sm">
              Create Your Patient Account
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
