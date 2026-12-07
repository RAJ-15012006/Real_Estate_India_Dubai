"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Calendar,
  CheckCircle2,
  GitCompareArrows,
  Handshake,
  MessageSquare,
  Mic,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { apiFetch, formatPrice, resolveMediaUrl } from "@/lib/api";
import { useVoiceInput } from "@/lib/useVoiceInput";
import { AgentMessage, AgentPayload } from "@/lib/types";
import { useApp } from "./AppProvider";

const SUGGESTED_PROMPTS_IN = [
  "I want a furnished 2BHK in Powai, Mumbai, under ₹45,000 with parking and a gym.",
  "Find a 2BHK in Andheri West near a metro station under ₹35,000 per month.",
  "Compare top Mumbai apartments near metro.",
];

const SUGGESTED_PROMPTS_AE = [
  "Find a furnished 1BHK apartment under AED 70,000 annually in Dubai Marina.",
  "Notify me whenever a furnished 1BHK under AED 70,000 becomes available in Dubai Marina.",
  "Show luxury properties for sale in Downtown Dubai or Palm Jumeirah.",
];

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const isQuote = line.startsWith("> ");
    const cleanLine = isQuote ? line.slice(2) : line;
    const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g);
    const renderedParts = parts.map((part, pIdx) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={pIdx} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={pIdx}>{part}</React.Fragment>;
    });

    return (
      <React.Fragment key={lineIdx}>
        {isQuote ? (
          <span className="my-1 block border-l-2 border-teal-500 pl-2.5 italic text-slate-600">{renderedParts}</span>
        ) : (
          <span>{renderedParts}</span>
        )}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export function FloatingAIAgent({ embedded = false }: { embedded?: boolean }) {
  const {
    user,
    country,
    locale,
    isChatOpen,
    setIsChatOpen,
    pendingChatPrompt,
    clearPendingPrompt,
    toggleCompare,
    compareIds,
  } = useApp();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [engineLabel, setEngineLabel] = useState("Local Grounded AI (No API Key)");
  const { listening, startListening } = useVoiceInput((text) => setInput((prev) => (prev ? `${prev} ${text}` : text)));
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<AgentMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm **RAJ ASSOCIATES AI Property Assistant** (Made by Raj). Tell me what you're looking to rent, buy, or list across India and the UAE — I coordinate search, verification, owner outreach, visits, and price negotiation directly.",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<{ label: string }>("/api/agent/status")
      .then((res) => {
        if (res.label) setEngineLabel(res.label);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text: string, actionContext?: Record<string, unknown>) => {
    if (!text.trim() || loading) return;
    const userMsg: AgentMessage = { id: `u-${Date.now()}`, role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    try {
      const res = await apiFetch<{ session_id: string; reply: string; payload: AgentPayload }>("/api/agent/chat", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          session_id: sessionId,
          country_context: country,
          action_context: actionContext,
        }),
      });
      setSessionId(res.session_id);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          payload: res.payload,
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: err instanceof Error ? err.message : "Could not reach AI Property Assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingChatPrompt) {
      const p = pendingChatPrompt;
      clearPendingPrompt();
      sendMessage(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingChatPrompt]);

  const handleConfirmOffer = (prompt: NonNullable<AgentPayload["offer_prompt"]>) => {
    if (!user) {
      window.location.href = "/auth/login";
      return;
    }
    sendMessage(`Yes, please send my offer of ${prompt.currency} ${prompt.offered_price} to the owner.`, {
      intent: "negotiate",
      property_id: prompt.property_id,
      consent_confirmed: true,
    });
  };

  const handleConfirmOutreach = (prompt: NonNullable<AgentPayload["outreach_prompt"]>) => {
    if (!user) {
      window.location.href = "/auth/login";
      return;
    }
    sendMessage(`Yes, send this enquiry to the owner of ${prompt.property_title || "the property"}.`, {
      intent: "contact_owner",
      property_id: prompt.property_id,
      consent_confirmed: true,
      custom_message: prompt.draft_message,
    });
  };

  const prompts = country === "AE" ? SUGGESTED_PROMPTS_AE : SUGGESTED_PROMPTS_IN;

  const chatBody = (
    <div className={`flex flex-col bg-white ${embedded ? "h-[680px] rounded-2xl border border-slate-200 shadow-card" : "h-full"}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-navy px-4 py-3 text-white rounded-t-2xl">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">AI Property Assistant</p>
            <p className="text-[11px] text-teal-300">{engineLabel}</p>
          </div>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={() => setIsChatOpen(false)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close AI chat"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4">
        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[90%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-navy text-white rounded-br-sm"
                  : "border border-slate-200 bg-white text-slate-800 shadow-sm rounded-bl-sm"
              }`}
            >
              {renderFormattedText(m.content)}
            </div>

            {/* Inline Property Cards */}
            {m.payload?.property_cards && m.payload.property_cards.length > 0 && (
              <div className="mt-3 w-full space-y-2.5">
                {m.payload.property_cards.map((prop) => (
                  <div
                    key={prop.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-teal-400"
                  >
                    <div className="flex gap-3">
                      <img
                        src={resolveMediaUrl(prop.images?.[0]?.url) || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80"}
                        alt={prop.title}
                        className="h-20 w-24 shrink-0 rounded-lg object-cover bg-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-xs font-bold text-navy">{prop.title}</p>
                          {prop.ai_match_score && (
                            <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                              {prop.ai_match_score}% Match
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {prop.locality}, {prop.city} • {prop.bedrooms === 0 ? "Studio" : `${prop.bedrooms}BHK`} • {prop.built_up_area_sqft} sqft
                        </p>
                        <p className="mt-1 text-sm font-bold text-teal-700">
                          {formatPrice(prop.price, prop.country, prop.listing_type, prop.price_period, locale)}
                        </p>
                        {prop.ai_match_reasons && prop.ai_match_reasons.length > 0 && (
                          <p className="mt-1 truncate text-[11px] text-slate-600">
                            ✓ {prop.ai_match_reasons.join(" • ")}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                      <Link
                        href={`/properties/${prop.id}`}
                        className="rounded-lg bg-navy px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-navy-800"
                      >
                        View Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleCompare(prop.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          compareIds.includes(prop.id)
                            ? "border-teal-600 bg-teal-50 text-teal-700"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <GitCompareArrows className="h-3 w-3" />
                        {compareIds.includes(prop.id) ? "In Compare" : "Compare"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendMessage(`Contact owner for ${prop.title}`, {
                            intent: "contact_owner",
                            property_id: prop.id,
                            consent_confirmed: false,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <MessageSquare className="h-3 w-3" />
                        Contact Owner
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendMessage(`Negotiate ${prop.title} to ${prop.currency} ${Math.round(prop.price * 0.9)}`, {
                            intent: "negotiate",
                            property_id: prop.id,
                            consent_confirmed: false,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <Handshake className="h-3 w-3" />
                        Negotiate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Inline Comparison Table */}
            {m.payload?.comparison && (
              <div className="mt-3 w-full overflow-x-auto rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <p className="text-xs font-bold text-navy mb-2">AI Side-by-Side Comparison</p>
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-2">Property</th>
                      <th className="py-1.5 pr-2">Price</th>
                      <th className="py-1.5 pr-2">Size</th>
                      <th className="py-1.5">Transit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {m.payload.comparison.rows.map((r) => (
                      <tr key={String(r.id)} className="border-b border-slate-100 last:border-0">
                        <td className="py-1.5 pr-2 font-semibold text-navy">{String(r.title)}</td>
                        <td className="py-1.5 pr-2 text-teal-700 font-semibold">{String(r.price_display)}</td>
                        <td className="py-1.5 pr-2">{String(r.built_up_area_sqft)} sqft</td>
                        <td className="py-1.5">{String(r.nearby_transit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-2 space-y-1 text-[11px] text-slate-600">
                  {m.payload.comparison.tradeoffs.map((t, idx) => (
                    <p key={idx}>• {t.replace(/\*\*/g, "")}</p>
                  ))}
                </div>
              </div>
            )}

            {/* Consent-Gated Offer Card */}
            {m.payload?.offer_prompt && (
              <div className="mt-3 w-full rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                  <Handshake className="h-4 w-4 text-teal-700" />
                  Structured AI Negotiation Proposal
                </div>
                <p className="mt-1 text-xs text-slate-700">
                  Property: <span className="font-semibold">{m.payload.offer_prompt.property_title}</span>
                  <br />
                  Offer: <span className="font-bold text-teal-800">{m.payload.offer_prompt.currency} {m.payload.offer_prompt.offered_price.toLocaleString()}</span> (Asking: {m.payload.offer_prompt.currency} {m.payload.offer_prompt.asking_price.toLocaleString()})
                </p>
                {m.payload.offer_prompt.requires_consent ? (
                  <button
                    type="button"
                    onClick={() => handleConfirmOffer(m.payload!.offer_prompt!)}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm & Send Offer to Owner
                  </button>
                ) : (
                  <Link
                    href="/negotiations"
                    className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline"
                  >
                    Track in Negotiation Dashboard <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}

            {/* Consent-Gated Owner Outreach Card */}
            {m.payload?.outreach_prompt && (
              <div className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-navy">
                  <Calendar className="h-4 w-4 text-teal-600" />
                  Direct Owner Outreach
                </div>
                {m.payload.outreach_prompt.requires_consent ? (
                  <button
                    type="button"
                    onClick={() => handleConfirmOutreach(m.payload!.outreach_prompt!)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Authorize & Send Message
                  </button>
                ) : (
                  <Link
                    href="/messages"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Open Direct Messages <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Sparkles className="h-3.5 w-3.5 animate-pulse text-teal-600" />
            Searching live database & analyzing matches...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-3 py-2">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendMessage(p)}
            className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
          >
            {p.length > 48 ? `${p.slice(0, 48)}...` : p}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 rounded-b-2xl"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. '2BHK in Powai under ₹45,000 with gym'..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-navy outline-none focus:border-teal-500 focus:bg-white"
        />
        <button
          type="button"
          onClick={() => startListening(locale === "hi" ? "hi-IN" : locale === "ar" ? "ar-AE" : "en-IN")}
          title="Voice Search"
          aria-label="Voice Search"
          className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
            listening ? "border-rose-400 bg-rose-50 text-rose-600 animate-pulse" : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Mic className="h-4 w-4" />
        </button>
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white transition hover:bg-teal-700 disabled:opacity-40"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );

  if (embedded) return chatBody;

  return (
    <>
      {!isChatOpen && (
        <button
          type="button"
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-full bg-navy px-4 py-3 text-sm font-semibold text-white shadow-xl ring-4 ring-teal-500/20 transition hover:scale-105 hover:bg-navy-800"
        >
          <Sparkles className="h-4 w-4 text-teal-400" />
          <span>AI Property Assistant</span>
        </button>
      )}

      <AnimatePresence>
        {isChatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-5 right-5 z-50 flex h-[620px] w-[calc(100vw-2.5rem)] max-w-[440px] flex-col overflow-hidden rounded-2xl border border-slate-200 shadow-2xl"
          >
            {chatBody}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
