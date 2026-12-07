"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, Lock, Sparkles, Upload } from "lucide-react";
import { API_BASE, apiFetch, formatPrice, getToken, resolveMediaUrl } from "@/lib/api";
import { Property } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

const propertySchema = z.object({
  country: z.enum(["IN", "AE"]),
  city: z.string().min(2),
  locality: z.string().min(2),
  address_masked: z.string().min(4),
  address_full: z.string().min(6),
  latitude: z.coerce.number(),
  longitude: z.coerce.number(),
  title: z.string().min(5),
  description: z.string().min(15),
  category: z.string(),
  property_group: z.enum(["residential", "commercial"]),
  listing_type: z.enum(["rent", "sale"]),
  price: z.coerce.number().positive(),
  price_period: z.enum(["month", "year", "total"]),
  bedrooms: z.coerce.number().min(0),
  bathrooms: z.coerce.number().min(0),
  built_up_area_sqft: z.coerce.number().positive(),
  carpet_area_sqft: z.coerce.number().optional(),
  furnishing_status: z.enum(["unfurnished", "semi_furnished", "furnished"]),
  parking_spaces: z.coerce.number().min(0),
  maintenance_charges: z.coerce.number().min(0),
  security_deposit: z.coerce.number().min(0),
  nearby_transit: z.string().optional(),
  amenities_csv: z.string().optional(),
  image_url: z.string().optional(),
  rera_or_permit: z.string().optional(),
  project_name: z.string().optional(),
  ownership_doc_submitted: z.boolean().default(false),
});

type PropertyFormValues = z.infer<typeof propertySchema>;

