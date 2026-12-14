'use client';

import React from 'react';
import Link from 'next/link';
import { Trophy, Activity, PlusCircle, BarChart2 } from 'lucide-react';

export default function HomeHeroRoleActions() {
  return (
    <div className="flex flex-wrap items-center gap-2.5 pt-1">
      <Link
        href="/tournaments"
        className="bg-[#16A36A] hover:bg-emerald-600 active:scale-95 text-white font-black px-4 py-2 rounded-xl text-xs shadow-md transition-all flex items-center gap-1.5"
      >
        <Trophy size={14} />
        <span>Explore Tournaments</span>
      </Link>

      <Link
        href="/live"
        className="bg-white/10 hover:bg-white/20 active:scale-95 text-white font-bold px-4 py-2 rounded-xl text-xs border border-white/20 transition-all flex items-center gap-1.5"
      >
        <Activity size={14} className="text-red-400 animate-pulse" />
        <span>Watch Live Matches</span>
      </Link>

      <Link
        href="/dashboard/tournaments/new"
        className="bg-[#F4B942] hover:bg-amber-400 active:scale-95 text-[#102D24] font-black px-4 py-2 rounded-xl text-xs shadow transition-all flex items-center gap-1.5"
      >
        <PlusCircle size={14} />
        <span>Host Tournament</span>
      </Link>

      <Link
        href="/rankings"
        className="bg-white/10 hover:bg-white/20 active:scale-95 text-emerald-200 hover:text-white font-bold px-4 py-2 rounded-xl text-xs border border-white/20 transition-all flex items-center gap-1.5"
      >
        <BarChart2 size={14} />
        <span>Top 10 Rankings</span>
      </Link>
    </div>
  );
}
