"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Calendar, Handshake, Heart, MessageSquare, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { PropertyCard } from "@/components/PropertyCard";

export default function SeekerDashboardPage() {
  const { user, country } = useApp();
  const [recs, setRecs] = useState<Property[]>([]);
  const [basis, setBasis] = useState("");
  const [savedCount, setSavedCount] = useState(0);
  const [offersCount, setOffersCount] = useState(0);
  const [visitsCount, setVisitsCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    apiFetch<{ basis: string; items: Property[] }>(`/api/agent/recommendations?country=${country}`, { method: "POST" })
      .then((res) => {
        setRecs(res.items || []);
        setBasis(res.basis || "");
      })
      .catch(() => {});

    if (user) {
      apiFetch<{ items: Property[] }>("/api/properties/saved").then((r) => setSavedCount(r.items.length)).catch(() => {});
      apiFetch<{ items: unknown[] }>("/api/offers").then((r) => setOffersCount(r.items.length)).catch(() => {});
      apiFetch<{ items: unknown[] }>("/api/visits").then((r) => setVisitsCount(r.items.length)).catch(() => {});
      apiFetch<{ unread_count: number }>("/api/notifications").then((r) => setUnreadCount(r.unread_count)).catch(() => {});
    }
  }, [user, country]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            {user ? `Welcome, ${user.full_name}` : "Property Seeker Dashboard"}
          </h1>
          <p className="text-sm text-slate-600">Manage saved homes, AI recommendations, direct owner chats, offers, and visits.</p>
        </div>
        <Link href="/agent" className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700">
          <Sparkles className="h-4 w-4" /> Open AI Assistant
        </Link>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { href: "/saved", label: "Saved Properties", value: savedCount, icon: Heart },
          { href: "/negotiations", label: "AI Negotiations", value: offersCount, icon: Handshake },
          { href: "/visits", label: "Scheduled Visits", value: visitsCount, icon: Calendar },
          { href: "/messages", label: "Owner Messages", value: "Direct", icon: MessageSquare },
          { href: "/notifications", label: "Alerts & Updates", value: unreadCount, icon: Bell },
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-400"
          >
            <card.icon className="h-5 w-5 text-teal-600" />
            <p className="mt-3 text-2xl font-bold text-navy">{card.value}</p>
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
          </Link>
        ))}
      </div>

      {/* AI Personalized Recommendations */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700">
            <Sparkles className="h-3.5 w-3.5" /> Personalized AI Picks
          </div>
          <h2 className="text-xl font-bold text-navy">Recommended Properties For You</h2>
          {basis && <p className="text-xs text-slate-500">{basis}</p>}
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {recs.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
