"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, Layers, MapPin, Navigation } from "lucide-react";
import { formatPrice } from "@/lib/api";
import { Property } from "@/lib/types";

interface InteractiveMapProps {
  properties: Property[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

export function InteractiveMap({ properties, selectedId, onSelect }: InteractiveMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mapLayer, setMapLayer] = useState<"pins" | "osm">("pins");
  const activeId = selectedId || hoveredId || properties[0]?.id || null;

  const coords = useMemo(() => {
    if (!properties.length) return [];
    const lats = properties.map((p) => p.latitude);
    const lngs = properties.map((p) => p.longitude);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(0.02, maxLat - minLat);
    const lngSpan = Math.max(0.02, maxLng - minLng);

    return properties.map((p) => {
      const x = 12 + ((p.longitude - minLng) / lngSpan) * 76;
      const y = 84 - ((p.latitude - minLat) / latSpan) * 68;
      return { property: p, x, y };
    });
  }, [properties]);

  const activeProp = properties.find((p) => p.id === activeId) || properties[0];

  const osmEmbedUrl = activeProp
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${activeProp.longitude - 0.02}%2C${activeProp.latitude - 0.015}%2C${activeProp.longitude + 0.02}%2C${activeProp.latitude + 0.015}&layer=mapnik&marker=${activeProp.latitude}%2C${activeProp.longitude}`
    : "";

  return (
    <div className="relative flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-card">
      {/* Map Grid Canvas */}
      <div className="relative flex-1 overflow-hidden bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:22px_22px] bg-slate-50">
        <div className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-navy shadow-sm">
          <Navigation className="h-3.5 w-3.5 text-teal-600" />
          {properties.length} properties plotted
        </div>

        <button
          type="button"
          onClick={() => setMapLayer(mapLayer === "pins" ? "osm" : "pins")}
          className="absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-navy shadow-sm hover:bg-teal-50"
        >
          <Layers className="h-3.5 w-3.5 text-teal-600" />
          {mapLayer === "pins" ? "Street Map (OSM)" : "Price Pins View"}
        </button>

        {mapLayer === "osm" && activeProp ? (
          <iframe title="OpenStreetMap View" src={osmEmbedUrl} className="h-full w-full border-0" loading="lazy" />
        ) : (
          <>
            {/* Stylized waterways & transit corridors */}
            <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-40" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M 0,72 Q 35,58 65,68 T 100,52" fill="none" stroke="#99F6E4" strokeWidth="4" />
              <path d="M 10,0 Q 32,45 55,100" fill="none" stroke="#CBD5E1" strokeWidth="0.9" strokeDasharray="2 2" />
              <path d="M 0,32 Q 52,25 100,40" fill="none" stroke="#CBD5E1" strokeWidth="0.9" strokeDasharray="2 2" />
            </svg>

            {coords.map(({ property, x, y }) => {
              const isActive = property.id === activeId;
              return (
                <button
                  key={property.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(property.id)}
                  onClick={() => onSelect?.(property.id)}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-md transition ${
                    isActive
                      ? "z-20 scale-110 border-teal-700 bg-teal-600 text-white"
                      : "z-10 border-slate-300 bg-white text-navy hover:z-20 hover:border-teal-500"
                  }`}
                >
                  {formatPrice(property.price, property.country, property.listing_type, property.price_period)}
                </button>
              );
            })}

            {!properties.length && (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No properties match the current map bounds.
              </div>
            )}
          </>
        )}
      </div>

      {/* Selected Pin Preview Bar */}
      {activeProp && (
        <div className="flex items-center justify-between gap-4 border-t border-slate-200 bg-white p-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-teal-700 font-semibold">
              <MapPin className="h-3.5 w-3.5" />
              {activeProp.locality}, {activeProp.city}
            </div>
            <p className="truncate text-sm font-bold text-navy">{activeProp.title}</p>
            <p className="text-xs text-slate-500">
              {formatPrice(activeProp.price, activeProp.country, activeProp.listing_type, activeProp.price_period)} • {activeProp.built_up_area_sqft} sq.ft • {activeProp.nearby_transit || "Direct Owner"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={`https://www.openstreetmap.org/?mlat=${activeProp.latitude}&mlon=${activeProp.longitude}#map=15/${activeProp.latitude}/${activeProp.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              OSM <ExternalLink className="h-3 w-3" />
            </a>
            <Link
              href={`/properties/${activeProp.id}`}
              className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
            >
              Open Listing
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
