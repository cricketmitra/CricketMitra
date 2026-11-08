import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert, AlertTriangle } from 'lucide-react';

export default function WhatsAppDisclosurePage() {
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
        <div className="flex items-center gap-2 text-xs font-bold text-amber-600 uppercase">
          <ShieldAlert size={16} />
          <span>Technical & Policy Disclosure</span>
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight mt-1">
          WhatsApp Integration Risk Disclosure
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Optional QR-based linked device automation for local tournament organizers
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <div className="p-4 bg-red-50 border-2 border-red-300 rounded-2xl text-red-950 font-bold space-y-2">
          <div className="flex items-center gap-2 text-red-800 text-sm">
            <AlertTriangle size={18} />
            <span>Disclaimer: No Official Meta or WhatsApp Affiliation</span>
          </div>
          <p className="text-xs font-normal">
            CricketMitra has no partnership, endorsement, certification, or sponsorship from Meta Platforms, Inc. or WhatsApp LLC.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">1. Technical Operation Architecture</h2>
          <p>
            CricketMitra does not utilize enterprise WhatsApp Cloud API keys. Instead, organizers may optionally connect their normal WhatsApp or WhatsApp Business mobile app using the &quot;Linked Devices&quot; QR protocol.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">2. Inherent Technical & Policy Risks</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Session Invalidation:</strong> Platform updates or mobile inactivity can invalidate socket sessions without advance notice.
            </li>
            <li>
              <strong>Account Restriction / Ban Risk:</strong> High message volume from unofficial web sessions may trigger spam heuristics leading to temporary or permanent phone number bans.
            </li>
            <li>
              <strong>Zero Ban-Proof Guarantee:</strong> CricketMitra never promises a 100% ban-proof connection or uninterrupted uptime.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#102D24]">3. Fail-Safe Architectural Isolation</h2>
          <p>
            The experimental WhatsApp worker runs in a separate isolated container outside standard Vercel serverless functions. Disconnecting immediately deletes and purges all active session keys from server memory. Email notifications remain fully functional and independent of WhatsApp status.
          </p>
        </section>
      </div>
    </div>
  );
}
