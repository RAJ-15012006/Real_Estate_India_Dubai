"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Layers, PlusCircle, ShieldCheck, TrendingUp } from "lucide-react";
import { apiFetch, formatPrice } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

interface BuilderDashboardData {
  organization?: {
    id: string;
    name: string;
    registration_number?: string;
    verification_status: string;
    subscription_tier: string;
  } | null;
  metrics: {
    projects_count: number;
    total_units: number;
    available_units: number;
    qualified_leads: number;
  };
  listings: Property[];
}

export default function BuilderDashboardPage() {
  const { user } = useApp();
  const [data, setData] = useState<BuilderDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<BuilderDashboardData>("/api/builder/dashboard")
      .then(setData)
      .catch((e) => setError(e.message));
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <Building2 className="mx-auto h-10 w-10 text-teal-600" />
        <h1 className="text-xl font-bold text-navy">Builder & Developer Portal</h1>
        <p className="text-sm text-slate-600">Sign in as a Builder / Developer to manage projects and multi-unit inventory.</p>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">Builder & Developer Console</h1>
          {data?.organization && (
            <p className="text-sm text-slate-600">
              {data.organization.name} • Reg: {data.organization.registration_number || "Pending"} • Plan:{" "}
              <strong className="text-teal-700">{data.organization.subscription_tier}</strong>
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Link href="/payments" className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800">
            Upgrade Developer Plan
          </Link>
          <Link href="/properties/new" className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2.5 text-xs font-bold text-white">
            <PlusCircle className="h-4 w-4 text-teal-400" /> Publish Project / Unit
          </Link>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Active Projects", value: data.metrics.projects_count, icon: Building2 },
              { label: "Total Units", value: data.metrics.total_units, icon: Layers },
              { label: "Available Inventory", value: data.metrics.available_units, icon: ShieldCheck },
              { label: "Qualified AI Leads", value: data.metrics.qualified_leads, icon: TrendingUp },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <m.icon className="h-5 w-5 text-teal-600" />
                <p className="mt-3 text-2xl font-bold text-navy">{m.value}</p>
                <p className="text-xs text-slate-500">{m.label}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="text-lg font-bold text-navy">Published Developments & Units</h2>
            <div className="divide-y divide-slate-100">
              {data.listings.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div>
                    <Link href={`/properties/${p.id}`} className="font-bold text-navy hover:text-teal-700">
                      {p.project_name ? `${p.project_name} — ` : ""}{p.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {p.locality}, {p.city} • {formatPrice(p.price, p.country, p.listing_type, p.price_period)} • Units:{" "}
                      {p.available_units ?? "—"}/{p.total_units ?? "—"}
                    </p>
                  </div>
                  <Link href={`/properties/${p.id}/edit`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-navy">
                    Manage Inventory
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
