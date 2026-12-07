"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { PropertyCard } from "@/components/PropertyCard";

export default function SavedPropertiesPage() {
  const { user } = useApp();
  const [items, setItems] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch<{ items: Property[] }>("/api/properties/saved")
      .then((res) => setItems(res.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <Heart className="mx-auto h-10 w-10 text-teal-600" />
        <h1 className="text-xl font-bold text-navy">Sign in to view your saved properties</h1>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Saved Properties</h1>
        <p className="text-sm text-slate-600">Your shortlisted homes & commercial spaces — RAJ ASSOCIATES AI learns from these privately to improve recommendations.</p>
      </div>
      {loading ? (
        <p className="text-sm text-slate-500">Loading saved listings...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">No saved properties yet.</p>
          <Link href="/search" className="mt-3 inline-block rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white">
            Explore Properties
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <PropertyCard
              key={p.id}
              property={p}
              onSaveToggle={(id, saved) => {
                if (!saved) setItems((prev) => prev.filter((x) => x.id !== id));
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
