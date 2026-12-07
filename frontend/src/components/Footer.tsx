import React from "react";
import Link from "next/link";
import { Building2, Mail, Phone, ShieldAlert } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-navy text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-6 w-6 text-teal-400" />
              <span className="text-xl font-bold text-white">RAJ ASSOCIATES</span>
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
              Made by Raj • India & UAE
            </p>
            <p className="text-sm text-slate-400">
              AI Real Estate Transaction Agent. Direct discovery, negotiation, visits, and transaction coordination without unnecessary brokers.
            </p>
            <div className="space-y-1.5 pt-2 text-xs text-slate-300">
              <a href="tel:+918591296816" className="flex items-center gap-2 hover:text-teal-400">
                <Phone className="h-3.5 w-3.5 text-teal-400" /> +91 8591296816
              </a>
              <a href="mailto:rajkumar20053773@gmail.com" className="flex items-center gap-2 hover:text-teal-400">
                <Mail className="h-3.5 w-3.5 text-teal-400" /> rajkumar20053773@gmail.com
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">India Markets</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              {["Mumbai", "Pune", "Ahmedabad", "Bengaluru", "Delhi NCR", "Hyderabad"].map((c) => (
                <li key={c}>
                  <Link href={`/search?country=IN&city=${encodeURIComponent(c)}`} className="hover:text-teal-400">
                    {c}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">UAE Markets</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              {["Dubai", "Abu Dhabi", "Sharjah"].map((c) => (
                <li key={c}>
                  <Link href={`/search?country=AE&city=${encodeURIComponent(c)}`} className="hover:text-teal-400">
                    {c}
                  </Link>
                </li>
              ))}
            </ul>
            <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-white">Platform</h4>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-400">
              <li><Link href="/agent" className="hover:text-teal-400">AI Property Assistant</Link></li>
              <li><Link href="/payments" className="hover:text-teal-400">Pricing & Earnings Calculator</Link></li>
              <li><Link href="/legal" className="hover:text-teal-400">Privacy, Terms & Disclosures</Link></li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-800 bg-navy-800/60 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-400">
              <ShieldAlert className="h-4 w-4" />
              Compliance & Verification Notice
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              RAJ ASSOCIATES operates as a compliant technology and coordination platform. Verification indicators reflect checks completed on email, phone, KYC, or submitted listing evidence and do not guarantee title clearance or structural safety. Applicable RERA/DLD rules apply by jurisdiction.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} RAJ ASSOCIATES • Made by Raj (+91 8591296816)</p>
          <div className="flex gap-5">
            <Link href="/legal" className="hover:text-white">Legal Disclosures</Link>
            <Link href="/legal#privacy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/legal#terms" className="hover:text-white">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
