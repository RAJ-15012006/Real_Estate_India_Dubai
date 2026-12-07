"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  GitCompareArrows,
  Handshake,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  TrainFront,
} from "lucide-react";
import { apiFetch, formatPrice, resolveMediaUrl, verificationBadgeInfo } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

export default function PropertyDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, compareIds, toggleCompare, openChatWithPrompt } = useApp();
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);

  // Interactive modals/panels
  const [offerAmount, setOfferAmount] = useState("");
  const [offerNote, setOfferNote] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [visitSlot, setVisitSlot] = useState("11:00 AM - 12:00 PM");
  const [visitMode, setVisitMode] = useState<"in_person" | "live_video">("in_person");
  const [reportReason, setReportReason] = useState("suspicious_price");
  const [reportDetails, setReportDetails] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Property>(`/api/properties/${id}`)
      .then((res) => {
        setProperty(res);
        setOfferAmount(String(Math.round(res.price * 0.92)));
      })
      .catch(() => setProperty(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="mx-auto max-w-6xl p-12 text-center text-sm text-slate-500">Loading property...</div>;
  if (!property) return <div className="mx-auto max-w-6xl p-12 text-center text-sm text-rose-600">Property not found.</div>;

  const badge = verificationBadgeInfo(property.verification_status);
  const ver = property.verification;
  const isCompared = compareIds.includes(property.id);

  const submitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return (window.location.href = "/auth/login");
    try {
      await apiFetch("/api/offers", {
        method: "POST",
        body: JSON.stringify({ property_id: property.id, offered_price: Number(offerAmount), note: offerNote }),
      });
      setFeedback("Structured offer submitted to the owner! Track progress in Negotiations.");
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : "Failed to submit offer.");
    }
  };

  const submitVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return (window.location.href = "/auth/login");
    try {
      await apiFetch("/api/visits", {
        method: "POST",
        body: JSON.stringify({
          property_id: property.id,
          preferred_date: visitDate || new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
          preferred_time_slot: visitSlot,
          visit_mode: visitMode,
        }),
      });
      setFeedback("Visit request sent directly to the property owner!");
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : "Could not schedule visit.");
    }
  };

  const contactOwner = async () => {
    if (!user) return (window.location.href = "/auth/login");
    try {
      await apiFetch("/api/conversations", {
        method: "POST",
        body: JSON.stringify({
          property_id: property.id,
          initial_message: `Hello, I am interested in "${property.title}" in ${property.locality}. Is it available and when can I schedule a visit?`,
        }),
      });
      setFeedback("Direct enquiry sent to owner! Open Messages to continue chatting.");
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : "Failed to initiate chat.");
    }
  };

  const submitReport = async () => {
    if (!user) return (window.location.href = "/auth/login");
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({ property_id: property.id, reason: reportReason, details: reportDetails }),
      });
      setFeedback("Report logged with RAJ ASSOCIATES Trust & Safety moderation queue.");
      setReportDetails("");
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : "Could not submit report.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/search" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy">
          <ArrowLeft className="h-4 w-4" /> Back to Explore
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleCompare(property.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              isCompared ? "border-teal-600 bg-teal-50 text-teal-700" : "border-slate-200 bg-white text-navy"
            }`}
          >
            <GitCompareArrows className="h-4 w-4" />
            {isCompared ? "Added to Compare" : "Compare"}
          </button>
          <button
            type="button"
            onClick={() =>
              openChatWithPrompt(`Analyze "${property.title}" in ${property.locality} and help me negotiate or compare it.`)
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Sparkles className="h-4 w-4" /> Ask AI About This Home
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Gallery & Specs */}
        <div className="lg:col-span-8 space-y-6">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card">
            <div className="relative h-80 sm:h-[420px] bg-slate-900">
              <img
                src={resolveMediaUrl(property.images?.[activeImage]?.url) || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"}
                alt={property.title}
                className="h-full w-full object-cover"
              />
              <span className={`absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold backdrop-blur ${badge.colorClass}`}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {badge.label}
              </span>
            </div>
            {property.images && property.images.length > 1 && (
              <div className="flex gap-2 p-3 bg-slate-50 overflow-x-auto">
                {property.images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 ${
                      activeImage === i ? "border-teal-600" : "border-transparent opacity-70"
                    }`}
                  >
                    <img src={resolveMediaUrl(img.url)} alt={img.caption} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Core Details */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  {property.category.replace("_", " ")} • {property.listing_type === "rent" ? "For Rent" : "For Sale"}
                </p>
                <h1 className="mt-1 text-2xl font-bold text-navy sm:text-3xl">{property.title}</h1>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                  <MapPin className="h-4 w-4 text-teal-600" />
                  {property.address}
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-extrabold text-navy">
                  {formatPrice(property.price, property.country, property.listing_type, property.price_period)}
                </p>
                <p className="text-xs text-slate-500">
                  {property.currency_symbol}{property.price_per_sqft}/sq.ft • Zero Traditional Brokerage
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-2xl bg-slate-50 p-4 text-sm">
              <div><span className="block text-xs text-slate-500">Configuration</span><strong className="text-navy">{property.bedrooms === 0 ? "Studio" : `${property.bedrooms} BHK`} • {property.bathrooms} Bath</strong></div>
              <div><span className="block text-xs text-slate-500">Built-up / Carpet</span><strong className="text-navy">{property.built_up_area_sqft} / {property.carpet_area_sqft || "—"} sqft</strong></div>
              <div><span className="block text-xs text-slate-500">Furnishing</span><strong className="text-navy capitalize">{property.furnishing_status.replace("_", " ")}</strong></div>
              <div><span className="block text-xs text-slate-500">Parking & Deposit</span><strong className="text-navy">{property.parking_spaces} Slot • {property.currency_symbol}{property.security_deposit.toLocaleString()}</strong></div>
            </div>

            <div>
              <h2 className="text-base font-bold text-navy">About this Property</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{property.description}</p>
            </div>

            {property.nearby_transit && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-navy">
                <TrainFront className="h-4 w-4 text-teal-600" />
                <span><strong>Nearby Transit:</strong> {property.nearby_transit}</span>
              </div>
            )}

            <div>
              <h2 className="text-base font-bold text-navy mb-2">Amenities</h2>
              <div className="flex flex-wrap gap-2">
                {property.amenities.map((a) => (
                  <span key={a} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-navy">
                    {a}
                  </span>
                ))}
              </div>
            </div>

            {/* Verification Breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  Verification & Anti-Fraud Signals
                </h3>
                <span className="text-xs font-semibold text-slate-500">Listed by {property.owner_name}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                {[
                  ["Email Verified", ver.email_verified],
                  ["Phone Verified", ver.phone_verified],
                  ["Identity KYC", ver.identity_verified],
                  ["Ownership Docs Submitted", ver.ownership_docs_submitted],
                  ["Auth Reviewed", ver.ownership_auth_reviewed],
                  ["Moderation Reviewed", ver.moderation_reviewed],
                  ["Builder Checked", ver.builder_credentials_reviewed],
                  ["Visit Confirmed", ver.visit_confirmed],
                ].map(([label, ok]) => (
                  <div key={String(label)} className="flex items-center gap-1.5">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${ok ? "text-teal-600" : "text-slate-300"}`} />
                    <span className={ok ? "text-navy font-medium" : "text-slate-400"}>{String(label)}</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500 border-t border-slate-200 pt-2">
                {ver.disclaimer}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Direct Owner Connection, AI Negotiation, Visit & Report */}
        <div className="lg:col-span-4 space-y-5">
          {/* Contact Owner */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-card space-y-3">
            <h3 className="text-base font-bold text-navy">Direct Owner Connection</h3>
            <p className="text-xs text-slate-500">
              Your phone & email remain masked until you authorize sharing. Zero brokerage fees.
            </p>
            <button
              type="button"
              onClick={contactOwner}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy py-2.5 text-sm font-bold text-white hover:bg-navy-800"
            >
              <MessageSquare className="h-4 w-4 text-teal-400" />
              Message Owner Directly
            </button>
          </div>

          {/* Make AI-Assisted Offer */}
          <form onSubmit={submitOffer} className="rounded-3xl border border-teal-200 bg-teal-50/40 p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-navy">
              <Handshake className="h-4 w-4 text-teal-600" />
              Propose Price / AI Negotiation
            </div>
            <p className="text-xs text-slate-600">
              Asking: {formatPrice(property.price, property.country, property.listing_type, property.price_period)}
            </p>
            <input
              type="number"
              required
              value={offerAmount}
              onChange={(e) => setOfferAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy"
              placeholder="Your target offer"
            />
            <input
              type="text"
              value={offerNote}
              onChange={(e) => setOfferNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-navy"
              placeholder="Optional terms (e.g. 11-month lease, immediate move-in)"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
            >
              Send Structured Offer
            </button>
          </form>

          {/* Schedule Visit */}
          <form onSubmit={submitVisit} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-card space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-navy">
              <Calendar className="h-4 w-4 text-teal-600" />
              Schedule Property Visit
            </div>
            <input
              type="date"
              required
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-navy"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={visitSlot}
                onChange={(e) => setVisitSlot(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-navy"
              >
                <option>10:00 AM - 11:00 AM</option>
                <option>11:00 AM - 12:00 PM</option>
                <option>04:00 PM - 05:00 PM</option>
                <option>06:00 PM - 07:00 PM</option>
              </select>
              <select
                value={visitMode}
                onChange={(e) => setVisitMode(e.target.value as "in_person" | "live_video")}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-navy"
              >
                <option value="in_person">In-Person Tour</option>
                <option value="live_video">Live Video Tour</option>
              </select>
            </div>
            <button type="submit" className="w-full rounded-xl border border-navy bg-white py-2 text-xs font-bold text-navy hover:bg-slate-50">
              Request Visit Slot
            </button>
          </form>

          {/* Report Listing */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              Report Suspicious Listing or Broker Impersonation
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="broker_impersonation">Suspected Broker Impersonation</option>
              <option value="suspicious_price">Suspicious / Bait Price</option>
              <option value="duplicate">Duplicate Listing</option>
              <option value="fake_listing">Inaccurate Photos / Details</option>
            </select>
            <input
              type="text"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional details for moderation team..."
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={submitReport}
              className="w-full rounded-lg bg-rose-50 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Submit Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
