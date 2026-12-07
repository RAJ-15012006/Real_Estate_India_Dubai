"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Receipt, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/components/AppProvider";

interface CommissionRule {
  id: string;
  country_code: string;
  rule_type: string;
  name: string;
  fee_mode: string;
  amount: number;
  currency: string;
  description: string;
}

interface TransactionItem {
  id: string;
  transaction_type: string;
  country_code: string;
  amount: number;
  currency: string;
  status: string;
  receipt_number: string;
  fee_disclosure: string;
  created_at: string;
}

export default function PaymentsPage() {
  const { user, country } = useApp();
  const [rules, setRules] = useState<CommissionRule[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [receiptMsg, setReceiptMsg] = useState<string | null>(null);
  const [calcRentals, setCalcRentals] = useState(500);
  const [calcFeeInr, setCalcFeeInr] = useState(499);
  const [calcOwnerSubs, setCalcOwnerSubs] = useState(40);
  const [calcBuilderSubs, setCalcBuilderSubs] = useState(5);

  const monthlyRentalRev = calcRentals * calcFeeInr;
  const monthlySubRev = calcOwnerSubs * 1499 + calcBuilderSubs * 14999;
  const totalMonthlyRev = monthlyRentalRev + monthlySubRev;
  const totalAnnualRev = totalMonthlyRev * 12;

  const load = () => {
    apiFetch<{ items: CommissionRule[] }>(`/api/payments/rules?country=${country}`).then((r) => setRules(r.items || [])).catch(() => {});
    if (user) {
      apiFetch<{ transactions: TransactionItem[] }>("/api/payments/history").then((r) => setTransactions(r.transactions || [])).catch(() => {});
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, user]);

  const payRule = async (rule: CommissionRule) => {
    if (!user) return (window.location.href = "/auth/login");
    const res = await apiFetch<{ receipt_number: string; provider: string; amount: number; currency: string; fee_disclosure: string }>(
      "/api/payments/checkout",
      {
        method: "POST",
        body: JSON.stringify({
          transaction_type: rule.rule_type,
          country_code: rule.country_code,
          plan_name: rule.name,
          base_amount: rule.fee_mode === "percentage" ? 5000000 : rule.amount,
        }),
      }
    );
    setReceiptMsg(`Payment captured via ${res.provider} (${res.receipt_number}): ${res.currency} ${res.amount.toLocaleString()}`);
    load();
  };

  const refundTx = async (id: string) => {
    await apiFetch(`/api/payments/${id}/refund`, { method: "POST" });
    load();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy">Transparent Service Fees & Subscriptions</h1>
        <p className="text-sm text-slate-600">
          Configurable pricing for {country === "IN" ? "India (Razorpay Adapter)" : "UAE (Network International Adapter)"} — replacing 1-month & 2–5% traditional brokerage.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
        <p>
          <strong>Escrow & Payment Compliance Notice:</strong> RAJ ASSOCIATES charges only transparent platform service fees and subscriptions. RAJ ASSOCIATES never collects or holds property rent deposits or sale consideration in an informal escrow arrangement; rent/sale funds transfer directly or via appropriately licensed escrow providers.
        </p>
      </div>

      {/* Startup Earnings & Revenue Calculator */}
      <div className="rounded-3xl border border-teal-200 bg-white p-6 shadow-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">RAJ ASSOCIATES Business Model</p>
            <h2 className="text-lg font-bold text-navy">Interactive Startup Earnings Calculator</h2>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">
            Illustrative gross revenue (before CAC, support, payment gateway fees & refunds)
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Monthly Rental Deals: {calcRentals}</label>
            <input type="range" min={50} max={2000} step={50} value={calcRentals} onChange={(e) => setCalcRentals(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Fee / Rental Deal (₹)</label>
            <input type="number" value={calcFeeInr} onChange={(e) => setCalcFeeInr(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-navy" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Owner Premium Subs (₹1,499)</label>
            <input type="number" value={calcOwnerSubs} onChange={(e) => setCalcOwnerSubs(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-navy" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Builder Plans (₹14,999)</label>
            <input type="number" value={calcBuilderSubs} onChange={(e) => setCalcBuilderSubs(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-navy" />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 rounded-2xl bg-slate-50 p-4">
          <div>
            <span className="text-xs text-slate-500">Rental Transaction Fees / Mo</span>
            <p className="text-xl font-bold text-navy">₹{monthlyRentalRev.toLocaleString("en-IN")}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500">Total Monthly Gross Revenue</span>
            <p className="text-xl font-bold text-teal-700">₹{totalMonthlyRev.toLocaleString("en-IN")}</p>
          </div>
          <div>
            <span className="text-xs text-slate-500">Annualized Gross Revenue</span>
            <p className="text-xl font-bold text-navy">₹{totalAnnualRev.toLocaleString("en-IN")}</p>
          </div>
        </div>
      </div>

      {receiptMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-teal-300 bg-teal-50 p-4 text-sm font-semibold text-teal-900">
          <CheckCircle2 className="h-5 w-5 text-teal-600" />
          {receiptMsg}
        </div>
      )}

      {/* Pricing Cards */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {rules.map((r) => (
          <div key={r.id} className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
            <div className="space-y-2">
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-teal-800">
                {r.country_code} • {r.fee_mode}
              </span>
              <h2 className="text-base font-bold text-navy">{r.name}</h2>
              <p className="text-2xl font-extrabold text-teal-700">
                {r.fee_mode === "percentage" ? `${r.amount}%` : `${r.currency} ${r.amount.toLocaleString()}`}
              </p>
              <p className="text-xs leading-relaxed text-slate-600">{r.description}</p>
            </div>
            <button
              type="button"
              onClick={() => payRule(r)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-navy py-2.5 text-xs font-bold text-white hover:bg-navy-800"
            >
              <CreditCard className="h-3.5 w-3.5 text-teal-400" />
              Pay Transparent Fee
            </button>
          </div>
        ))}
      </div>

      {/* Transaction History */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-navy flex items-center gap-2">
            <Receipt className="h-5 w-5 text-teal-600" /> Receipts & Payment History
          </h3>
          {!user && (
            <Link href="/auth/login" className="text-xs font-bold text-teal-700 hover:underline">
              Sign in to view your receipts
            </Link>
          )}
        </div>

        {transactions.length === 0 ? (
          <p className="text-xs text-slate-500">No payment records yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {transactions.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-bold text-navy">
                    {t.receipt_number} • {t.transaction_type.replace(/_/g, " ")}
                  </p>
                  <p className="text-slate-500">{t.fee_disclosure}</p>
                </div>
                <div className="flex items-center gap-3">
                  <strong className="text-sm text-navy">
                    {t.currency} {t.amount.toLocaleString()}
                  </strong>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold uppercase">{t.status}</span>
                  {t.status === "completed" && (
                    <button
                      type="button"
                      onClick={() => refundTx(t.id)}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Request Refund
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
