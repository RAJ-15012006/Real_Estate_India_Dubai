"use client";

import React, { use, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Property } from "@/lib/types";
import { PropertyForm } from "@/components/PropertyForm";

export default function EditPropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<Property>(`/api/properties/${id}`)
      .then(setProperty)
      .catch(() => setProperty(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-12 text-center text-sm text-slate-500">Loading listing...</div>;
  if (!property) return <div className="p-12 text-center text-sm text-rose-600">Property not found.</div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <PropertyForm initialProperty={property} />
    </div>
  );
}
