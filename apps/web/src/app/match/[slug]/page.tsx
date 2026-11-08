import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMatchById, getScoreSnapshot } from '../../../lib/supabaseClient';
import {
  Trophy,
  Activity,
  ArrowLeft,
  PenTool,
  Zap,
  MapPin,
  Calendar,
  Clock,
  Shield,
} from 'lucide-react';

export const revalidate = 10; // Rapid revalidation for live match updates

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = await getMatchById(slug);

  if (!match) {
    notFound();
  }

  const snapshot = await getScoreSnapshot(match.id);

  return (
    <div className="space-y-6 pb-16">
      {/* Top Banner Navigation */}
      <div className="bg-[#102D24] text-white py-4 px-4 sm:px-6 lg:px-8 border-b border-emerald-900">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link
            href="/matches"
            className="flex items-center gap-1.5 text-xs text-emerald-200 hover:text-white"
          >
            <ArrowLeft size={16} />
            <span>All Matches</span>
          </Link>

          <Link
            href={`/scorer/${match.id}`}
            className="bg-[#F4B942] hover:bg-amber-400 text-[#102D24] font-black text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow"
          >
            <PenTool size={14} />
            <span>Open Scorer Console</span>
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Match Header Information */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white bg-red-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                {snapshot.status === 'in_progress' ? 'LIVE' : snapshot.status.toUpperCase()}
              </span>
              <span className="text-xs text-slate-500 font-semibold">
                {match.round_name || 'Match 3'} • {match.match_type} ({match.overs} Overs)
              </span>
            </div>
            <div className="text-xs text-slate-600 flex items-center gap-1">
              <MapPin size={14} className="text-[#16A36A]" />
              <span>{match.venue}</span>
            </div>
          </div>

          {/* Teams and Score Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* Team A */}
            <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-black text-[#102D24]">{match.team_a_name}</h2>
                <span className="text-xs text-slate-500">
                  {match.toss_winner_team_id === match.team_a_id ? 'Toss Winner' : ''}
                </span>
              </div>
              <div className="text-right">
                <div className="text-2xl font-black text-[#16A36A]">
                  {snapshot.total_runs}/{snapshot.total_wickets}
                </div>
                <div className="text-xs font-bold text-slate-500">
                  ({snapshot.overs_formatted} ov)
                </div>
              </div>
            </div>

            {/* Team B */}
            <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-black text-[#102D24]">{match.team_b_name}</h2>
                <span className="text-xs text-slate-500">
                  {match.toss_winner_team_id === match.team_b_id ? 'Toss Winner' : ''}
                </span>
              </div>
              <div className="text-right">
                <div className="text-2xl font-black text-slate-700">
                  {snapshot.target_runs ? `${snapshot.target_runs - 1}/7` : '164/7'}
                </div>
                <div className="text-xs font-bold text-slate-500">(20.0 ov)</div>
              </div>
            </div>
          </div>

          {/* Target Equation */}
          {snapshot.target_runs && snapshot.runs_needed !== undefined && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2 font-black text-[#102D24]">
                <Zap size={18} className="text-[#16A36A]" />
                <span>
                  {snapshot.batting_team_name} need{' '}
                  <strong className="text-[#16A36A] text-lg">{snapshot.runs_needed}</strong> runs to win ({snapshot.balls_remaining} balls remaining)
                </span>
              </div>
              <div className="flex items-center gap-3 font-semibold text-slate-700">
                <span>CRR: <strong>{snapshot.current_run_rate}</strong></span>
                {snapshot.required_run_rate !== undefined && (
                  <span>RRR: <strong className="text-amber-600">{snapshot.required_run_rate}</strong></span>
                )}
              </div>
            </div>
          )}

          {/* Recent Balls Reel */}
          <div className="pt-2 flex items-center justify-between text-xs text-slate-600 border-t border-slate-100">
            <span className="font-bold">Ball-by-Ball Reel:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {snapshot.recent_balls.map((b, i) => (
                <span
                  key={i}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                    b.includes('W')
                      ? 'bg-red-600 text-white'
                      : b === '6'
                      ? 'bg-purple-600 text-white'
                      : b === '4'
                      ? 'bg-blue-600 text-white'
                      : b.includes('wd') || b.includes('nb')
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Live Scorecard Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-6 p-6">
          <h3 className="text-lg font-black text-[#102D24] border-b border-slate-100 pb-3 flex items-center gap-2">
            <span>🏏</span>
            <span>Batting Scorecard ({snapshot.batting_team_name})</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">Batsman</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-2 text-center font-black">R</th>
                  <th className="py-2.5 px-2 text-center">B</th>
                  <th className="py-2.5 px-2 text-center">4s</th>
                  <th className="py-2.5 px-2 text-center">6s</th>
                  <th className="py-2.5 px-3 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* Current Striker */}
                <tr className="bg-emerald-50/40 font-semibold">
                  <td className="py-2.5 px-3 text-[#102D24] font-bold flex items-center gap-1.5">
                    <span className="text-[#16A36A] font-black">★</span>
                    <span>{snapshot.current_striker.player_name}</span>
                  </td>
                  <td className="py-2.5 px-3 text-emerald-800 text-xs font-bold">Not Out</td>
                  <td className="py-2.5 px-2 text-center font-black text-[#16A36A] text-base">
                    {snapshot.current_striker.runs}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-600">
                    {snapshot.current_striker.balls}
                  </td>
                  <td className="py-2.5 px-2 text-center">{snapshot.current_striker.fours}</td>
                  <td className="py-2.5 px-2 text-center">{snapshot.current_striker.sixes}</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {snapshot.current_striker.strike_rate}
                  </td>
                </tr>

                {/* Non-Striker */}
                <tr className="font-semibold">
                  <td className="py-2.5 px-3 text-[#102D24] font-bold">
                    {snapshot.current_non_striker.player_name}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 text-xs">Not Out</td>
                  <td className="py-2.5 px-2 text-center font-black text-slate-900 text-base">
                    {snapshot.current_non_striker.runs}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-600">
                    {snapshot.current_non_striker.balls}
                  </td>
                  <td className="py-2.5 px-2 text-center">{snapshot.current_non_striker.fours}</td>
                  <td className="py-2.5 px-2 text-center">{snapshot.current_non_striker.sixes}</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {snapshot.current_striker.strike_rate}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Bowler Details */}
          <div className="pt-4 border-t border-slate-200">
            <h4 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-2">
              Bowling Figures ({snapshot.bowling_team_name})
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Bowler</th>
                    <th className="py-2.5 px-2 text-center">O</th>
                    <th className="py-2.5 px-2 text-center">M</th>
                    <th className="py-2.5 px-2 text-center">R</th>
                    <th className="py-2.5 px-2 text-center font-black">W</th>
                    <th className="py-2.5 px-3 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-medium">
                    <td className="py-2.5 px-3 font-bold text-[#102D24]">
                      {snapshot.current_bowler.player_name}
                    </td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_bowler.overs_formatted}</td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_bowler.maidens}</td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_bowler.runs_conceded}</td>
                    <td className="py-2.5 px-2 text-center font-black text-purple-700">
                      {snapshot.current_bowler.wickets}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      {snapshot.current_bowler.economy}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
