"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GitCompareArrows, Sparkles, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

interface CompareResponse {
  analysis: {
    summary: string;
    tradeoffs: string[];
    rows: Array<{
      id: string;
      title: string;
      locality: string;
      price_display: string;
      built_up_area_sqft: number;
      price_per_sqft: string;
      bedrooms_bathrooms: string;
      furnishing: string;
      maintenance: string;
      nearby_transit: string;
      amenities: string[];
      freshness_days: number;
      verification_status: string;
    }>;
  };
  properties: Property[];
}

export default function ComparePage() {
  const { compareIds, toggleCompare, clearCompare } = useApp();
  const [preferences, setPreferences] = useState("Balance rent/price per sq.ft with metro proximity and amenities");
  const [data, setData] = useState<CompareResponse | null>(null);
  const [allProps, setAllProps] = useState<Property[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<{ items: Property[] }>("/api/properties?limit=12")
      .then((res) => setAllProps(res.items || []))
      .catch(() => {});
  }, []);

  const runComparison = async (ids: string[]) => {
    if (ids.length < 2) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<CompareResponse>("/api/agent/compare", {
        method: "POST",
        body: JSON.stringify({ property_ids: ids.slice(0, 5), preferences }),
      });
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runComparison(compareIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareIds]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy flex items-center gap-2">
            <GitCompareArrows className="h-6 w-6 text-teal-600" />
            AI Property Comparison (2–5 Listings)
          </h1>
          <p className="text-sm text-slate-600">
            Evaluate price per sq.ft, transit proximity, furnishing, maintenance, and verification trade-offs.
          </p>
        </div>
        {compareIds.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear Selection
          </button>
        )}
      </div>

      {/* Quick Selector if < 2 selected */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Select 2 to 5 properties ({compareIds.length}/5 selected)
          </span>
          <div className="flex flex-1 max-w-md gap-2">
            <input
              type="text"
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              placeholder="Your priority (e.g., closer to metro, lower maintenance)"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => runComparison(compareIds)}
              className="rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Re-Analyze
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {allProps.slice(0, 8).map((p) => {
            const active = compareIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleCompare(p.id)}
                className={`max-w-[260px] truncate rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  active ? "border-teal-600 bg-teal-50 text-teal-800 font-semibold" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {active ? "✓ " : "+ "}
                {p.title} ({p.city})
              </button>
            );
          })}
        </div>
      </div>

      {loading && <div className="p-8 text-center text-sm text-slate-500">Generating AI trade-off analysis...</div>}

      {data && (
        <div className="space-y-6">
          {/* AI Tradeoff Card */}
          <div className="rounded-3xl border border-teal-200 bg-teal-50/60 p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-teal-900">
              <Sparkles className="h-4 w-4 text-teal-600" />
              AI Trade-Off Recommendation
            </div>
            <p className="text-sm text-slate-800">{data.analysis.summary.replace(/\*\*/g, "")}</p>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {data.analysis.tradeoffs.map((t, i) => (
                <li key={i}>• {t.replace(/\*\*/g, "")}</li>
              ))}
            </ul>
          </div>

          {/* Comparison Matrix */}
          <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-card">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="p-4 text-xs font-bold uppercase text-slate-500">Attribute</th>
                  {data.analysis.rows.map((r) => (
                    <th key={r.id} className="p-4 min-w-[210px]">
                      <Link href={`/properties/${r.id}`} className="font-bold text-navy hover:text-teal-700">
                        {r.title}
                      </Link>
                      <p className="text-xs font-normal text-slate-500">{r.locality}</p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {[
                  ["Price", (r: CompareResponse["analysis"]["rows"][0]) => <strong className="text-teal-700 text-sm">{r.price_display}</strong>],
                  ["Price / sq.ft", (r: CompareResponse["analysis"]["rows"][0]) => r.price_per_sqft],
                  ["Built-up Area", (r: CompareResponse["analysis"]["rows"][0]) => `${r.built_up_area_sqft} sq.ft`],
                  ["Layout", (r: CompareResponse["analysis"]["rows"][0]) => r.bedrooms_bathrooms],
                  ["Furnishing", (r: CompareResponse["analysis"]["rows"][0]) => r.furnishing],
                  ["Maintenance", (r: CompareResponse["analysis"]["rows"][0]) => r.maintenance],
                  ["Nearby Transit", (r: CompareResponse["analysis"]["rows"][0]) => r.nearby_transit],
                  ["Amenities", (r: CompareResponse["analysis"]["rows"][0]) => r.amenities.join(", ") || "—"],
                  ["Listing Freshness", (r: CompareResponse["analysis"]["rows"][0]) => `${r.freshness_days} days ago`],
                  ["Verification", (r: CompareResponse["analysis"]["rows"][0]) => r.verification_status.replace(/_/g, " ")],
                ].map(([label, render]) => (
                  <tr key={String(label)}>
                    <td className="p-4 font-semibold text-slate-600 bg-slate-50/40">{String(label)}</td>
                    {data.analysis.rows.map((r) => (
                      <td key={r.id} className="p-4 text-navy">
                        {(render as (row: CompareResponse["analysis"]["rows"][0]) => React.ReactNode)(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
