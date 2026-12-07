"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Globe, ShieldCheck, Users } from "lucide-react";
import { apiFetch, verificationBadgeInfo } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

interface AdminDash {
  metrics: {
    total_users: number;
    total_properties: number;
    pending_verifications: number;
    open_reports: number;
    flagged_listings: number;
    revenue_in_inr: number;
    revenue_ae_aed: number;
  };
}

interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  country_code: string;
  is_suspended: boolean;
}

interface ReportItem {
  id: string;
  property_id?: string;
  reason: string;
  details: string;
  status: string;
}

export default function AdminDashboardPage() {
  const { user } = useApp();
  const [dash, setDash] = useState<AdminDash | null>(null);
  const [props, setProps] = useState<Property[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [cityName, setCityName] = useState("");
  const [cityCountry, setCityCountry] = useState<"IN" | "AE">("IN");
  const [cityLat, setCityLat] = useState("13.0827");
  const [cityLng, setCityLng] = useState("80.2707");
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = () => {
    apiFetch<AdminDash>("/api/admin/dashboard").then(setDash).catch(() => {});
    apiFetch<{ items: Property[] }>("/api/admin/verifications").then((r) => setProps(r.items || [])).catch(() => {});
    apiFetch<{ items: AdminUser[] }>("/api/admin/users").then((r) => setUsers(r.items || [])).catch(() => {});
    apiFetch<{ items: ReportItem[] }>("/api/admin/reports").then((r) => setReports(r.items || [])).catch(() => {});
  };

  useEffect(() => {
    if (user?.role === "admin") loadAll();
  }, [user]);

  const setVerification = async (id: string, status: string) => {
    await apiFetch(`/api/admin/properties/${id}/verification`, {
      method: "PATCH",
      body: JSON.stringify({
        verification_status: status,
        moderation_reviewed: true,
        ownership_auth_reviewed: status === "verified_under_defined_checks",
      }),
    });
    setMsg(`Updated property verification to ${status}`);
    loadAll();
  };

  const toggleSuspend = async (u: AdminUser) => {
    await apiFetch(`/api/admin/users/${u.id}/suspend?suspend=${!u.is_suspended}`, { method: "PATCH" });
    loadAll();
  };

  const addCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityName.trim()) return;
    await apiFetch("/api/admin/cities", {
      method: "POST",
      body: JSON.stringify({
        country_code: cityCountry,
        name: cityName.trim(),
        latitude: Number(cityLat),
        longitude: Number(cityLng),
        popular_localities: [],
      }),
    });
    setMsg(`Added city "${cityName}" (${cityCountry}) dynamically without code changes!`);
    setCityName("");
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <ShieldCheck className="mx-auto h-10 w-10 text-teal-600" />
        <h1 className="text-xl font-bold text-navy">Administrator Access Required</h1>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In as Admin
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy">Trust, Safety & Platform Operations Console</h1>
        <p className="text-sm text-slate-600">Moderate listings, verify documents, manage cities, resolve reports, and monitor marketplace revenue.</p>
      </div>

      {msg && <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">{msg}</div>}

      {dash && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[
            { label: "Total Users", value: dash.metrics.total_users },
            { label: "Total Properties", value: dash.metrics.total_properties },
            { label: "Pending Verifications", value: dash.metrics.pending_verifications },
            { label: "Open Reports", value: dash.metrics.open_reports },
            { label: "Revenue (IN / AE)", value: `₹${dash.metrics.revenue_in_inr} / AED ${dash.metrics.revenue_ae_aed}` },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-slate-500">{m.label}</p>
              <p className="mt-2 text-xl font-bold text-navy">{m.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Dynamic City Manager */}
      <form onSubmit={addCity} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
        <h2 className="text-base font-bold text-navy flex items-center gap-2">
          <Globe className="h-4 w-4 text-teal-600" /> Add New City Dynamically (No Code Change Required)
        </h2>
        <div className="grid gap-3 sm:grid-cols-5">
          <select value={cityCountry} onChange={(e) => setCityCountry(e.target.value as "IN" | "AE")} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold">
            <option value="IN">India (IN)</option>
            <option value="AE">UAE (AE)</option>
          </select>
          <input value={cityName} onChange={(e) => setCityName(e.target.value)} placeholder="City name (e.g., Chennai)" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs" />
          <input value={cityLat} onChange={(e) => setCityLat(e.target.value)} placeholder="Latitude" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs" />
          <input value={cityLng} onChange={(e) => setCityLng(e.target.value)} placeholder="Longitude" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs" />
          <button type="submit" className="rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-800">
            Add City
          </button>
        </div>
      </form>

      {/* Verification Review Queue */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
        <h2 className="text-lg font-bold text-navy flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-teal-600" /> Listing Verification & Anti-Fraud Queue
        </h2>
        <div className="divide-y divide-slate-100 text-xs">
          {props.slice(0, 12).map((p) => {
            const badge = verificationBadgeInfo(p.verification_status);
            return (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link href={`/properties/${p.id}`} className="font-bold text-navy hover:text-teal-700">
                    {p.title}
                  </Link>
                  <p className="text-slate-500">
                    {p.locality}, {p.city} • Owner: {p.owner_name} {p.suspicious_price_flag ? "• ⚠️ Price/Duplicate Flag" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${badge.colorClass}`}>{badge.label}</span>
                  <button
                    type="button"
                    onClick={() => setVerification(p.id, "verified_under_defined_checks")}
                    className="rounded-lg bg-teal-600 px-2.5 py-1 font-semibold text-white"
                  >
                    Approve Checks
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerification(p.id, "suspended")}
                    className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700"
                  >
                    Suspend
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Fraud Reports & User Management */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
          <h3 className="text-base font-bold text-navy flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600" /> Fraud & Moderation Reports
          </h3>
          <div className="divide-y divide-slate-100 text-xs">
            {reports.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-navy uppercase">{r.reason.replace(/_/g, " ")}</p>
                  <p className="text-slate-500">{r.details || r.property_id}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold">{r.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
          <h3 className="text-base font-bold text-navy flex items-center gap-2">
            <Users className="h-4 w-4 text-teal-600" /> Users & Roles
          </h3>
          <div className="divide-y divide-slate-100 text-xs">
            {users.map((u) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-navy">{u.full_name} ({u.role})</p>
                  <p className="text-slate-500">{u.email} • {u.country_code}</p>
                </div>
                {u.role !== "admin" && (
                  <button
                    type="button"
                    onClick={() => toggleSuspend(u)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      u.is_suspended ? "bg-teal-50 text-teal-700" : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {u.is_suspended ? "Reinstate" : "Suspend"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
