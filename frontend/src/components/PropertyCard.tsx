"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bath,
  BedDouble,
  CheckCircle2,
  GitCompareArrows,
  Heart,
  MapPin,
  Maximize2,
  Share2,
  ShieldCheck,
  Sparkles,
  TrainFront,
} from "lucide-react";
import { apiFetch, formatPrice, resolveMediaUrl, verificationBadgeInfo } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "./AppProvider";

interface PropertyCardProps {
  property: Property;
  compact?: boolean;
  onSaveToggle?: (id: string, saved: boolean) => void;
}

export function PropertyCard({ property, compact = false, onSaveToggle }: PropertyCardProps) {
  const { user, locale, compareIds, toggleCompare, openChatWithPrompt } = useApp();
  const [saved, setSaved] = useState(property.is_saved);
  const [imgError, setImgError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSaved(property.is_saved);
  }, [property.is_saved]);

  const isCompared = compareIds.includes(property.id);
  const badge = verificationBadgeInfo(property.verification_status);
  const imgUrl = resolveMediaUrl(property.images?.[0]?.url);

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/properties/${property.id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: property.title, text: `Check out ${property.title} on RAJ ASSOCIATES`, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      window.location.href = "/auth/login";
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(`/api/properties/${property.id}/save`, {
        method: "POST",
      });
      setSaved(res.saved);
      onSaveToggle?.(property.id, res.saved);
    } catch {
      // ignore
    }
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-soft">
      {/* Image */}
      <Link href={`/properties/${property.id}`} className={`relative block overflow-hidden bg-slate-100 ${compact ? "h-40" : "h-52"}`}>
        {imgUrl && !imgError ? (
          <img
            src={imgUrl}
            alt={property.title}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-navy to-teal-900 p-4 text-center text-white">
            <span className="text-xs uppercase tracking-widest text-teal-300">{property.city}</span>
            <span className="mt-1 text-sm font-semibold">{property.locality}</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-navy/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">
            {property.listing_type === "rent" ? "For Rent" : "For Sale"}
          </span>
          {property.is_featured && (
            <span className="rounded-full bg-teal-600/95 px-2.5 py-1 text-[11px] font-semibold text-white">
              Featured
            </span>
          )}
        </div>

        <div className="absolute right-3 top-3 flex gap-1.5">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share property"
            title={copied ? "Link copied!" : "Share listing"}
            className="rounded-full bg-white/90 p-2 text-slate-700 backdrop-blur transition hover:bg-white"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleSave}
            aria-label="Save property"
            className={`rounded-full p-2 backdrop-blur transition ${
              saved ? "bg-rose-500 text-white" : "bg-white/90 text-slate-700 hover:bg-white"
            }`}
          >
            <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
          </button>
        </div>

        {property.ai_match_score && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-teal-600/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
            <Sparkles className="h-3 w-3" />
            {property.ai_match_score}% AI Match
          </div>
        )}
      </Link>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-lg font-bold text-navy">
              {formatPrice(property.price, property.country, property.listing_type, property.price_period, locale)}
            </p>
            <p className="text-[11px] text-slate-500">
              {property.country === "IN" ? "₹" : locale === "ar" ? "د.إ " : "AED "}
              {property.price_per_sqft.toLocaleString()} / sq.ft • Direct {property.owner_role === "builder" ? "Developer" : "Owner"}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.colorClass}`}>
            <ShieldCheck className="h-3 w-3" />
            {property.verification_status === "verified_under_defined_checks" ? "Verified" : "Pending"}
          </span>
        </div>

        <Link href={`/properties/${property.id}`} className="mt-2 line-clamp-1 text-sm font-semibold text-navy hover:text-teal-700">
          {property.title}
        </Link>

        <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span className="truncate">{property.locality}, {property.city}</span>
        </div>

        {/* Key Specs */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2 text-xs text-slate-700">
          <div className="flex items-center gap-1">
            <BedDouble className="h-3.5 w-3.5 text-slate-400" />
            <span>{property.bedrooms === 0 ? "Studio" : `${property.bedrooms} BHK`}</span>
          </div>
          <div className="flex items-center gap-1">
            <Bath className="h-3.5 w-3.5 text-slate-400" />
            <span>{property.bathrooms} Bath</span>
          </div>
          <div className="flex items-center gap-1">
            <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
            <span>{property.built_up_area_sqft} sqft</span>
          </div>
        </div>

        {property.nearby_transit && !compact && (
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-600">
            <TrainFront className="h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span className="truncate">{property.nearby_transit}</span>
          </div>
        )}

        {property.ai_match_reasons && property.ai_match_reasons.length > 0 && (
          <div className="mt-2.5 space-y-1 rounded-lg bg-teal-50/70 p-2">
            {property.ai_match_reasons.slice(0, 2).map((r) => (
              <div key={r} className="flex items-center gap-1.5 text-[11px] text-teal-900">
                <CheckCircle2 className="h-3 w-3 shrink-0 text-teal-600" />
                <span className="truncate">{r}</span>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="mt-auto flex items-center gap-2 pt-4">
          <Link
            href={`/properties/${property.id}`}
            className="flex-1 rounded-xl bg-navy px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-navy-800"
          >
            View Details
          </Link>
          <button
            type="button"
            onClick={() => toggleCompare(property.id)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              isCompared
                ? "border-teal-600 bg-teal-50 text-teal-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            {isCompared ? "Added" : "Compare"}
          </button>
          {!compact && (
            <button
              type="button"
              onClick={() =>
                openChatWithPrompt(`Tell me about "${property.title}" in ${property.locality} and help me negotiate or contact the owner.`)
              }
              title="Ask AI Assistant"
              className="rounded-xl border border-teal-200 bg-teal-50 p-2 text-teal-700 hover:bg-teal-100"
            >
              <Sparkles className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