export function PropertyForm({ initialProperty }: { initialProperty?: Property }) {
  const router = useRouter();
  const { cities } = useApp();
  const [previewMode, setPreviewMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docUploadNote, setDocUploadNote] = useState<string | null>(null);
  const [chequesUae, setChequesUae] = useState("4 Cheques");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PropertyFormValues>({
    resolver: zodResolver(propertySchema),
    defaultValues: initialProperty
      ? {
          country: initialProperty.country,
          city: initialProperty.city,
          locality: initialProperty.locality,
          address_masked: initialProperty.address_masked,
          address_full: initialProperty.address,
          latitude: initialProperty.latitude,
          longitude: initialProperty.longitude,
          title: initialProperty.title,
          description: initialProperty.description,
          category: initialProperty.category,
          property_group: initialProperty.property_group,
          listing_type: initialProperty.listing_type,
          price: initialProperty.price,
          price_period: initialProperty.price_period,
          bedrooms: initialProperty.bedrooms,
          bathrooms: initialProperty.bathrooms,
          built_up_area_sqft: initialProperty.built_up_area_sqft,
          carpet_area_sqft: initialProperty.carpet_area_sqft || undefined,
          furnishing_status: initialProperty.furnishing_status as "furnished" | "semi_furnished" | "unfurnished",
          parking_spaces: initialProperty.parking_spaces,
          maintenance_charges: initialProperty.maintenance_charges,
          security_deposit: initialProperty.security_deposit,
          nearby_transit: initialProperty.nearby_transit,
          amenities_csv: initialProperty.amenities.join(", "),
          image_url: initialProperty.images?.[0]?.url || "",
          project_name: initialProperty.project_name || "",
          ownership_doc_submitted: initialProperty.verification?.ownership_docs_submitted || false,
        }
      : {
          country: "IN",
          city: "Mumbai",
          locality: "Powai",
          address_masked: "Near Hiranandani Gardens, Powai, Mumbai",
          address_full: "Flat 501, Emerald Tower, Powai, Mumbai 400076",
          latitude: 19.1176,
          longitude: 72.906,
          category: "apartment",
          property_group: "residential",
          listing_type: "rent",
          price: 42000,
          price_period: "month",
          bedrooms: 2,
          bathrooms: 2,
          built_up_area_sqft: 1050,
          furnishing_status: "furnished",
          parking_spaces: 1,
          maintenance_charges: 3000,
          security_deposit: 120000,
          amenities_csv: "Parking, Gym, Lift, 24x7 Security",
          image_url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
          ownership_doc_submitted: false,
        },
  });

  const watched = watch();
  const countryCities = cities.filter((c) => c.country_code === watched.country);

  useEffect(() => {
    // Keep city valid when switching country on new form
  }, [watched.country]);

  const handleMediaUpload = async (file?: File) => {
    if (!file) return;
    setUploadingMedia(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const token = getToken();
      const res = await fetch(`${API_BASE}/api/uploads/media`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (!res.ok) throw new Error("Media upload failed");
      const data = await res.json();
      setValue("image_url", data.url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Media upload failed");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleDocUpload = async (file?: File) => {
    if (!file) return;
    setUploadingDoc(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const token = getToken();
      const q = initialProperty ? `?property_id=${initialProperty.id}` : "";
      const res = await fetch(`${API_BASE}/api/uploads/kyc${q}`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (!res.ok) throw new Error("Document upload failed");
      const data = await res.json();
      setValue("ownership_doc_submitted", true);
      setDocUploadNote(`Stored privately in vault (${data.protected_ref}). Pending admin verification.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Document upload failed");
    } finally {
      setUploadingDoc(false);
    }
  };

  const onSubmit = async (vals: PropertyFormValues) => {
    setError(null);
    const amenities = (vals.amenities_csv || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const images = vals.image_url ? [{ url: vals.image_url, media_type: "image", caption: vals.title, sort_order: 0 }] : [];

    try {
      if (initialProperty) {
        await apiFetch(`/api/properties/${initialProperty.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: vals.title,
            description: vals.description,
            price: vals.price,
            price_period: vals.price_period,
            furnishing_status: vals.furnishing_status,
            parking_spaces: vals.parking_spaces,
            maintenance_charges: vals.maintenance_charges,
            security_deposit: vals.security_deposit,
            nearby_transit: vals.nearby_transit,
            amenities,
            images,
          }),
        });
        router.push(`/properties/${initialProperty.id}`);
      } else {
        const created = await apiFetch<Property>("/api/properties", {
          method: "POST",
          body: JSON.stringify({
            ...vals,
            amenities,
            images,
            country_specific_data: vals.rera_or_permit ? { regulatory_ref: vals.rera_or_permit } : {},
          }),
        });
        router.push(`/properties/${created.id}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save property");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">{initialProperty ? "Edit Property Listing" : "Publish a New Property"}</h1>
          <p className="text-xs text-slate-500">
            Listings enter moderation & verification checks before receiving a Verified badge.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewMode(!previewMode)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
        >
          <Eye className="h-4 w-4 text-teal-600" />
          {previewMode ? "Back to Edit Form" : "Preview Listing Before Publishing"}
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">{error}</div>}

      {previewMode ? (
        <div className="rounded-3xl border border-teal-200 bg-white p-6 shadow-card space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
            <Sparkles className="h-3.5 w-3.5" /> Live Listing Preview
          </div>
          {watched.image_url && <img src={watched.image_url} alt={watched.title} className="h-64 w-full rounded-2xl object-cover" />}
          <div className="flex flex-wrap justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-navy">{watched.title || "Untitled Listing"}</h2>
              <p className="text-sm text-slate-500">{watched.address_masked} • {watched.city}</p>
            </div>
            <p className="text-2xl font-extrabold text-teal-700">
              {formatPrice(Number(watched.price || 0), watched.country, watched.listing_type, watched.price_period)}
            </p>
          </div>
          <p className="text-sm text-slate-700">{watched.description}</p>
          <div className="text-xs text-slate-500">
            {watched.bedrooms} BHK • {watched.bathrooms} Bath • {watched.built_up_area_sqft} sq.ft • {watched.furnishing_status}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Country</label>
              <select {...register("country")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <option value="IN">India (INR ₹)</option>
                <option value="AE">UAE (AED د.إ)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">City</label>
              <input {...register("city")} list="city-options" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
              <datalist id="city-options">
                {countryCities.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Locality</label>
              <input {...register("locality")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Listing Title</label>
              <input {...register("title")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
              {errors.title && <p className="text-xs text-rose-600 mt-1">{errors.title.message}</p>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Group</label>
                <select {...register("property_group")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs">
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
                <select {...register("category")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs">
                  <option value="apartment">Apartment</option>
                  <option value="flat">Flat</option>
                  <option value="studio">Studio</option>
                  <option value="villa">Villa</option>
                  <option value="bungalow">Bungalow</option>
                  <option value="independent_house">Independent House</option>
                  <option value="penthouse">Penthouse</option>
                  <option value="duplex">Duplex</option>
                  <option value="pg_shared">PG / Shared</option>
                  <option value="office">Office</option>
                  <option value="retail_shop">Retail Shop</option>
                  <option value="warehouse">Warehouse</option>
                  <option value="commercial_building">Commercial Bldg</option>
                  <option value="coworking">Co-working</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Intent</label>
                <select {...register("listing_type")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs">
                  <option value="rent">Rent</option>
                  <option value="sale">Sale</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Description</label>
            <textarea {...register("description")} rows={3} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            {errors.description && <p className="text-xs text-rose-600 mt-1">{errors.description.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Price</label>
              <input type="number" {...register("price")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Period</label>
              <select {...register("price_period")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <option value="month">Per Month</option>
                <option value="year">Per Year</option>
                <option value="total">Total Sale</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Built-up Area (sq.ft)</label>
              <input type="number" {...register("built_up_area_sqft")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Furnishing</label>
              <select {...register("furnishing_status")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <option value="furnished">Furnished</option>
                <option value="semi_furnished">Semi-Furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Bedrooms</label>
              <input type="number" {...register("bedrooms")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Bathrooms</label>
              <input type="number" {...register("bathrooms")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Parking Bays</label>
              <input type="number" {...register("parking_spaces")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Deposit</label>
              <input type="number" {...register("security_deposit")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Public Masked Address</label>
              <input {...register("address_masked")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Full Address (Private until authorized)</label>
              <input {...register("address_full")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Photo / Video URL or Upload File</label>
              <div className="flex gap-2">
                <input {...register("image_url")} className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-teal-600" />
                  {uploadingMedia ? "..." : "Upload"}
                  <input type="file" accept="image/*,video/mp4,video/quicktime" className="hidden" onChange={(e) => handleMediaUpload(e.target.files?.[0])} />
                </label>
              </div>
              {watched.image_url && (
                <img src={resolveMediaUrl(watched.image_url)} alt="Preview" className="mt-2 h-20 w-32 rounded-lg object-cover border border-slate-200" />
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Amenities (comma-separated)</label>
              <input {...register("amenities_csv")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
              {watched.country === "AE" && watched.listing_type === "rent" && (
                <div className="mt-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">UAE Rent Cheques</label>
                  <select value={chequesUae} onChange={(e) => setChequesUae(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                    <option>1 Cheque</option>
                    <option>2 Cheques</option>
                    <option>4 Cheques</option>
                    <option>12 Cheques</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy">
                <Lock className="h-3.5 w-3.5 text-teal-600" /> Private Ownership / Authorization Document Vault
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50">
                <Upload className="h-3.5 w-3.5" />
                {uploadingDoc ? "Encrypting & Storing..." : "Upload Deed / NOC / Title (PDF/IMG)"}
                <input type="file" accept=".pdf,image/*" className="hidden" onChange={(e) => handleDocUpload(e.target.files?.[0])} />
              </label>
            </div>
            {docUploadNote && <p className="text-xs font-medium text-teal-700">{docUploadNote}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Nearby Transit / Metro</label>
              <input {...register("nearby_transit")} placeholder="e.g., DN Nagar Metro (400m)" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                {watched.country === "IN" ? "RERA ID / Society NOC Ref" : "Trakheesi Permit / Ejari Ref"}
              </label>
              <input {...register("rera_or_permit")} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input type="checkbox" {...register("ownership_doc_submitted")} className="rounded border-slate-300" />
            I confirm ownership/authorization documents are attached for moderation review (stored privately, never exposed publicly).
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <Link href="/owner/listings" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-navy px-6 py-2.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              {isSubmitting ? "Saving..." : initialProperty ? "Save Changes" : "Publish Property"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
