import React from 'react';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>Back to Home</span>
      </Link>

      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Privacy Policy
        </h1>
        <p className="text-xs text-slate-500 mt-1">Last Updated: November 2026</p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">1. Introduction</h2>
          <p>
            CricketMitra (&quot;we&quot;, &quot;our&quot;, &quot;us&quot;) is a community platform dedicated to grassroots cricket tournaments in Sarotiya, Mahagama, Godda (Jharkhand – 814165), and neighbouring regions. We are committed to protecting the privacy and personal data of our users.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">2. Information We Collect</h2>
          <p>
            We only collect information essential for tournament administration, team registration, player statistics, and match scoring:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Name, locality, and playing roles (batting style, bowling style).</li>
            <li>Verified mobile number and verified email address for secure authentication.</li>
            <li>Match scorecards, balls bowled/faced, and tournament participation records.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">3. Contact Privacy</h2>
          <p className="font-semibold text-emerald-900 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
            We never expose personal phone numbers or email addresses on public player profiles, team pages, or unauthenticated API endpoints without explicit user consent.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">4. Account Deletion & Data Retention</h2>
          <p>
            Any user can delete their account and personal details at any time through their profile settings or by contacting support@cricketmitra.in. Upon deletion, sensitive credentials and authorization tokens are permanently purged immediately.
          </p>
        </section>
      </div>
    </div>
  );
}
