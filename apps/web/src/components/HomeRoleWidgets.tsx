'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trophy, Smartphone, ArrowRight } from 'lucide-react';
import { getCurrentSession, UserSession } from '../lib/authService';

export default function HomeRoleWidgets() {
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    setSession(getCurrentSession());
  }, []);

  if (!session) return null;

  const isCaptain = session.role === 'team_manager' || session.role === 'player';

  return (
    <section className="bg-white rounded-2xl border-2 border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <span className="text-[11px] font-black uppercase tracking-wider text-[#16A36A]">
          Signed In as {session.name}
        </span>
        <h2 className="text-lg font-black text-[#102D24]">
          {isCaptain
            ? 'Join a Tournament or Manage Your Squad in the App'
            : 'Host a Tournament or Manage Everything in the Android App'}
        </h2>
        <p className="text-xs text-slate-600">
          Team approvals, squad &amp; player management, live ball-by-ball scoring aur TV broadcast controls Android App me available hain.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {!isCaptain && session.role !== 'scorer' && (
          <Link
            href="/dashboard?section=tournaments&host=1"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black"
          >
            <Trophy className="w-4 h-4" />
            <span>Host Tournament</span>
          </Link>
        )}
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
        >
          <span>Join Tournament</span>
        </Link>
        <Link
          href="/download"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#102D24] text-[#F4B942] text-xs font-black"
        >
          <Smartphone className="w-4 h-4" />
          <span>Get App</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </section>
  );
}
