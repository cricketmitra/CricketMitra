'use client';

import React from 'react';
import Link from 'next/link';
import { Trophy, Activity, Smartphone, BarChart2 } from 'lucide-react';

export default function HomeHeroRoleActions() {
  return (
    <div className="flex flex-wrap items-center gap-2.5 pt-1">
      <Link
        href="/tournaments"
        className="bg-[var(--brand-action)] hover:bg-[var(--brand-action-hover)] active:scale-95 text-white font-black px-4 py-2 rounded-xl text-xs shadow-md transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)]"
      >
        <Trophy size={14} aria-hidden="true" />
        <span>Explore Tournaments</span>
      </Link>

      <Link
        href="/live"
        className="bg-white/10 hover:bg-white/20 active:scale-95 text-white font-bold px-4 py-2 rounded-xl text-xs border border-white/20 transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)]"
      >
        <Activity size={14} className="text-red-400 animate-pulse" aria-hidden="true" />
        <span>Watch Live Matches</span>
      </Link>

      <Link
        href="/download"
        className="bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] active:scale-95 text-[#102D24] font-black px-4 py-2 rounded-xl text-xs shadow transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Smartphone size={14} aria-hidden="true" />
        <span>Host in Android App</span>
      </Link>

      <Link
        href="/rankings"
        className="bg-white/10 hover:bg-white/20 active:scale-95 text-emerald-200 hover:text-white font-bold px-4 py-2 rounded-xl text-xs border border-white/20 transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)]"
      >
        <BarChart2 size={14} aria-hidden="true" />
        <span>Top 10 Rankings</span>
      </Link>
    </div>
  );
}
