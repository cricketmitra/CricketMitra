'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Trophy, Activity, PlusCircle, BarChart2, ShieldCheck, PenTool, Users } from 'lucide-react';
import { getCurrentSession, UserSession } from '../lib/authService';

export default function HomeHeroRoleActions() {
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    setSession(getCurrentSession());
  }, []);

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

      {/* Role-Specific Action: Only shown if user holds the corresponding role */}
      {session && (session.role === 'organizer' || session.role === 'admin') && (
        <Link
          href="/dashboard?section=tournaments&host=1"
          className="bg-amber-400 hover:bg-amber-300 active:scale-95 text-[#102D24] font-black px-4 py-2 rounded-xl text-xs shadow transition-all flex items-center gap-1.5"
        >
          <PlusCircle size={14} />
          <span>+ Host Tournament</span>
        </Link>
      )}

      {session && session.role === 'scorer' && (
        <Link
          href="/dashboard/scorer"
          className="bg-blue-500 hover:bg-blue-400 active:scale-95 text-white font-black px-4 py-2 rounded-xl text-xs shadow transition-all flex items-center gap-1.5"
        >
          <PenTool size={14} />
          <span>My Scorer Console</span>
        </Link>
      )}

      {session && session.role === 'team_manager' && (
        <Link
          href="/dashboard/team"
          className="bg-amber-400 hover:bg-amber-300 active:scale-95 text-[#102D24] font-black px-4 py-2 rounded-xl text-xs shadow transition-all flex items-center gap-1.5"
        >
          <Users size={14} />
          <span>Manage Team Squad</span>
        </Link>
      )}

      {session && session.role === 'player' && (
        <Link
          href="/dashboard/player"
          className="bg-purple-600 hover:bg-purple-500 active:scale-95 text-white font-black px-4 py-2 rounded-xl text-xs shadow transition-all flex items-center gap-1.5"
        >
          <ShieldCheck size={14} />
          <span>My Player Pass</span>
        </Link>
      )}

      {/* For Public Guest / Not Logged In */}
      {!session && (
        <Link
          href="/rankings"
          className="bg-white/10 hover:bg-white/20 active:scale-95 text-emerald-200 hover:text-white font-bold px-4 py-2 rounded-xl text-xs border border-white/20 transition-all flex items-center gap-1.5"
        >
          <BarChart2 size={14} />
          <span>Top 10 Rankings</span>
        </Link>
      )}
    </div>
  );
}
