import React from 'react';
import Link from 'next/link';
import { getPlayers } from '../../lib/supabaseClient';
import { Trophy, Award, Flame, Zap } from 'lucide-react';

export const revalidate = 60;

export default async function RankingsPage() {
  const players = await getPlayers();

  const byRuns = [...players].sort((a, b) => b.runs - a.runs);
  const byWickets = [...players].sort((a, b) => b.wickets - a.wickets);
  const byStrikeRate = [...players].filter((p) => p.runs >= 100).sort((a, b) => b.batting_strike_rate - a.batting_strike_rate);
  const byEconomy = [...players].filter((p) => p.overs_bowled >= 10).sort((a, b) => a.bowling_economy - b.bowling_economy);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div>
        <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
          Verified Match Data
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Local Cricket Rankings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Official leaderboards across Sarotiya, Mahagama, and Godda tournaments.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Leaderboard 1: Most Runs */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#102D24] text-white p-4 flex items-center justify-between border-b border-emerald-900">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Flame size={16} className="text-amber-400" />
              <span>Most Runs (Orange Cap)</span>
            </h3>
            <span className="text-xs text-amber-300 font-semibold">Godda Region</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs sm:text-sm">
            {byRuns.slice(0, 5).map((p, idx) => (
              <div key={p.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50">
                <div className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-xs ${
                    idx === 0 ? 'bg-[#F4B942] text-[#102D24]' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {idx + 1}
                  </span>
                  <div>
                    <Link href={`/player/${p.slug}`} className="font-bold text-[#102D24] hover:text-[#16A36A]">
                      {p.full_name}
                    </Link>
                    <span className="text-[11px] text-slate-400 block">{p.city}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-base font-black text-[#102D24]">{p.runs} runs</span>
                  <span className="text-[11px] text-slate-500 block">Avg: {p.batting_average} | SR: {p.batting_strike_rate}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Leaderboard 2: Most Wickets */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#102D24] text-white p-4 flex items-center justify-between border-b border-emerald-900">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Trophy size={16} className="text-purple-400" />
              <span>Most Wickets (Purple Cap)</span>
            </h3>
            <span className="text-xs text-purple-300 font-semibold">Godda Region</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs sm:text-sm">
            {byWickets.slice(0, 5).map((p, idx) => (
              <div key={p.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50">
                <div className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-xs ${
                    idx === 0 ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {idx + 1}
                  </span>
                  <div>
                    <Link href={`/player/${p.slug}`} className="font-bold text-[#102D24] hover:text-[#16A36A]">
                      {p.full_name}
                    </Link>
                    <span className="text-[11px] text-slate-400 block">{p.city}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-base font-black text-purple-700">{p.wickets} wkts</span>
                  <span className="text-[11px] text-slate-500 block">BBI: {p.best_bowling_figures} | Eco: {p.bowling_economy}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Leaderboard 3: Best Strike Rate */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#102D24] text-white p-4 flex items-center justify-between border-b border-emerald-900">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Zap size={16} className="text-amber-400" />
              <span>Highest Strike Rates (Min 100 Runs)</span>
            </h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs sm:text-sm">
            {byStrikeRate.slice(0, 4).map((p, idx) => (
              <div key={p.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-400 w-4">{idx + 1}.</span>
                  <span className="font-bold text-[#102D24]">{p.full_name}</span>
                </div>
                <div className="text-right">
                  <span className="font-mono font-black text-amber-700">{p.batting_strike_rate}</span>
                  <span className="text-[10px] text-slate-400 block">{p.sixes} Sixes</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Leaderboard 4: Best Economy */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#102D24] text-white p-4 flex items-center justify-between border-b border-emerald-900">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Award size={16} className="text-[#16A36A]" />
              <span>Best Bowling Economy (Min 10 Overs)</span>
            </h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs sm:text-sm">
            {byEconomy.slice(0, 4).map((p, idx) => (
              <div key={p.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-400 w-4">{idx + 1}.</span>
                  <span className="font-bold text-[#102D24]">{p.full_name}</span>
                </div>
                <div className="text-right">
                  <span className="font-mono font-black text-emerald-800">{p.bowling_economy}</span>
                  <span className="text-[10px] text-slate-400 block">{p.overs_bowled} Overs</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
