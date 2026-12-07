"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Send, ShieldCheck, Unlock } from "lucide-react";
import { apiFetch, WS_BASE } from "@/lib/api";
import { useApp } from "@/components/AppProvider";

interface ConversationItem {
  id: string;
  property_id: string;
  property_title: string;
  property_locality: string;
  counterpart_name: string;
  counterpart_role: string;
  counterpart_contact: { email: string; phone: string };
  contact_disclosed: boolean;
  last_message_preview: string;
}

interface ChatMessage {
  id: string;
  sender_id: string | null;
  sender_type: string;
  content: string;
  created_at: string;
}

export default function MessagesPage() {
  const { user } = useApp();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeConv, setActiveConv] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");

  const loadConversations = () => {
    apiFetch<{ items: ConversationItem[] }>("/api/conversations")
      .then((res) => {
        setConversations(res.items || []);
        if (!activeId && res.items.length > 0) setActiveId(res.items[0].id);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (user) loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!activeId || !user) return;
    apiFetch<{ conversation: ConversationItem; messages: ChatMessage[] }>(`/api/conversations/${activeId}/messages`)
      .then((res) => {
        setActiveConv(res.conversation);
        setMessages(res.messages || []);
      })
      .catch(() => {});

    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${WS_BASE}/ws/conversations/${activeId}`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as ChatMessage;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        } catch {
          // ignore
        }
      };
    } catch {
      // fallback to REST only
    }
    return () => ws?.close();
  }, [activeId, user]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !text.trim()) return;
    const msg = await apiFetch<ChatMessage>(`/api/conversations/${activeId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: text }),
    });
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    setText("");
  };

  const authorizeContact = async () => {
    if (!activeId) return;
    const updated = await apiFetch<ConversationItem>(`/api/conversations/${activeId}/authorize-contact`, { method: "POST" });
    setActiveConv(updated);
    loadConversations();
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-navy">Direct Owner & Seeker Messages</h1>
        <Link href="/auth/login" className="inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white">
          Sign In to View Messages
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-4">
      <h1 className="text-2xl font-bold text-navy">Direct Messages & AI Outreach</h1>

      <div className="grid h-[620px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card lg:grid-cols-12">
        {/* Sidebar */}
        <div className="border-r border-slate-200 lg:col-span-4 overflow-y-auto divide-y divide-slate-100">
          {conversations.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">No conversations yet. Message an owner from any listing.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveId(c.id)}
                className={`w-full p-4 text-left transition ${activeId === c.id ? "bg-teal-50/70" : "hover:bg-slate-50"}`}
              >
                <p className="text-sm font-bold text-navy truncate">{c.counterpart_name}</p>
                <p className="text-xs font-medium text-teal-700 truncate">{c.property_title}</p>
                <p className="mt-1 text-xs text-slate-500 truncate">{c.last_message_preview}</p>
              </button>
            ))
          )}
        </div>

        {/* Thread */}
        <div className="flex flex-col lg:col-span-8">
          {activeConv ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 bg-slate-50/70">
                <div>
                  <p className="text-sm font-bold text-navy">{activeConv.counterpart_name}</p>
                  <p className="text-xs text-slate-500">{activeConv.property_title} • {activeConv.property_locality}</p>
                </div>
                <div className="flex items-center gap-2">
                  {activeConv.contact_disclosed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                      <Unlock className="h-3.5 w-3.5" />
                      {activeConv.counterpart_contact.phone} • {activeConv.counterpart_contact.email}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={authorizeContact}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                    >
                      <Lock className="h-3.5 w-3.5 text-teal-600" />
                      Authorize Contact Sharing
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/30">
                {messages.map((m) => {
                  const isMine = m.sender_id === user.id;
                  const isSystem = m.sender_type !== "user";
                  if (isSystem) {
                    return (
                      <div key={m.id} className="mx-auto max-w-lg rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-center text-xs text-teal-900">
                        <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
                        {m.content}
                      </div>
                    );
                  }
                  return (
                    <div key={m.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                          isMine ? "bg-navy text-white" : "border border-slate-200 bg-white text-navy"
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3 bg-white">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a direct message..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-teal-500"
                />
                <button type="submit" className="rounded-xl bg-teal-600 px-4 py-2 text-white hover:bg-teal-700">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              Select a conversation to view messages
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
