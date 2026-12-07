import { CountryCode } from "./types";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function resolveMediaUrl(url?: string): string {
  if (!url) return "";
  if (url.startsWith("/api/")) return `${API_BASE}${url}`;
  return url;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("keyora_token");
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || data.message || msg;
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export function formatPrice(
  price: number,
  country: CountryCode | string,
  listingType?: string,
  period?: string,
  locale: string = "en"
): string {
  const isIN = country === "IN";
  const sym = isIN ? "₹" : locale === "ar" ? "د.إ " : "AED ";
  let formatted = "";

  if (isIN) {
    if (price >= 10000000) {
      formatted = `${sym}${(price / 10000000).toFixed(2)} Cr`;
    } else if (price >= 100000 && listingType === "sale") {
      formatted = `${sym}${(price / 100000).toFixed(2)} L`;
    } else {
      formatted = `${sym}${price.toLocaleString("en-IN")}`;
    }
  } else {
    formatted = `${sym}${price.toLocaleString("en-AE")}`;
  }

  if (listingType === "rent" && period && period !== "total") {
    return `${formatted}/${period === "month" ? "mo" : "yr"}`;
  }
  return formatted;
}

export function verificationBadgeInfo(status: string): { label: string; colorClass: string } {
  switch (status) {
    case "verified_under_defined_checks":
      return { label: "Verified (Defined Checks)", colorClass: "bg-teal-50 text-teal-700 border-teal-200" };
    case "partially_verified":
      return { label: "Partially Verified", colorClass: "bg-amber-50 text-amber-700 border-amber-200" };
    case "verification_pending":
      return { label: "Verification Pending", colorClass: "bg-slate-100 text-slate-600 border-slate-200" };
    case "rejected":
    case "suspended":
      return { label: status.toUpperCase(), colorClass: "bg-rose-50 text-rose-700 border-rose-200" };
    default:
      return { label: "Unverified", colorClass: "bg-slate-100 text-slate-500 border-slate-200" };
  }
}

export const WS_BASE = API_BASE.replace(/^http/, "ws");
