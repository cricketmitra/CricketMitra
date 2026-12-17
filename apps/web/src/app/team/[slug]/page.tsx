import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTeams, getPlayers, getAllMatches } from '../../../lib/supabaseClient';
import { classifyPlayerArchetypes } from '../../../shared/scoring/analyticsEngine';
import { Users, MapPin, Trophy, Shield, ArrowLeft } from 'lucide-react';

export const revalidate = 0;

export default async function TeamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const teams = await getTeams();
  const team = teams.find((t) => t.slug === slug);

  if (!team) {
    notFound();
  }

  const [players, allMatches] = await Promise.all([getPlayers(), getAllMatches()]);
  const teamCity = String(team.city || '').trim().toLowerCase();
  const teamName = String(team.name || '').trim().toLowerCase();
  const teamPlayers = teamCity
    ? players.filter((p) => String(p.city || '').trim().toLowerCase() === teamCity)
    : [];
  const teamMatches = allMatches
    .filter(
      (m) =>
        m.team_a_id === team.id ||
        m.team_b_id === team.id ||
        String(m.team_a_name || '').trim().toLowerCase() === teamName ||
        String(m.team_b_name || '').trim().toLowerCase() === teamName
    )
    .slice(0, 5);
  const matchesPlayed = Number(team.matches_played || 0);
  const matchesWon = Number(team.matches_won || 0);
  const matchesLost = Number(team.matches_lost || 0);
  const winRate = matchesPlayed > 0 ? Math.round((matchesWon / matchesPlayed) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link
        href="/teams"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>All Teams</span>
      </Link>

      {/* Team Header */}
      <div className="bg-[#102D24] text-white p-6 sm:p-8 rounded-3xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 border-emerald-800">
        <div className="space-y-2">
          <div className="inline-block bg-[#F4B942] text-[#102D24] text-xs font-black px-2.5 py-0.5 rounded">
            {team.short_name}
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">{team.name}</h1>
          <div className="flex items-center gap-2 text-xs text-emerald-200">
            <MapPin size={14} className="text-[#16A36A]" />
            <span>{team.city}, {team.district}</span>
            {team.captain_name && <span>• Captain: {team.captain_name}</span>}
          </div>
        </div>

        <div className="flex gap-4 bg-[#0b1f19] p-4 rounded-2xl border border-emerald-900 text-center">
          <div>
            <div className="text-2xl font-black text-white">{matchesPlayed}</div>
            <div className="text-[10px] text-emerald-300">Matches</div>
          </div>
          <div className="border-l border-emerald-800 pl-4">
            <div className="text-2xl font-black text-[#16A36A]">{matchesWon}</div>
            <div className="text-[10px] text-emerald-300">Won</div>
          </div>
          <div className="border-l border-emerald-800 pl-4">
            <div className="text-2xl font-black text-red-400">{matchesLost}</div>
            <div className="text-[10px] text-emerald-300">Lost</div>
          </div>
          <div className="border-l border-emerald-800 pl-4">
            <div className="text-2xl font-black text-[#F4B942]">{winRate}%</div>
            <div className="text-[10px] text-emerald-300">Win %</div>
          </div>
        </div>
      </div>

      {/* Recent 5 Matches & Head-to-Head Form */}
      {teamMatches.length > 0 && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
          <h2 className="text-lg font-black text-[#102D24] flex items-center gap-2">
            <Trophy size={18} className="text-[#F4B942]" />
            <span>Recent Matches &amp; Head-to-Head Form</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {teamMatches.map((m) => (
              <Link
                key={m.id}
                href={`/match/${m.id}`}
                className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 hover:border-[#16A36A] transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-black text-[#102D24]">
                    {m.team_a_name} vs {m.team_b_name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {m.win_margin || `${m.overs} Overs • ${m.venue}`}
                  </div>
                </div>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                  {m.status === 'in_progress' ? 'LIVE' : m.status}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Squad / Players */}
      <div className="space-y-4">
        <h2 className="text-2xl font-black text-[#102D24]">Team Squad Roster</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {teamPlayers.length === 0 && (
            <div className="sm:col-span-2 md:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 text-xs text-slate-500">
              No players are listed for this team locality yet.
            </div>
          )}
          {teamPlayers.map((player) => {
            const archetypes = classifyPlayerArchetypes({
              playingRole: player.playing_role,
              runs: player.runs,
              matches: player.matches,
              battingAverage: player.batting_average,
              strikeRate: player.batting_strike_rate,
              sixes: player.sixes,
              wickets: player.wickets,
              economy: player.bowling_economy,
              isCaptain: team.captain_name === player.full_name,
            });
            return (
              <Link
                key={player.id}
                href={`/player/${player.slug}`}
                className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-[#16A36A] transition-all flex items-center justify-between shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="font-bold text-[#102D24]">{player.full_name}</h4>
                    {archetypes.slice(0, 2).map((b) => (
                      <span
                        key={b.label}
                        className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-[#102D24]"
                      >
                        {b.label}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500">{player.playing_role}</p>
                  <p className="text-[11px] text-slate-400">{player.batting_style}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-sm font-black text-[#16A36A]">{player.runs} Runs</span>
                  <span className="block text-[10px] text-purple-700 font-bold">{player.wickets} Wickets</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
