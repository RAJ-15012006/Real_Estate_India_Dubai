"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Locale, translate } from "@/lib/i18n";
import { CityConfig, CountryCode, CountryConfig, User } from "@/lib/types";

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  country: CountryCode;
  setCountry: (c: CountryCode) => void;
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
  countries: CountryConfig[];
  cities: CityConfig[];
  compareIds: string[];
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  isChatOpen: boolean;
  setIsChatOpen: (v: boolean) => void;
  pendingChatPrompt: string | null;
  openChatWithPrompt: (prompt: string) => void;
  clearPendingPrompt: () => void;
  loginWithToken: (token: string, userData: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [country, setCountryState] = useState<CountryCode>("IN");
  const [locale, setLocaleState] = useState<Locale>("en");
  const [countries, setCountries] = useState<CountryConfig[]>([]);
  const [cities, setCities] = useState<CityConfig[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("keyora_token") : null;
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const me = await apiFetch<User>("/api/auth/me");
      setUser(me);
    } catch {
      localStorage.removeItem("keyora_token");
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedCountry = localStorage.getItem("keyora_country") as CountryCode | null;
    if (savedCountry === "IN" || savedCountry === "AE") {
      setCountryState(savedCountry);
    }
    const savedLocale = localStorage.getItem("keyora_locale") as Locale | null;
    if (savedLocale === "en" || savedLocale === "hi" || savedLocale === "ar") {
      setLocaleState(savedLocale);
      document.documentElement.dir = savedLocale === "ar" ? "rtl" : "ltr";
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const savedCompare = localStorage.getItem("keyora_compare");
    if (savedCompare) {
      try {
        setCompareIds(JSON.parse(savedCompare));
      } catch {
        // ignore
      }
    }
    refreshUser();

    apiFetch<{ countries: CountryConfig[]; cities: CityConfig[] }>("/api/config/locations")
      .then((res) => {
        setCountries(res.countries || []);
        setCities(res.cities || []);
      })
      .catch(() => {
        // fallback handled gracefully
      });
  }, [refreshUser]);

  const setCountry = (c: CountryCode) => {
    setCountryState(c);
    localStorage.setItem("keyora_country", c);
  };

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    localStorage.setItem("keyora_locale", l);
    if (typeof document !== "undefined") {
      document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
    }
  };

  const t = useCallback((key: string) => translate(locale, key), [locale]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 5
        ? [...prev.slice(1), id]
        : [...prev, id];
      localStorage.setItem("keyora_compare", JSON.stringify(next));
      return next;
    });
  };

  const clearCompare = () => {
    setCompareIds([]);
    localStorage.removeItem("keyora_compare");
  };

  const openChatWithPrompt = (prompt: string) => {
    setPendingChatPrompt(prompt);
    setIsChatOpen(true);
  };

  const clearPendingPrompt = () => setPendingChatPrompt(null);

  const loginWithToken = (token: string, userData: User) => {
    localStorage.setItem("keyora_token", token);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem("keyora_token");
    setUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        country,
        setCountry,
        locale,
        setLocale,
        t,
        countries,
        cities,
        compareIds,
        toggleCompare,
        clearCompare,
        isChatOpen,
        setIsChatOpen,
        pendingChatPrompt,
        openChatWithPrompt,
        clearPendingPrompt,
        loginWithToken,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
