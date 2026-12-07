"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LayoutGrid, Map as MapIcon, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CountryCode, Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { PropertyCard } from "@/components/PropertyCard";
import { InteractiveMap } from "@/components/InteractiveMap";

function SearchContent() {
  const searchParams = useSearchParams();
  const { country, setCountry, cities, openChatWithPrompt } = useApp();

  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(
    (searchParams.get("country") as CountryCode) || country
  );
  const [city, setCity] = useState(searchParams.get("city") || "");
  const [listingType, setListingType] = useState(searchParams.get("listing_type") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("max_price") || "");
  const [bedrooms, setBedrooms] = useState(searchParams.get("bedrooms") || "");
  const [furnishing, setFurnishing] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [queryText, setQueryText] = useState(searchParams.get("q") || "");
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState<"split" | "list" | "map">("split");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const countryCities = cities.filter((c) => c.country_code === selectedCountry);

  const fetchResults = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("country", selectedCountry);
    if (city) params.set("city", city);
    if (listingType) params.set("listing_type", listingType);
    if (category) params.set("category", category);
    if (maxPrice) params.set("max_price", maxPrice);
    if (bedrooms) params.set("bedrooms", bedrooms);
    if (furnishing) params.set("furnishing_status", furnishing);
    if (verifiedOnly) params.set("verified_only", "true");
    if (queryText) params.set("q", queryText);
    params.set("sort_by", sortBy);
    params.set("limit", "50");

    try {
      const res = await apiFetch<{ items: Property[]; total: number }>(`/api/properties?${params.toString()}`);
      setProperties(res.items || []);
      setTotal(res.total || 0);
    } catch {
      setProperties([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry, city, listingType, category, bedrooms, furnishing, verifiedOnly, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header + Natural Language Banner */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy">Explore Verified Properties</h1>
          <p className="text-sm text-slate-600">
            Showing {total} broker-free listings in {selectedCountry === "IN" ? "India (₹)" : "UAE (AED)"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
            {(["split", "list", "map"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`flex items-center gap-1 rounded-lg px-3 py-1.5 capitalize ${
                  viewMode === m ? "bg-navy text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {m === "map" ? <MapIcon className="h-3.5 w-3.5" /> : <LayoutGrid className="h-3.5 w-3.5" />}
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              openChatWithPrompt(
                `Help me find a ${listingType || "rent"} property in ${city || (selectedCountry === "IN" ? "Mumbai" : "Dubai")} ${
                  maxPrice ? `under ${maxPrice}` : ""
                }`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI Instead
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
          <select
            value={selectedCountry}
            onChange={(e) => {
              const c = e.target.value as CountryCode;
              setSelectedCountry(c);
              setCountry(c);
              setCity("");
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-navy"
          >
            <option value="IN">🇮🇳 India (INR)</option>
            <option value="AE">🇦🇪 UAE (AED)</option>
          </select>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-navy"
          >
            <option value="">All Cities</option>
            {countryCities.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={listingType}
            onChange={(e) => setListingType(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-navy"
          >
            <option value="">Rent & Buy</option>
            <option value="rent">For Rent</option>
            <option value="sale">For Sale</option>
          </select>

          <select
            value={bedrooms}
            onChange={(e) => setBedrooms(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-navy"
          >
            <option value="">Any BHK</option>
            <option value="0">Studio</option>
            <option value="1">1 BHK</option>
            <option value="2">2 BHK</option>
            <option value="3">3 BHK</option>
            <option value="4">4+ BHK</option>
          </select>

          <select
            value={furnishing}
            onChange={(e) => setFurnishing(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-navy"
          >
            <option value="">Any Furnishing</option>
            <option value="furnished">Furnished</option>
            <option value="semi_furnished">Semi-Furnished</option>
            <option value="unfurnished">Unfurnished</option>
          </select>

          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder={`Max (${selectedCountry === "IN" ? "₹" : "AED"})`}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-navy"
          />

          <div className="flex gap-2">
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Locality / keyword..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-navy"
            />
            <button
              type="button"
              onClick={fetchResults}
              className="rounded-xl bg-navy px-3 py-2 text-white hover:bg-navy-800"
              aria-label="Apply search"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
          <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="rounded border-slate-300 text-teal-600"
            />
            Verified under defined checks only
          </label>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-navy"
            >
              <option value="newest">Featured & Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="area_desc">Largest Area</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Split / List / Map */}
      {loading ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : (
        <div className={`grid gap-6 ${viewMode === "split" ? "lg:grid-cols-12" : "grid-cols-1"}`}>
          {viewMode !== "map" && (
            <div className={viewMode === "split" ? "lg:col-span-7" : ""}>
              {properties.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                  <p className="text-base font-bold text-navy">No matching listings found</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Try adjusting your budget or ask AI Property Assistant to set up an automated alert.
                  </p>
                </div>
              ) : (
                <div className={`grid gap-5 ${viewMode === "split" ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
                  {properties.map((p) => (
                    <div key={p.id} onMouseEnter={() => setSelectedPinId(p.id)}>
                      <PropertyCard property={p} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {viewMode !== "list" && (
            <div className={viewMode === "split" ? "lg:col-span-5 lg:sticky lg:top-20 lg:self-start" : ""}>
              <InteractiveMap properties={properties} selectedId={selectedPinId} onSelect={setSelectedPinId} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading search...</div>}>
      <SearchContent />
    </Suspense>
  );
}
