"use client";

import {
  BarChart3,
  Building2,
  CalendarDays,
  LayoutDashboard,
  ListOrdered,
  Settings,
  ShieldAlert,
  Stethoscope,
  Users,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { PortalShell } from "@/components/PortalShell";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/patients", label: "Patients", icon: Users },
  { href: "/admin/doctors", label: "Doctors", icon: Stethoscope },
  { href: "/admin/departments", label: "Departments", icon: Building2 },
  { href: "/admin/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/admin/queues", label: "Live Queues", icon: ListOrdered },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings & DB", icon: Settings },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: ShieldAlert },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard role="admin">
      <PortalShell
        portalTitle="Admin Portal"
        accentLabel="Hospital Admin"
        navItems={NAV_ITEMS}
      >
        {children}
      </PortalShell>
    </AuthGuard>
  );
}
