import Link from "next/link";
import { HeartPulse, Mail, MapPin, Phone, Shield } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#1769FF] to-[#00B8A9] flex items-center justify-center">
              <HeartPulse className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">MediConnect</span>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            Smart Hospital Appointment Booking &amp; Doctor Management System connecting patients, specialists, and hospital administrators seamlessly.
          </p>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-3 text-sm uppercase tracking-wider">Quick Links</h4>
          <ul className="space-y-2 text-sm">
            <li><Link href="/departments" className="hover:text-white transition-colors">Medical Departments</Link></li>
            <li><Link href="/doctors" className="hover:text-white transition-colors">Find a Doctor</Link></li>
            <li><Link href="/about" className="hover:text-white transition-colors">About Us</Link></li>
            <li><Link href="/contact" className="hover:text-white transition-colors">Contact &amp; Location</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-3 text-sm uppercase tracking-wider">Portals</h4>
          <ul className="space-y-2 text-sm">
            <li><Link href="/auth/login" className="hover:text-white transition-colors">Patient Portal</Link></li>
            <li><Link href="/auth/register" className="hover:text-white transition-colors">New Patient Registration</Link></li>
            <li><Link href="/auth/doctor-login" className="hover:text-white transition-colors">Doctor Portal</Link></li>
            <li><Link href="/auth/admin-login" className="hover:text-white transition-colors">Administrator Portal</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-3 text-sm uppercase tracking-wider">Hospital Desk</h4>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-[#00B8A9] shrink-0 mt-0.5" />
              <span>108 Healthcare Boulevard, Indiranagar, Bengaluru 560038</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#00B8A9] shrink-0" />
              <span>+91-80-4000-1234</span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#00B8A9] shrink-0" />
              <span>care@mediconnect-hospital.example</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-[#00B8A9]" />
            Department selection assists with specialist routing only and does not replace professional medical advice.
          </p>
          <p>&copy; {new Date().getFullYear()} MediConnect Hospital Platform.</p>
        </div>
      </div>
    </footer>
  );
}
