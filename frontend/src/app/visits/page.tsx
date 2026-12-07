"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, CheckCircle2, Clock, Video } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/components/AppProvider";

interface VisitItem {
  id: string;
  property_id: string;
  property_title: string;
  property_locality: string;
  seeker_id: string;
  seeker_name: string;
  owner_id: string;
  owner_name: string;
  preferred_date: string;
  preferred_time_slot: string;
  visit_mode: string;
  status: string;
  notes: string;
}

export default function VisitsPage() {
  const { user } = useApp();
  const [visits, setVisits] = useState<VisitItem[]>([]);

  const load = () => {
    apiFetch<{ items: VisitItem[] }>("/api/visits")
      .then((res) => setVisits(res.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  const updateStatus = async (id: string, status: string) => {
    await apiFetch(`/api/visits/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    load();
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <Calendar className="mx-auto h-10 w-10 text-teal-600" />
        <h1 className="text-xl font-bold text-navy">Sign in to manage Property Visits</h1>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Visit Scheduling</h1>
        <p className="text-sm text-slate-600">Coordinate direct in-person tours or live video walkthroughs with zero broker middlemen.</p>
      </div>

      <div className="space-y-3">
        {visits.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No scheduled visits yet. Request a visit from any property listing page.
          </div>
        ) : (
          visits.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="space-y-1">
                <Link href={`/properties/${v.property_id}`} className="font-bold text-navy hover:text-teal-700">
                  {v.property_title}
                </Link>
                <p className="text-xs text-slate-500">
                  {v.property_locality} • Seeker: {v.seeker_name} • Owner: {v.owner_name}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-navy font-medium pt-1">
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-teal-600" /> {v.preferred_date}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-teal-600" /> {v.preferred_time_slot}</span>
                  <span className="inline-flex items-center gap-1 capitalize"><Video className="h-3.5 w-3.5 text-teal-600" /> {v.visit_mode.replace("_", " ")}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase text-navy">
                  {v.status}
                </span>
                {user.id === v.owner_id && v.status === "requested" && (
                  <button
                    type="button"
                    onClick={() => updateStatus(v.id, "confirmed")}
                    className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm
                  </button>
                )}
                {v.status === "confirmed" && (
                  <button
                    type="button"
                    onClick={() => updateStatus(v.id, "completed")}
                    className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800"
                  >
                    Mark Completed
                  </button>
                )}
                {!["completed", "cancelled"].includes(v.status) && (
                  <button
                    type="button"
                    onClick={() => updateStatus(v.id, "cancelled")}
                    className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
