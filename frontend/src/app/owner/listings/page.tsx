"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Edit, PauseCircle, PlayCircle, PlusCircle, Trash2 } from "lucide-react";
import { apiFetch, formatPrice, verificationBadgeInfo } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

export default function MyListingsPage() {
  const { user } = useApp();
  const [items, setItems] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<{ items: Property[] }>("/api/properties?owner_only=true&limit=100")
      .then((res) => setItems(res.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user]);

  const toggleStatus = async (p: Property) => {
    const next = p.availability_status === "available" ? "paused" : "available";
    await apiFetch(`/api/properties/${p.id}`, {
      method: "PATCH",
      body: JSON.stringify({ availability_status: next }),
    });
    load();
  };

  const removeListing = async (id: string) => {
    await apiFetch(`/api/properties/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">My Listings</h1>
          <p className="text-sm text-slate-600">Publish, edit, pause, or remove your properties at any time.</p>
        </div>
        <Link href="/properties/new" className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white">
          <PlusCircle className="h-4 w-4 text-teal-400" /> Add Property
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading your listings...</p>
      ) : (
        <div className="space-y-3">
          {items.map((p) => {
            const badge = verificationBadgeInfo(p.verification_status);
            return (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-4">
                  <img
                    src={p.images?.[0]?.url || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=300&q=80"}
                    alt={p.title}
                    className="h-16 w-24 rounded-xl object-cover"
                  />
                  <div>
                    <Link href={`/properties/${p.id}`} className="font-bold text-navy hover:text-teal-700">
                      {p.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {p.locality}, {p.city} • {formatPrice(p.price, p.country, p.listing_type, p.price_period)} • Status: <strong className="capitalize">{p.availability_status}</strong>
                    </p>
                    <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.colorClass}`}>
                      {badge.label}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link href={`/properties/${p.id}/edit`} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50">
                    <Edit className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleStatus(p)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                  >
                    {p.availability_status === "available" ? <PauseCircle className="h-3.5 w-3.5" /> : <PlayCircle className="h-3.5 w-3.5" />}
                    {p.availability_status === "available" ? "Pause" : "Publish"}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeListing(p.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
