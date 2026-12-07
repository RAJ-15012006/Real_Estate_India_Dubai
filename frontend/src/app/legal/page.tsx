import React from "react";
import { ShieldCheck } from "lucide-react";

export default function LegalPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
          <ShieldCheck className="h-4 w-4" /> Legal, Privacy & Marketplace Disclosures
        </div>
        <h1 className="mt-1 text-3xl font-bold text-navy">Privacy Policy, Terms & Verification Disclosures</h1>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
        <h2 className="text-lg font-bold text-navy">1. Verification & Anti-Fraud Disclaimer</h2>
        <p className="text-sm leading-relaxed text-slate-600">
          Verification indicators on RAJ ASSOCIATES (such as Email Verified, Phone Verified, Identity KYC, Ownership Docs Submitted, or Moderation Reviewed) represent defined platform checks completed at a point in time. They do <strong>not</strong> constitute legal advice or guarantee title clearance, ownership validity, regulatory compliance (RERA / Trakheesi / Ejari), or structural safety. Users are advised to conduct independent legal and physical due diligence prior to signing any lease or sale agreement.
        </p>
      </section>

      <section id="privacy" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
        <h2 className="text-lg font-bold text-navy">2. Privacy Policy & Contact Masking</h2>
        <p className="text-sm leading-relaxed text-slate-600">
          Personal contact details (phone numbers, email addresses, and exact unit door numbers) remain masked during AI discovery and initial in-app messaging until explicitly authorized by the relevant party. Identity and ownership documents submitted for verification are stored in protected private storage and are never exposed in public listing URLs.
        </p>
      </section>

      <section id="terms" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card space-y-3">
        <h2 className="text-lg font-bold text-navy">3. AI Agent Authority, Compliance & Contact</h2>
        <p className="text-sm leading-relaxed text-slate-600">
          RAJ ASSOCIATES AI Property Assistant facilitates property search, grounded comparison, owner outreach, and structured price negotiation proposals. The AI agent never accepts binding legal contracts, signs agreements, makes financial commitments, or transfers funds without explicit human authorization. RAJ ASSOCIATES operates as a technology and coordination platform; applicable India RERA and Dubai RERA/DLD rules apply by jurisdiction.
        </p>
        <p className="text-xs font-semibold text-navy pt-2">
          Built by Raj • RAJ ASSOCIATES • Phone: +91 8591296816 • Email: rajkumar20053773@gmail.com
        </p>
      </section>
    </div>
  );
}
