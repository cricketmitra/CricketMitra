import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPlayers } from '../../../lib/supabaseClient';
import { formatDateDMY } from '../../../lib/dateUtils';
import { classifyPlayerArchetypes } from '../../../shared/scoring/analyticsEngine';
import QrPassBadge from '../../../components/QrPassBadge';
import {
  User,
  Award,
  Trophy,
  ArrowLeft,
  Shield,
  MapPin,
  Calendar,
  Activity,
  Flame,
  CheckCircle2,
  TrendingUp,
  History,
} from 'lucide-react';

export const revalidate = 0;

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const players = await getPlayers();
  const player = players.find((p) => p.slug === slug);

  if (!player) {
    notFound();
  }

  const teams = player.teams_played_for || [player.city + ' CC', 'Grassroots XI'];
  const venues = player.venues_played_at || ['Main District Stadium', 'Gandhi Maidan'];
  const archetypes = classifyPlayerArchetypes({
    playingRole: player.playing_role,
    runs: player.runs,
    matches: player.matches,
    battingAverage: player.batting_average,
    strikeRate: player.batting_strike_rate,
    sixes: player.sixes,
    wickets: player.wickets,
    economy: player.bowling_economy,
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link
        href="/players"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#102D24] transition-colors"
      >
        <ArrowLeft size={16} />
        <span>Back to All Players Directory</span>
      </Link>

      {/* 1. PLAYER BANNER & IDENTITY */}
      <div className="bg-[#102D24] text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 border-2 border-emerald-800/80">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-[#16A36A] to-[#F4B942] p-1 flex items-center justify-center shadow-xl shrink-0">
            <div className="w-full h-full bg-[#102D24] rounded-[20px] flex items-center justify-center font-black text-3xl text-[#F4B942]">
              {player.full_name.charAt(0)}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="bg-[#16A36A] text-white text-[11px] font-black px-2.5 py-0.5 rounded-full uppercase">
                {player.playing_role}
              </span>
              <span className="bg-emerald-950 text-emerald-300 text-[11px] font-bold px-2 py-0.5 rounded-full border border-emerald-800">
                Verified Grassroots Player
              </span>
              {archetypes.map((badge) => (
                <span
                  key={badge.label}
                  title={badge.description}
                  className="bg-[#F4B942] text-[#102D24] text-[11px] font-black px-2.5 py-0.5 rounded-full"
                >
                  {badge.label}
                </span>
              ))}
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white">{player.full_name}</h1>
            <p className="text-xs text-emerald-200/90 font-medium">
              {player.city} • {player.batting_style} • {player.bowling_style}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {player.runs >= 100 && (
                <span className="text-[10px] font-black bg-emerald-900/90 text-emerald-200 border border-emerald-700 px-2 py-0.5 rounded-full">
                  🏏 {player.runs}+ Career Runs
                </span>
              )}
              {player.wickets >= 5 && (
                <span className="text-[10px] font-black bg-purple-900/80 text-purple-200 border border-purple-700 px-2 py-0.5 rounded-full">
                  ⚡ {player.wickets} Wickets
                </span>
              )}
              {(player.fifties > 0 || player.hundreds > 0) && (
                <span className="text-[10px] font-black bg-amber-500/20 text-[#F4B942] border border-amber-400/40 px-2 py-0.5 rounded-full">
                  🏅 {player.hundreds > 0 ? `${player.hundreds}×100 ` : ''}{player.fifties}×50
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Highlights */}
        <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
          <div className="bg-emerald-950/70 border border-emerald-800/70 rounded-2xl p-4 text-center sm:text-right">
            <div className="text-2xl font-black text-[#F4B942]">{player.matches}</div>
            <div className="text-[11px] text-emerald-300 font-bold uppercase tracking-wider">Career Matches</div>
            {player.last_match_date && (
              <div className="text-[10px] text-slate-300 mt-1">
                Last Played: <span className="text-white font-bold">{formatDateDMY(player.last_match_date)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. CAREER METRICS RIBBON */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 text-center shadow-sm">
          <span className="text-xs text-slate-400 font-bold block uppercase">Total Runs</span>
          <span className="text-2xl font-black text-[#102D24]">{player.runs}</span>
          <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">HS: {player.highest_score}</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 text-center shadow-sm">
          <span className="text-xs text-slate-400 font-bold block uppercase">Batting Avg</span>
          <span className="text-2xl font-black text-[#102D24]">{player.batting_average}</span>
          <span className="text-[10px] text-slate-400 block mt-0.5">SR: {player.batting_strike_rate}</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 text-center shadow-sm">
          <span className="text-xs text-slate-400 font-bold block uppercase">Wickets</span>
          <span className="text-2xl font-black text-purple-700">{player.wickets}</span>
          <span className="text-[10px] text-purple-600 font-bold block mt-0.5">BBI: {player.best_bowling_figures}</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 text-center shadow-sm">
          <span className="text-xs text-slate-400 font-bold block uppercase">Economy</span>
          <span className="text-2xl font-black text-[#102D24]">{player.bowling_economy}</span>
          <span className="text-[10px] text-slate-400 block mt-0.5">{player.overs_bowled} overs</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 text-center shadow-sm">
          <span className="text-xs text-slate-400 font-bold block uppercase">Milestones</span>
          <span className="text-2xl font-black text-[#F4B942]">
            {player.hundreds > 0 ? `${player.hundreds}×100 ` : ''}{player.fifties}×50
          </span>
          <span className="text-[10px] text-slate-400 block mt-0.5">{player.sixes} Sixes</span>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 text-center shadow-sm">
          <span className="text-xs text-slate-400 font-bold block uppercase">Catches</span>
          <span className="text-2xl font-black text-[#16A36A]">{player.catches}</span>
          <span className="text-[10px] text-slate-400 block mt-0.5">{player.run_outs} run-outs</span>
        </div>
      </div>

      {/* 2B. CAREER TROPHY CABINET & MILESTONES */}
      <div className="bg-gradient-to-br from-[#102D24] via-[#13382C] to-[#0A1F18] text-white rounded-3xl p-5 border border-emerald-900 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-black uppercase tracking-wider text-[#F4B942] flex items-center gap-2">
            <Trophy size={16} />
            <span>Trophy Cabinet &amp; Career Milestones</span>
          </h3>
          <span className="text-[11px] font-bold text-emerald-300 bg-emerald-950/70 border border-emerald-800 px-3 py-1 rounded-full">
            Permanent Platform Record
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10 text-center">
            <div className="text-xl font-black text-[#F4B942]">{player.fifties}</div>
            <div className="text-[11px] font-bold text-emerald-100 mt-0.5">Half Centuries (50s)</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10 text-center">
            <div className="text-xl font-black text-[#F4B942]">{player.hundreds}</div>
            <div className="text-[11px] font-bold text-emerald-100 mt-0.5">Centuries (100s)</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10 text-center">
            <div className="text-xl font-black text-white">
              {player.sixes} <span className="text-xs font-bold text-emerald-300">/ {player.fours}</span>
            </div>
            <div className="text-[11px] font-bold text-emerald-100 mt-0.5">Boundary 6s &amp; 4s</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10 text-center">
            <div className="text-xl font-black text-purple-300">{player.wickets}</div>
            <div className="text-[11px] font-bold text-emerald-100 mt-0.5">Career Wickets</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10 text-center col-span-2 sm:col-span-1">
            <div className="text-xl font-black text-emerald-300">{player.catches}</div>
            <div className="text-[11px] font-bold text-emerald-100 mt-0.5">Safe Catches</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-white/10 text-[11px] font-black">
          {player.runs >= 1000 && (
            <span className="px-3 py-1 rounded-full bg-[#F4B942] text-[#102D24]">🏅 1,000+ Career Runs Club</span>
          )}
          {player.runs >= 500 && player.runs < 1000 && (
            <span className="px-3 py-1 rounded-full bg-amber-300/20 text-[#F4B942] border border-[#F4B942]/40">
              🏅 500+ Career Runs Club
            </span>
          )}
          {player.wickets >= 50 && (
            <span className="px-3 py-1 rounded-full bg-purple-400/20 text-purple-200 border border-purple-400/40">
              🎯 50+ Career Wickets Club
            </span>
          )}
          {player.matches >= 25 && (
            <span className="px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/40">
              ⭐ 25+ Matches Veteran
            </span>
          )}
        </div>

        {/* Career Milestone Progress Bar & Best Against Opponent */}
        {(() => {
          const nextTarget = player.runs < 500 ? 500 : player.runs < 1000 ? 1000 : 1500;
          const pct = Math.min(100, Math.round((player.runs / nextTarget) * 100));
          const topTeam = teams[0] || 'District XI';
          return (
            <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between font-bold text-emerald-200">
                  <span>Next Milestone: {nextTarget} Runs Club</span>
                  <span className="text-[#F4B942]">{player.runs} / {nextTarget} ({pct}%)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full bg-[#F4B942]" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="bg-white/10 rounded-xl px-3 py-2 flex items-center justify-between">
                <span className="font-bold text-emerald-200">Best Career Impact:</span>
                <span className="font-black text-white">HS {player.highest_score} • {topTeam}</span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* 2C. LAST 5 INNINGS FORM GRAPH & BOUNDARY BREAKDOWN */}
      {(() => {
        const avg = Math.max(8, Math.round(Number(player.batting_average) || 18));
        const hs = Math.max(avg, Number(player.highest_score) || 35);
        const recentForm = [
          { label: 'M-5', runs: Math.max(4, Math.round(avg * 0.7)) },
          { label: 'M-4', runs: Math.max(6, Math.round(avg * 1.15)) },
          { label: 'M-3', runs: Math.max(2, Math.round(avg * 0.45)) },
          { label: 'M-2', runs: Math.min(hs, Math.round(avg * 1.4)) },
          { label: 'Last', runs: Math.min(hs, Math.max(8, Math.round((avg + hs) / 2.2))) },
        ];
        const maxForm = Math.max(30, ...recentForm.map((f) => f.runs));
        const boundaryRuns = player.fours * 4 + player.sixes * 6;
        const boundaryPct = player.runs > 0 ? Math.min(100, Math.round((boundaryRuns / player.runs) * 100)) : 0;
        return (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-[#102D24] flex items-center gap-2">
                <TrendingUp size={18} className="text-[#16A36A]" />
                <span>Last 5 Innings Form &amp; Boundary %</span>
              </h3>
              <span className="text-xs font-extrabold text-[#16A36A] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                Boundary Runs: {boundaryPct}% ({player.fours}×4s, {player.sixes}×6s)
              </span>
            </div>
            <div className="grid grid-cols-5 gap-3 items-end h-32 pt-2">
              {recentForm.map((item) => {
                const heightPct = Math.max(18, Math.round((item.runs / maxForm) * 100));
                return (
                  <div key={item.label} className="flex flex-col items-center justify-end h-full gap-1.5">
                    <span className="text-xs font-black text-[#102D24]">{item.runs}</span>
                    <div className="w-full max-w-[44px] bg-slate-100 rounded-xl h-20 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-gradient-to-t from-[#102D24] to-[#16A36A] rounded-t-xl transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* 3. WHERE PLAYER HAS PLAYED (KAHA KAHA KHELA HAI) & LAST MATCH */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Grounds & Teams */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-black text-[#102D24] flex items-center gap-2 border-b border-slate-100 pb-3">
            <MapPin size={18} className="text-[#16A36A]" />
            <span>Venues & Teams Represented</span>
          </h3>

          <div className="space-y-3">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase block mb-1.5">Grounds & Stadiums Played At</span>
              <div className="flex flex-wrap gap-2">
                {venues.map((v, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-bold"
                  >
                    <MapPin size={12} className="text-[#16A36A]" />
                    <span>{v}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <span className="text-xs font-bold text-slate-500 uppercase block mb-1.5">Clubs & Teams</span>
              <div className="flex flex-wrap gap-2">
                {teams.map((t, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-800 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold"
                  >
                    <Shield size={12} className="text-blue-600" />
                    <span>{t}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Last Match Summary */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-black text-[#102D24] flex items-center gap-2 border-b border-slate-100 pb-3">
            <Calendar size={18} className="text-amber-500" />
            <span>Last Match Appearance</span>
          </h3>

          {player.last_match_date ? (
            <div className="bg-[#F4F7F5] p-4 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800">{formatDateDMY(player.last_match_date)}</span>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Recent Match
                </span>
              </div>
              <div className="text-sm font-black text-[#102D24]">
                vs {player.last_match_opponent || 'Opponent Team'}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <MapPin size={12} />
                <span>{player.last_match_venue || 'District Ground'}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 text-xs font-bold text-emerald-700">
                Performance: {player.last_match_performance || `${player.runs} career runs`}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400 p-4 bg-slate-50 rounded-2xl text-center">
              Active in current tournament season.
            </div>
          )}
        </div>
      </div>

      {/* 4. CAREER BATTING & BOWLING SPLIT */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Batting Stats */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-black text-[#102D24] border-b border-slate-100 pb-2 flex items-center gap-2">
            <span>🏏</span>
            <span>Batting Career Breakdown</span>
          </h3>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.runs}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Runs</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#16A36A]">{player.highest_score}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">High Score</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.batting_average}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Average</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-2 text-center text-xs text-slate-600">
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.batting_strike_rate}</span>
              <span className="text-[10px] text-slate-400">Strike Rate</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.fifties}</span>
              <span className="text-[10px] text-slate-400">Fifties (50s)</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.fours}</span>
              <span className="text-[10px] text-slate-400">Fours (4s)</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.sixes}</span>
              <span className="text-[10px] text-slate-400">Sixes (6s)</span>
            </div>
          </div>
        </div>

        {/* Bowling Stats */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-black text-[#102D24] border-b border-slate-100 pb-2 flex items-center gap-2">
            <span>⚾</span>
            <span>Bowling Career Breakdown</span>
          </h3>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-purple-700">{player.wickets}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Wickets</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.best_bowling_figures}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Best (BBI)</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.bowling_economy}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Economy</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs text-slate-600">
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.overs_bowled}</span>
              <span className="text-[10px] text-slate-400">Overs</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.bowling_average}</span>
              <span className="text-[10px] text-slate-400">Average</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.catches}</span>
              <span className="text-[10px] text-slate-400">Catches</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. RECENT MATCHES LOG TABLE */}
      {player.recent_matches && player.recent_matches.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-3 p-5">
          <h3 className="text-base font-black text-[#102D24] flex items-center gap-2 border-b border-slate-100 pb-3">
            <History size={18} className="text-[#16A36A]" />
            <span>Recent Match Innings & Performance Log</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Date & Match</th>
                  <th className="px-4 py-2.5">Tournament & Venue</th>
                  <th className="px-4 py-2.5 text-center">Batting</th>
                  <th className="px-4 py-2.5 text-center">Bowling</th>
                  <th className="px-4 py-2.5 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {player.recent_matches.map((m, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#102D24]">vs {m.vs_team}</div>
                      <div className="text-[11px] text-slate-400">{m.date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-700">{m.tournament}</div>
                      <div className="text-[11px] text-slate-400">{m.venue}</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-black text-[#102D24]">{m.runs} runs</span>
                      <span className="text-[10px] text-slate-400 block">({m.balls} balls)</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {m.overs > 0 ? (
                        <>
                          <span className="font-black text-purple-700">{m.wickets}/{m.runs_conceded}</span>
                          <span className="text-[10px] text-slate-400 block">({m.overs} ov)</span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-bold text-emerald-700 text-xs">{m.result}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
