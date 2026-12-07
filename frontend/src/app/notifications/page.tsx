"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/components/AppProvider";

interface NotificationItem {
  id: string;
  category: string;
  title: string;
  body: string;
  link_url?: string;
  is_read: boolean;
  created_at: string;
}

interface AlertItem {
  id: string;
  label: string;
  natural_query: string;
  country: string;
  city?: string;
  max_budget?: number;
  alert_channels: string[];
}

export default function NotificationsPage() {
  const { user, country } = useApp();
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [label, setLabel] = useState("");
  const [city, setCity] = useState("");
  const [maxBudget, setMaxBudget] = useState("");

  const load = () => {
    apiFetch<{ items: NotificationItem[] }>("/api/notifications").then((r) => setNotifs(r.items || [])).catch(() => {});
    apiFetch<{ items: AlertItem[] }>("/api/alerts").then((r) => setAlerts(r.items || [])).catch(() => {});
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  const markRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const addAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    await apiFetch("/api/alerts", {
      method: "POST",
      body: JSON.stringify({
        label,
        country,
        city: city || null,
        max_budget: maxBudget ? Number(maxBudget) : null,
        alert_channels: ["in_app", "email"],
      }),
    });
    setLabel("");
    setCity("");
    setMaxBudget("");
    load();
  };

  const removeAlert = async (id: string) => {
    await apiFetch(`/api/alerts/${id}`, { method: "DELETE" });
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <Bell className="mx-auto h-10 w-10 text-teal-600" />
        <h1 className="text-xl font-bold text-navy">Sign in to view Notifications & Property Alerts</h1>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12">
      <div className="lg:col-span-7 space-y-4">
        <h1 className="text-2xl font-bold text-navy">Notifications</h1>
        <div className="space-y-3">
          {notifs.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 transition ${
                n.is_read ? "border-slate-200 bg-white" : "border-teal-300 bg-teal-50/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">{n.category}</span>
                  <p className="text-sm font-bold text-navy">{n.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-navy"
                  >
                    Mark read
                  </button>
                )}
              </div>
              {n.link_url && (
                <Link href={n.link_url} className="mt-2 inline-block text-xs font-semibold text-teal-700 hover:underline">
                  Open →
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Personalized Property Alerts */}
      <div className="lg:col-span-5 space-y-4">
        <h2 className="text-xl font-bold text-navy">Personalized Property Alerts</h2>
        <form onSubmit={addAlert} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <p className="text-xs font-semibold text-slate-600">Create Instant Match Alert (In-App & Email)</p>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
            placeholder="e.g., Furnished 1BHK in Dubai Marina under AED 70k"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City (e.g., Dubai, Mumbai)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            />
            <input
              type="number"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              placeholder="Max Budget"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            />
          </div>
          <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy py-2.5 text-xs font-bold text-white">
            <Plus className="h-3.5 w-3.5" /> Save Alert
          </button>
        </form>

        <div className="space-y-2.5">
          {alerts.map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
              <div>
                <p className="text-sm font-bold text-navy">{a.label}</p>
                <p className="text-xs text-slate-500">
                  {a.country} {a.city ? `• ${a.city}` : ""} {a.max_budget ? `• Max ${a.max_budget.toLocaleString()}` : ""} • Channels: {a.alert_channels.join(", ")}
                </p>
              </div>
              <button type="button" onClick={() => removeAlert(a.id)} className="text-slate-400 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
