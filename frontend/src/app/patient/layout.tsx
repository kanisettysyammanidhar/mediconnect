"use client";

import {
  Bell,
  CalendarDays,
  FileText,
  LayoutDashboard,
  Pill,
  Stethoscope,
  User,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { PortalShell } from "@/components/PortalShell";

const NAV_ITEMS = [
  { href: "/patient/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/patient/select-problem", label: "Select Health Problem", icon: Stethoscope },
  { href: "/patient/appointments", label: "My Appointments", icon: CalendarDays },
  { href: "/patient/records", label: "Medical Records", icon: FileText },
  { href: "/patient/prescriptions", label: "Prescriptions", icon: Pill },
  { href: "/patient/notifications", label: "Notifications", icon: Bell },
  { href: "/patient/profile", label: "My Profile", icon: User },
];

export default function PatientLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard role="patient">
      <PortalShell
        portalTitle="Patient Portal"
        accentLabel="Patient Portal"
        navItems={NAV_ITEMS}
      >
        {children}
      </PortalShell>
    </AuthGuard>
  );
}
