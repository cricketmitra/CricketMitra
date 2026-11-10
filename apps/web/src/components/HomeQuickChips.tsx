'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Trophy, Users, Award, Zap, UserCheck } from 'lucide-react';
import { getCurrentSession, UserSession } from '../lib/authService';

export default function HomeQuickChips() {
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    setSession(getCurrentSession());
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-2 sm:-mt-3">
      <div className="bg-white rounded-2xl p-2.5 border border-slate-200 shadow-md flex items-center gap-2 overflow-x-auto no-scrollbar">
        <Link
          href="/live"
          className="shrink-0 flex items-center gap-1.5 bg-red-50 text-red-700 font-extrabold text-xs px-3.5 py-2 rounded-xl border border-red-200 active:scale-95 transition-transform"
        >
          <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
          <span>Live Score (1)</span>
        </Link>

        <Link
          href="/tournaments"
          className="shrink-0 flex items-center gap-1.5 bg-emerald-50 text-emerald-800 font-bold text-xs px-3.5 py-2 rounded-xl border border-emerald-200 active:scale-95 transition-transform"
        >
          <Trophy size={14} className="text-[#16A36A]" />
          <span>Tournaments (3)</span>
        </Link>

        <Link
          href="/teams"
          className="shrink-0 flex items-center gap-1.5 bg-slate-50 text-slate-700 font-bold text-xs px-3.5 py-2 rounded-xl border border-slate-200 active:scale-95 transition-transform"
        >
          <Users size={14} className="text-slate-600" />
          <span>Teams (6)</span>
        </Link>

        <Link
          href="/rankings"
          className="shrink-0 flex items-center gap-1.5 bg-amber-50 text-amber-900 font-bold text-xs px-3.5 py-2 rounded-xl border border-amber-200 active:scale-95 transition-transform"
        >
          <Award size={14} className="text-amber-600" />
          <span>Leaderboard</span>
        </Link>

        <Link
          href="/players"
          className="shrink-0 flex items-center gap-1.5 bg-purple-50 text-purple-900 font-bold text-xs px-3.5 py-2 rounded-xl border border-purple-200 active:scale-95 transition-transform"
        >
          <UserCheck size={14} className="text-purple-600" />
          <span>Players</span>
        </Link>

        {/* Host action only shown to Organizer or Admin */}
        {session && (session.role === 'organizer' || session.role === 'admin') && (
          <Link
            href="/dashboard/tournaments/new"
            className="shrink-0 flex items-center gap-1.5 bg-[#102D24] text-amber-300 font-black text-xs px-3.5 py-2 rounded-xl active:scale-95 transition-transform ml-auto"
          >
            <Zap size={13} className="text-amber-400" />
            <span>+ Host</span>
          </Link>
        )}
      </div>
    </div>
  );
}
