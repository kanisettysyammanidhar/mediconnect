"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HeartPulse, LogOut, Menu, ShieldCheck, Stethoscope, User, X } from "lucide-react";
import { useAuth } from "@/lib/auth";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/departments", label: "Departments" },
    { href: "/doctors", label: "Find a Doctor" },
    { href: "/about", label: "About Us" },
    { href: "/contact", label: "Contact" },
  ];

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#1769FF] to-[#00B8A9] flex items-center justify-center shadow-sm">
            <HeartPulse className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Medi<span className="text-[#1769FF]">Connect</span>
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-[#1769FF]"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          {user ? (
            <>
              <Link
                href={`/${user.role}/dashboard`}
                className="btn-primary text-sm py-2 px-4"
              >
                <User className="h-4 w-4" />
                Dashboard
              </Link>
              <button onClick={handleLogout} className="btn-outline text-sm py-2 px-3">
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/doctor-login" className="text-sm font-medium text-slate-600 hover:text-[#1769FF] px-2.5 py-2 inline-flex items-center gap-1">
                <Stethoscope className="h-4 w-4" />
                Doctor
              </Link>
              <Link href="/auth/admin-login" className="text-sm font-medium text-slate-600 hover:text-[#1769FF] px-2.5 py-2 inline-flex items-center gap-1">
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
              <Link href="/auth/login" className="btn-outline text-sm py-2 px-4">
                Patient Login
              </Link>
              <Link href="/auth/register" className="btn-primary text-sm py-2 px-4">
                Register
              </Link>
            </>
          )}
        </div>

        <button
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          onClick={() => setOpen(!open)}
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {l.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            {user ? (
              <>
                <Link href={`/${user.role}/dashboard`} onClick={() => setOpen(false)} className="btn-primary w-full text-sm">
                  Go to Dashboard
                </Link>
                <button onClick={() => { setOpen(false); handleLogout(); }} className="btn-outline w-full text-sm">
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link href="/auth/register" onClick={() => setOpen(false)} className="btn-primary w-full text-sm">
                  Patient Registration
                </Link>
                <Link href="/auth/login" onClick={() => setOpen(false)} className="btn-outline w-full text-sm">
                  Patient Login
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/auth/doctor-login" onClick={() => setOpen(false)} className="btn-outline text-xs py-2">
                    Doctor Login
                  </Link>
                  <Link href="/auth/admin-login" onClick={() => setOpen(false)} className="btn-outline text-xs py-2">
                    Admin Login
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
