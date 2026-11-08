import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Bell, CheckSquare } from 'lucide-react';

export default function NotificationConsentPolicyPage() {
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
          Notification & Consent Policy
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          CricketMitra Email and Optional WhatsApp Messaging Guidelines
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">1. Explicit Opt-In Requirement</h2>
          <p>
            CricketMitra strictly prohibits unsolicited commercial broadcasts and spam. Users must explicitly opt in through account settings before receiving transactional notifications or tournament updates on email or optional WhatsApp.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">2. Message Frequency & Scope Limits</h2>
          <p>
            CricketMitra does not send ball-by-ball updates via messaging channels by default. Notifications are reserved for critical tournament milestones:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Tournament publication and registration deadlines.</li>
            <li>Fixture rescheduling, weather cancellations, or venue shifts.</li>
            <li>Innings breaks and final verified match outcomes.</li>
            <li>Security alerts and authentication verifications.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">3. Easy Opt-Out Anytime</h2>
          <p>
            Recipients can withdraw consent and deactivate notification preferences at any moment within their profile settings or by replying STOP to automated messages.
          </p>
        </section>
      </div>
    </div>
  );
}
