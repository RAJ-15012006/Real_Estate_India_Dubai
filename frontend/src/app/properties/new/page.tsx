"use client";

import React from "react";
import Link from "next/link";
import { useApp } from "@/components/AppProvider";
import { PropertyForm } from "@/components/PropertyForm";

export default function NewPropertyPage() {
  const { user } = useApp();

  if (!user || !["owner", "builder", "admin"].includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-navy">Owner or Developer Account Required</h1>
        <p className="text-sm text-slate-600">Sign in as a Property Owner or Builder to list properties directly on RAJ ASSOCIATES.</p>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <PropertyForm />
    </div>
  );
}
