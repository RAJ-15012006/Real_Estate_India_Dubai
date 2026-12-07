"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GitCompareArrows, MessageSquare, Search, Sparkles, User } from "lucide-react";
import { useApp } from "./AppProvider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { user, compareIds, t } = useApp();

  const profileHref = user
    ? user.role === "admin"
      ? "/admin"
      : user.role === "builder"
      ? "/builder"
      : user.role === "owner"
      ? "/owner"
      : "/dashboard"
    : "/auth/login";

  const tabs = [
    { href: "/search", label: t("nav_explore"), icon: Search },
    { href: "/agent", label: t("nav_ai"), icon: Sparkles },
    { href: "/compare", label: `${t("nav_compare")}${compareIds.length ? ` (${compareIds.length})` : ""}`, icon: GitCompareArrows },
    { href: "/messages", label: t("nav_messages"), icon: MessageSquare },
    { href: profileHref, label: user ? "Account" : t("nav_signin"), icon: User },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
      <div className="grid grid-cols-5">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold ${
                active ? "text-teal-700" : "text-slate-500"
              }`}
            >
              <tab.icon className={`h-4 w-4 mb-0.5 ${active ? "text-teal-600" : "text-slate-400"}`} />
              <span className="truncate max-w-[66px]">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
