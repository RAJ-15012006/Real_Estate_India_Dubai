"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, KeyRound } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { User } from "@/lib/types";
import { useApp } from "@/components/AppProvider";

const DEMO_ACCOUNTS = [
  { label: "Seeker (India)", email: "aarav.seeker@rajassociates.ai", role: "seeker" },
  { label: "Owner (India)", email: "priya.owner@rajassociates.ai", role: "owner" },
  { label: "Owner (Dubai/UAE)", email: "tariq.owner@rajassociates.ai", role: "owner" },
  { label: "Builder / Developer", email: "vikram.builder@rajassociates.ai", role: "builder" },
  { label: "Platform Admin", email: "admin@rajassociates.ai", role: "admin" },
];

export default function LoginPage() {
  const router = useRouter();
  const { loginWithToken } = useApp();
  const [mode, setMode] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("+919820112233");
  const [otpCountry, setOtpCountry] = useState<"IN" | "AE">("IN");
  const [otpCode, setOtpCode] = useState("");
  const [otpSentHint, setOtpSentHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const requestOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; dev_hint_otp: string }>("/api/auth/request-otp", {
        method: "POST",
        body: JSON.stringify({ phone, country_code: otpCountry }),
      });
      setOtpSentHint(res.message);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not dispatch OTP");
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/login-otp", {
        method: "POST",
        body: JSON.stringify({ phone, otp_code: otpCode, country_code: otpCountry }),
      });
      loginWithToken(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "OTP login failed");
    } finally {
      setLoading(false);
    }
  };

  const doLogin = async (loginEmail: string, loginPass: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      loginWithToken(res.access_token, res.user);
      const dest =
        res.user.role === "admin"
          ? "/admin"
          : res.user.role === "builder"
          ? "/builder"
          : res.user.role === "owner"
          ? "/owner"
          : "/dashboard";
      router.push(dest);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const doDemoLogin = async (demoEmail: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/demo-login", {
        method: "POST",
        body: JSON.stringify({ email: demoEmail }),
      });
      loginWithToken(res.access_token, res.user);
      const dest =
        res.user.role === "admin"
          ? "/admin"
          : res.user.role === "builder"
          ? "/builder"
          : res.user.role === "owner"
          ? "/owner"
          : "/dashboard";
      router.push(dest);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-soft space-y-6">
        <div className="text-center space-y-1.5">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-navy text-teal-400">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-navy">Welcome back to RAJ ASSOCIATES</h1>
          <p className="text-xs text-slate-500">Made by Raj • Sign in to access AI negotiations, visits, and direct messaging.</p>
        </div>

        {error && <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{error}</div>}

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode("email")}
            className={`rounded-lg py-2 ${mode === "email" ? "bg-white text-navy shadow-sm" : "text-slate-500"}`}
          >
            Email & Password
          </button>
          <button
            type="button"
            onClick={() => setMode("otp")}
            className={`rounded-lg py-2 ${mode === "otp" ? "bg-white text-navy shadow-sm" : "text-slate-500"}`}
          >
            Phone OTP (+91/+971)
          </button>
        </div>

        {mode === "email" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-navy py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <select
                value={otpCountry}
                onChange={(e) => {
                  const c = e.target.value as "IN" | "AE";
                  setOtpCountry(c);
                  setPhone(c === "IN" ? "+919820112233" : "+971501234567");
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-bold"
              >
                <option value="IN">🇮🇳 +91</option>
                <option value="AE">🇦🇪 +971</option>
              </select>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                placeholder="+919820112233"
              />
            </div>
            <button
              type="button"
              onClick={requestOtp}
              className="w-full rounded-xl border border-teal-300 bg-teal-50 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100"
            >
              Send OTP Code
            </button>
            {otpSentHint && <p className="text-xs text-teal-700 font-medium">{otpSentHint}</p>}
            <input
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="Enter 4-digit OTP (2026)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading || !otpCode}
              className="w-full rounded-xl bg-navy py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              Verify OTP & Continue
            </button>
          </form>
        )}

        {/* Quick Demo Access */}
        <div className="border-t border-slate-100 pt-4 space-y-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <KeyRound className="h-3.5 w-3.5" /> Quick Role Demo Access
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => doDemoLogin(acc.email)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-[11px] font-semibold text-navy hover:border-teal-400 hover:bg-teal-50"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          New to RAJ ASSOCIATES?{" "}
          <Link href="/auth/register" className="font-bold text-teal-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
