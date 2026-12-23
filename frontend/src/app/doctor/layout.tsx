"use client";

import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  ListOrdered,
  Pill,
  UserCircle2,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { PortalShell } from "@/components/PortalShell";

const NAV_ITEMS = [
  { href: "/doctor/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/doctor/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/doctor/queue", label: "Patient Queue", icon: ListOrdered },
  { href: "/doctor/consultations", label: "Consultations", icon: ClipboardList },
  { href: "/doctor/prescriptions", label: "Prescriptions", icon: Pill },
  { href: "/doctor/profile", label: "Profile & Schedule", icon: UserCircle2 },
];

export default function DoctorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard role="doctor">
      <PortalShell
        portalTitle="Doctor Portal"
        accentLabel="Doctor Portal"
        navItems={NAV_ITEMS}
      >
        {children}
      </PortalShell>
    </AuthGuard>
  );
}
