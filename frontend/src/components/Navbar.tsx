"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  GitCompareArrows,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";

export function Navbar() {
  const pathname = usePathname();
  const { user, country, setCountry, locale, setLocale, t, compareIds, setIsChatOpen, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "builder"
      ? "/builder"
      : user?.role === "owner"
      ? "/owner"
      : "/dashboard";

  const navLinks = [
    { href: "/search", label: t("nav_explore") },
    { href: "/agent", label: t("nav_ai"), icon: Sparkles },
    { href: "/compare", label: `${t("nav_compare")}${compareIds.length ? ` (${compareIds.length})` : ""}`, icon: GitCompareArrows },
    ...(user?.role === "owner" || user?.role === "builder" || user?.role === "admin"
      ? [{ href: "/properties/new", label: "List Property", icon: PlusCircle }]
      : [{ href: "/auth/register?role=owner", label: "For Owners" }]),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-white shadow-sm transition-transform group-hover:scale-105">
              <Building2 className="h-5 w-5 text-teal-400" />
            </div>
            <div className="leading-tight">
              <span className="text-base sm:text-lg font-bold tracking-tight text-navy">RAJ ASSOCIATES</span>
              <span className="hidden xl:block text-[10px] font-medium uppercase tracking-wider text-teal-700">
                Made by Raj • Broker-Free AI
              </span>
            </div>
          </Link>

          {/* Country Switcher */}
          <div className="hidden md:flex items-center whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium shrink-0">
            <button
              type="button"
              onClick={() => setCountry("IN")}
              className={`rounded-full px-2.5 py-1 whitespace-nowrap transition ${
                country === "IN" ? "bg-navy text-white shadow-sm" : "text-slate-600 hover:text-navy"
              }`}
            >
              🇮🇳 India (₹)
            </button>
            <button
              type="button"
              onClick={() => setCountry("AE")}
              className={`rounded-full px-2.5 py-1 whitespace-nowrap transition ${
                country === "AE" ? "bg-navy text-white shadow-sm" : "text-slate-600 hover:text-navy"
              }`}
            >
              🇦🇪 UAE (AED)
            </button>
          </div>
        </div>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1 whitespace-nowrap">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap transition ${
                  active ? "bg-teal-50 text-teal-700" : "text-slate-600 hover:bg-slate-100 hover:text-navy"
                }`}
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => setLocale(e.target.value as "en" | "hi" | "ar")}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-navy"
          >
            <option value="en">EN</option>
            <option value="hi">हिं</option>
            <option value="ar">عر</option>
          </select>

          <button
            type="button"
            onClick={() => setIsChatOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t("ask_ai")}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/messages"
                title="Messages"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-navy"
              >
                <MessageSquare className="h-4 w-4" />
              </Link>
              <Link
                href="/notifications"
                title="Notifications"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-navy"
              >
                <Bell className="h-4 w-4" />
              </Link>
              <Link
                href={dashboardHref}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
              >
                {user.role === "admin" ? <ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> : <UserIcon className="h-3.5 w-3.5 text-teal-600" />}
                <span className="max-w-[110px] truncate">{user.full_name.split(" ")[0]}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Sign Out"
                className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="rounded-lg bg-navy px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-navy-800"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden space-y-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCountry("IN")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                country === "IN" ? "bg-navy text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              🇮🇳 India (INR)
            </button>
            <button
              type="button"
              onClick={() => setCountry("AE")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                country === "AE" ? "bg-navy text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              🇦🇪 UAE (AED)
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-navy"
              >
                {item.label}
              </Link>
            ))}
            {user && (
              <Link
                href={dashboardHref}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800"
              >
                Dashboard ({user.role})
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
