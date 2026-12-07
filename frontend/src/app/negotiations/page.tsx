"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Handshake, ShieldAlert, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { NegotiationOffer } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

export default function NegotiationsPage() {
  const { user } = useApp();
  const [offers, setOffers] = useState<NegotiationOffer[]>([]);
  const [counterInputs, setCounterInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<{ items: NegotiationOffer[] }>("/api/offers")
      .then((res) => setOffers(res.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user]);

  const act = async (id: string, action: "accept" | "reject" | "escalate" | "counter") => {
    if (action === "counter") {
      const val = Number(counterInputs[id]);
      if (!val) return;
      await apiFetch(`/api/offers/${id}/counter`, {
        method: "POST",
        body: JSON.stringify({ counter_price: val, note: "Counterproposal via Negotiation Dashboard" }),
      });
    } else {
      await apiFetch(`/api/offers/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({ note: "" }),
      });
    }
    load();
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <Handshake className="mx-auto h-10 w-10 text-teal-600" />
        <h1 className="text-xl font-bold text-navy">Sign in to manage AI Negotiations</h1>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">AI Negotiation Dashboard</h1>
        <p className="text-sm text-slate-600">
          Review offers, propose counteroffers, track full negotiation history, or escalate to a human specialist.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
        RAJ ASSOCIATES AI never binds legal agreements or transfers funds autonomously. All acceptances require explicit party authorization.
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading negotiations...</p>
      ) : offers.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No active negotiations yet. Propose an offer on any property or ask the AI Property Assistant.
        </div>
      ) : (
        <div className="space-y-4">
          {offers.map((o) => {
            const canAct =
              !["accepted", "rejected", "expired"].includes(o.status) &&
              ((user.id === o.owner_id && o.last_action_by !== "owner") ||
                (user.id === o.seeker_id && o.last_action_by !== "seeker"));

            return (
              <div key={o.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <Link href={`/properties/${o.property_id}`} className="text-lg font-bold text-navy hover:text-teal-700">
                      {o.property_title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {o.property_locality} • Seeker: {o.seeker_name} • Owner: {o.owner_name}
                    </p>
                  </div>
                  <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold uppercase text-teal-800">
                    {o.status.replace(/_/g, " ")}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 text-sm">
                  <div>
                    <span className="block text-xs text-slate-500">Asking Price</span>
                    <strong className="text-navy">{o.currency_symbol}{o.asking_price.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Initial Offer</span>
                    <strong className="text-navy">{o.currency_symbol}{o.offered_price.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Latest Counter</span>
                    <strong className="text-teal-700">
                      {o.counter_price ? `${o.currency_symbol}${o.counter_price.toLocaleString()}` : "—"}
                    </strong>
                  </div>
                </div>

                <p className="text-xs text-slate-600">{o.ai_summary}</p>

                {/* History Timeline */}
                <div className="space-y-1.5 border-l-2 border-teal-200 pl-3 text-xs">
                  {o.history.map((h, i) => (
                    <div key={i} className="text-slate-600">
                      <strong className="capitalize text-navy">{h.actor}</strong> ({h.action.replace("_", " ")}):{" "}
                      <span className="font-semibold">{o.currency_symbol}{Number(h.amount).toLocaleString()}</span>
                      {h.note && ` — "${h.note}"`}
                    </div>
                  ))}
                </div>

                {canAct && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => act(o.id, "accept")}
                      className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                    </button>
                    <input
                      type="number"
                      placeholder="Counter amount"
                      value={counterInputs[o.id] || ""}
                      onChange={(e) => setCounterInputs((prev) => ({ ...prev, [o.id]: e.target.value }))}
                      className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => act(o.id, "counter")}
                      className="rounded-xl bg-navy px-3.5 py-2 text-xs font-bold text-white hover:bg-navy-800"
                    >
                      Send Counteroffer
                    </button>
                    <button
                      type="button"
                      onClick={() => act(o.id, "reject")}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => act(o.id, "escalate")}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"
                    >
                      <AlertCircle className="h-3.5 w-3.5" /> Escalate to Human
                    </button>
                  </div>
                )}

                {o.status === "accepted" && (
                  <Link
                    href={`/payments?property_id=${o.property_id}&type=${o.listing_type === "rent" ? "rental_service_fee" : "purchase_fee"}`}
                    className="inline-block rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-800"
                  >
                    Proceed to Low-Cost Platform Service Fee
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
