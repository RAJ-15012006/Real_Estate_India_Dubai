"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building,
  CheckCircle2,
  Handshake,
  MapPin,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useVoiceInput } from "@/lib/useVoiceInput";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { PropertyCard } from "@/components/PropertyCard";

export default function HomePage() {
  const router = useRouter();
  const { country, setCountry, locale, t, cities, openChatWithPrompt } = useApp();
  const [listingType, setListingType] = useState<"rent" | "sale">("rent");
  const [city, setCity] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [category, setCategory] = useState("");
  const [nlPrompt, setNlPrompt] = useState("");
  const { listening, startListening } = useVoiceInput((text) => setNlPrompt((prev) => (prev ? `${prev} ${text}` : text)));
  const [featured, setFeatured] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const countryCities = cities.filter((c) => c.country_code === country);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ items: Property[] }>(`/api/properties?country=${country}&limit=6`)
      .then((res) => setFeatured(res.items || []))
      .catch(() => setFeatured([]))
      .finally(() => setLoading(false));
  }, [country]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set("country", country);
    params.set("listing_type", listingType);
    if (city) params.set("city", city);
    if (maxBudget) params.set("max_price", maxBudget);
    if (category) params.set("category", category);
    router.push(`/search?${params.toString()}`);
  };

  const budgets =
    country === "IN"
      ? listingType === "rent"
        ? [
            { label: "Under ₹35,000/mo", value: "35000" },
            { label: "Under ₹50,000/mo", value: "50000" },
            { label: "Under ₹80,000/mo", value: "80000" },
          ]
        : [
            { label: "Under ₹1.5 Cr", value: "15000000" },
            { label: "Under ₹3 Cr", value: "30000000" },
            { label: "Under ₹7 Cr", value: "70000000" },
          ]
      : listingType === "rent"
      ? [
          { label: "Under AED 70,000/yr", value: "70000" },
          { label: "Under AED 100,000/yr", value: "100000" },
          { label: "Under AED 150,000/yr", value: "150000" },
        ]
      : [
          { label: "Under AED 2M", value: "2000000" },
          { label: "Under AED 5M", value: "5000000" },
          { label: "Under AED 20M", value: "20000000" },
        ];

  return (
    <div className="pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-slate-50/70 to-[#F8FAFC] pt-12 pb-16 sm:pt-16 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800">
                <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                {t("brand_tagline")}
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-navy sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                {t("hero_title_1")}{" "}
                <span className="text-teal-600">{t("hero_title_2")}</span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {t("hero_subtitle")}
              </p>

              {/* Natural-Language Quick Prompt Bar */}
              <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-soft">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (nlPrompt.trim()) openChatWithPrompt(nlPrompt.trim());
                    else router.push("/agent");
                  }}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
                    <Sparkles className="h-4 w-4 shrink-0 text-teal-600" />
                    <input
                      type="text"
                      value={nlPrompt}
                      onChange={(e) => setNlPrompt(e.target.value)}
                      placeholder={
                        country === "IN"
                          ? 'Try: "2BHK apartment in Andheri West near metro under ₹35,000"'
                          : 'Try: "Furnished 1BHK in Dubai Marina under AED 70,000"'
                      }
                      className="w-full bg-transparent text-sm text-navy outline-none placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => startListening(locale === "hi" ? "hi-IN" : locale === "ar" ? "ar-AE" : "en-IN")}
                      title="Voice Search"
                      className={`rounded-lg p-1.5 ${listening ? "bg-rose-50 text-rose-600 animate-pulse" : "text-slate-400 hover:text-navy"}`}
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-700"
                  >
                    {t("cta_ai")}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={`/search?country=${country}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy shadow-sm hover:bg-slate-50"
                >
                  <Search className="h-4 w-4 text-teal-600" />
                  {t("cta_explore")}
                </Link>
                <span className="text-xs text-slate-500">
                  Direct Owner & Developer Inventory • Mumbai, Bengaluru, Delhi NCR, Dubai & more
                </span>
              </div>
            </motion.div>

            {/* Structured Filter Card */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="lg:col-span-5"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-navy">Quick Discovery Filters</span>
                  <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setCountry("IN")}
                      className={`rounded-md px-2.5 py-1 ${country === "IN" ? "bg-white text-navy shadow-sm" : "text-slate-500"}`}
                    >
                      India (₹)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCountry("AE")}
                      className={`rounded-md px-2.5 py-1 ${country === "AE" ? "bg-white text-navy shadow-sm" : "text-slate-500"}`}
                    >
                      UAE (AED)
                    </button>
                  </div>
                </div>

                {/* Buy / Rent Toggle */}
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setListingType("rent")}
                    className={`rounded-lg py-2 text-xs font-bold transition ${
                      listingType === "rent" ? "bg-navy text-white shadow-sm" : "text-slate-600"
                    }`}
                  >
                    Rent Property
                  </button>
                  <button
                    type="button"
                    onClick={() => setListingType("sale")}
                    className={`rounded-lg py-2 text-xs font-bold transition ${
                      listingType === "sale" ? "bg-navy text-white shadow-sm" : "text-slate-600"
                    }`}
                  >
                    Buy Property
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">City</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-navy outline-none focus:border-teal-500"
                    >
                      <option value="">All {country === "IN" ? "India" : "UAE"} Cities</option>
                      {countryCities.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Max Budget</label>
                      <select
                        value={maxBudget}
                        onChange={(e) => setMaxBudget(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-navy outline-none focus:border-teal-500"
                      >
                        <option value="">Any Budget</option>
                        {budgets.map((b) => (
                          <option key={b.value} value={b.value}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Property Type</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-navy outline-none focus:border-teal-500"
                      >
                        <option value="">All Types</option>
                        <option value="apartment">Apartment / Flat</option>
                        <option value="studio">Studio</option>
                        <option value="villa">Villa / Duplex</option>
                        <option value="penthouse">Penthouse</option>
                        <option value="office">Commercial Office</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-navy py-3 text-sm font-bold text-white transition hover:bg-navy-800"
                >
                  Search Verified Listings
                </button>
              </form>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Featured Listings */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              {country === "IN" ? "India Spotlight" : "UAE & Dubai Spotlight"}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-navy sm:text-3xl">
              Direct Owner & Developer Properties
            </h2>
          </div>
          <Link
            href={`/search?country=${country}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            View all listings <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              ))
            : featured.map((p) => <PropertyCard key={p.id} property={p} />)}
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8 space-y-10">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-card sm:p-12">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">How RAJ ASSOCIATES Works • Made by Raj</p>
            <h2 className="mt-1 text-2xl font-bold text-navy sm:text-3xl">
              Six Specialized AI Agents Under One Orchestrator
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Instead of contacting multiple brokers and repeating your requirements, our AI Real Estate Transaction Agent coordinates the entire lifecycle from discovery to closing.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Search,
                title: "1. Property Search Agent",
                desc: "Understands natural-language queries and matches verified properties in India & Dubai.",
              },
              {
                icon: Building,
                title: "2. Owner Agent",
                desc: "Helps property owners and developers publish listings, manage media, and respond to leads.",
              },
              {
                icon: Handshake,
                title: "3. Negotiation Agent",
                desc: "Facilitates structured rent and purchase offers and counteroffers with explicit user consent.",
              },
              {
                icon: ShieldCheck,
                title: "4. Verification Agent",
                desc: "Checks phone, email, KYC identity, duplicate signatures, and submitted listing evidence.",
              },
              {
                icon: MapPin,
                title: "5. Visit Agent",
                desc: "Coordinates in-person property tours and live video walkthrough schedules.",
              },
              {
                icon: CheckCircle2,
                title: "6. Transaction Agent",
                desc: "Organizes documents, milestone checklists, and transparent service fee receipts.",
              },
            ].map((step) => (
              <div key={step.title} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-5 space-y-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <step.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-navy">{step.title}</h3>
                <p className="text-xs leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits + Owner & Builder CTAs */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl bg-navy p-8 text-white shadow-soft space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-teal-300">
              <Zap className="h-3.5 w-3.5" /> For Property Owners
            </div>
            <h3 className="text-2xl font-bold">List Direct. Keep 100% Control.</h3>
            <p className="text-sm leading-relaxed text-slate-300">
              Upload photos, set your price, let RAJ ASSOCIATES AI screen & qualify tenants or buyers, and review structured offers without paying 1-month brokerage or 2–5% commissions.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/auth/register?role=owner"
                className="rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-bold text-navy hover:bg-teal-400"
              >
                List Your Property
              </Link>
              <Link
                href="/owner"
                className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Owner Dashboard
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-card space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-navy">
              <Building className="h-3.5 w-3.5 text-teal-600" /> For Builders & Developers
            </div>
            <h3 className="text-2xl font-bold text-navy">Publish Projects & Multi-Unit Inventory</h3>
            <p className="text-sm leading-relaxed text-slate-600">
              Launch RERA-registered developments in India or Trakheesi-permitted projects in Dubai. Manage unit availability, capture AI-qualified buyers, and track conversion analytics.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/auth/register?role=builder"
                className="rounded-xl bg-navy px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800"
              >
                Partner as Developer
              </Link>
              <Link
                href="/builder"
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-navy hover:bg-slate-50"
              >
                Builder Portal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* City Quick Discovery */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <h3 className="text-lg font-bold text-navy mb-4">Explore Supported Cities</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {cities.map((c) => (
            <Link
              key={c.id}
              href={`/search?country=${c.country_code}&city=${encodeURIComponent(c.name)}`}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-navy hover:border-teal-400 hover:bg-teal-50/40"
            >
              <span className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                {c.name}
              </span>
              <span className="text-[10px] font-bold text-slate-400">{c.country_code}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
