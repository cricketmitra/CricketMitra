import React from 'react';
import Link from 'next/link';
import { Match } from '@cricketmitra/shared';
import { Activity, Clock } from 'lucide-react';

interface LiveMatchTickerProps {
  liveMatches: Match[];
  upcomingMatches: Match[];
}

export default function LiveMatchTicker({ liveMatches, upcomingMatches }: LiveMatchTickerProps) {
  const tickerItems = [...liveMatches, ...upcomingMatches].slice(0, 8);
  if (tickerItems.length === 0) return null;

  return (
    <div className="bg-[#091E16] border-b border-emerald-900/70 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="shrink-0 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded bg-[#F4B942] text-[#102D24]">
          Match Center
        </span>
        {tickerItems.map((m) => {
          const isLive = ['in_progress', 'toss', 'innings_break', 'super_over'].includes(m.status);
          return (
            <Link
              key={m.id}
              href={`/match/${m.id}`}
              className="shrink-0 flex items-center gap-2 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs transition-colors"
            >
              {isLive ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black text-red-400 uppercase">
                  <Activity size={11} className="animate-pulse" />
                  LIVE
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 uppercase">
                  <Clock size={11} />
                  UPCOMING
                </span>
              )}
              <span className="font-bold text-white">
                {m.team_a_name} <span className="text-emerald-400">vs</span> {m.team_b_name}
              </span>
              <span className="text-[10px] text-emerald-200/70">({m.overs} Ov)</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
