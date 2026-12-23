"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import type { UserRole } from "@/lib/types";
import { LoadingSpinner } from "./LoadingSpinner";

const LOGIN_MAP: Record<UserRole, string> = {
  patient: "/auth/login",
  doctor: "/auth/doctor-login",
  admin: "/auth/admin-login",
};

export function AuthGuard({
  role,
  children,
}: {
  role: UserRole;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace(LOGIN_MAP[role]);
      } else if (user.role !== role) {
        router.replace(`/${user.role}/dashboard`);
      }
    }
  }, [loading, user, role, router]);

  if (loading || !user || user.role !== role) {
    return <LoadingSpinner label="Verifying portal access..." />;
  }

  return <>{children}</>;
}
