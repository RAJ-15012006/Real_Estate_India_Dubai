"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Calendar, Eye, Handshake, PlusCircle } from "lucide-react";
import { apiFetch, formatPrice, verificationBadgeInfo } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

interface OwnerDashboardResponse {
  metrics: {
    total_listings: number;
    active_listings: number;
    total_views: number;
    pending_offers: number;
    scheduled_visits: number;
  };
  listings: Property[];
}

export default function OwnerDashboardPage() {
  const { user } = useApp();
  const [data, setData] = useState<OwnerDashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<OwnerDashboardResponse>("/api/owner/dashboard")
      .then(setData)
      .catch((e) => setError(e.message));
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-navy">Owner Portal</h1>
        <p className="text-sm text-slate-600">Sign in as a Property Owner to manage listings, leads, and negotiations.</p>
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
          <h1 className="text-2xl font-bold text-navy">Owner Dashboard</h1>
          <p className="text-sm text-slate-600">Manage your properties, review AI-assisted offers, and coordinate direct visits.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/owner/listings" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-slate-50">
            My Listings
          </Link>
          <Link href="/properties/new" className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">
            <PlusCircle className="h-4 w-4 text-teal-400" /> Add Property
          </Link>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total Listings", value: data.metrics.total_listings, icon: Building2, href: "/owner/listings" },
              { label: "Listing Views", value: data.metrics.total_views, icon: Eye, href: "/owner/listings" },
              { label: "Active Offers", value: data.metrics.pending_offers, icon: Handshake, href: "/negotiations" },
              { label: "Scheduled Visits", value: data.metrics.scheduled_visits, icon: Calendar, href: "/visits" },
            ].map((m) => (
              <Link key={m.label} href={m.href} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-400">
                <m.icon className="h-5 w-5 text-teal-600" />
                <p className="mt-3 text-2xl font-bold text-navy">{m.value}</p>
                <p className="text-xs text-slate-500">{m.label}</p>
              </Link>
            ))}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <h2 className="text-lg font-bold text-navy">Recent Listings Performance</h2>
            <div className="divide-y divide-slate-100">
              {data.listings.map((p) => {
                const badge = verificationBadgeInfo(p.verification_status);
                return (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                    <div>
                      <Link href={`/properties/${p.id}`} className="font-semibold text-navy hover:text-teal-700">
                        {p.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {p.locality}, {p.city} • {formatPrice(p.price, p.country, p.listing_type, p.price_period)} • {p.views_count} views
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.colorClass}`}>
                        {badge.label}
                      </span>
                      <Link href={`/properties/${p.id}/edit`} className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-navy hover:bg-slate-50">
                        Edit
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
