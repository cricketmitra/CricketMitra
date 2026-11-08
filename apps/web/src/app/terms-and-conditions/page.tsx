import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function TermsPage() {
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
          Terms & Conditions
        </h1>
        <p className="text-xs text-slate-500 mt-1">Last Updated: November 2026</p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">1. Platform Scope</h2>
          <p>
            CricketMitra is a technology platform connecting local cricket tournament organizers, teams, players, scorers, and fans. CricketMitra does not manage prize pools directly or act as a financial escrow. Tournament prize distribution remains the sole responsibility of the organizing club.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">2. Content Moderation & Suspension</h2>
          <p>
            Platform administrators reserve the right to review, moderate, hide, suspend, or remove any tournament, team, or profile that violates community guidelines, displays fraudulent data, or breaches fair-play standards.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">3. Scoring Integrity</h2>
          <p>
            Authorized scorers are obligated to record truthful, ball-by-ball actions reflecting genuine on-field play. All scoring corrections, strike changes, and over edits maintain an immutable audit log.
          </p>
        </section>
      </div>
    </div>
  );
}
