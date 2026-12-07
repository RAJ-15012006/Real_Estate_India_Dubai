"use client";

import React, { useState } from "react";
import { MessageCircle, Send, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { FloatingAIAgent } from "@/components/FloatingAIAgent";

export default function AgentPage() {
  const [tab, setTab] = useState<"web" | "whatsapp">("web");
  const [waPhone, setWaPhone] = useState("+919820112233");
  const [waInput, setWaInput] = useState("2BHK in Andheri West near metro under ₹35,000");
  const [waReply, setWaReply] = useState<string | null>(null);
  const [waLoading, setWaLoading] = useState(false);

  const testWhatsAppWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaLoading(true);
    try {
      const res = await apiFetch<{ whatsapp_reply_text: string }>("/api/integrations/whatsapp/webhook", {
        method: "POST",
        body: JSON.stringify({ from: waPhone, text: waInput }),
      });
      setWaReply(res.whatsapp_reply_text);
    } catch (err: unknown) {
      setWaReply(err instanceof Error ? err.message : "Failed to reach WhatsApp webhook");
    } finally {
      setWaLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
            <Sparkles className="h-3.5 w-3.5" /> Omnichannel Conversational Discovery
          </div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">RAJ ASSOCIATES AI Property Assistant</h1>
          <p className="text-sm text-slate-600">
            Search live listings across India & UAE, compare options, negotiate, or test the WhatsApp Business AI webhook.
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold self-start">
          <button
            type="button"
            onClick={() => setTab("web")}
            className={`rounded-lg px-3.5 py-2 ${tab === "web" ? "bg-navy text-white" : "text-slate-600"}`}
          >
            Web AI Chat
          </button>
          <button
            type="button"
            onClick={() => setTab("whatsapp")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 ${tab === "whatsapp" ? "bg-teal-600 text-white" : "text-slate-600"}`}
          >
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Bot
          </button>
        </div>
      </div>

      {tab === "web" ? (
        <FloatingAIAgent embedded />
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-navy">
            <MessageCircle className="h-5 w-5 text-teal-600" />
            WhatsApp Business Cloud API Simulator (<code className="text-xs text-teal-700">/api/integrations/whatsapp/webhook</code>)
          </div>
          <form onSubmit={testWhatsAppWebhook} className="grid gap-3 sm:grid-cols-4">
            <input
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="+91 or +971 phone"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
            <input
              value={waInput}
              onChange={(e) => setWaInput(e.target.value)}
              placeholder="Incoming WhatsApp message..."
              className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={waLoading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700"
            >
              <Send className="h-4 w-4" /> {waLoading ? "Sending..." : "Simulate"}
            </button>
          </form>

          {waReply && (
            <div className="rounded-2xl border border-emerald-200 bg-[#E7FFDB] p-4 text-sm text-slate-900 whitespace-pre-wrap shadow-sm">
              {waReply}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
