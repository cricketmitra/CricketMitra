import React from 'react';
import Link from 'next/link';
import { Award, Flame, Trophy } from 'lucide-react';
import type { Player } from '../shared/types/index';
import { calculatePlayerMVPPoints } from '../shared/scoring/mvpCalculator';

interface TournamentLeaderboardSectionProps {
  players: Player[];
  tournamentName: string;
}

export default function TournamentLeaderboardSection({
  players,
  tournamentName,
}: TournamentLeaderboardSectionProps) {
  const orangeCap = [...players].sort((a, b) => b.runs - a.runs).slice(0, 5);
  const purpleCap = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 5);
  const mvpLeaders = [...players]
    .map((p) =>
      calculatePlayerMVPPoints({
        playerId: p.id,
        playerName: p.full_name,
        teamId: p.city,
        teamName: p.teams_played_for?.[0] || p.city,
        batting: {
          runs: p.runs,
          balls: Math.max(1, Math.round((p.runs / Math.max(50, p.batting_strike_rate || 100)) * 100)),
          fours: p.fours,
          sixes: p.sixes,
          isOut: true,
        },
        bowling: {
          overs: Math.max(1, p.matches),
          maidens: 0,
          runsConceded: Math.round(p.matches * (p.bowling_economy || 6)),
          wickets: p.wickets,
          dotBalls: p.wickets * 4,
        },
      })
    )
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-black text-[#102D24]">
            Tournament Leaderboards (100% Free)
          </h2>
          <p className="text-xs text-slate-500">
            Orange Cap, Purple Cap &amp; MVP rankings for {tournamentName} — no PRO paywall!
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Orange Cap */}
        <div className="bg-white rounded-3xl p-5 border border-amber-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-700">
            <Flame size={16} className="text-amber-500" />
            <span>Orange Cap (Most Runs)</span>
          </div>
          <div className="space-y-2.5">
            {orangeCap.map((p, idx) => (
              <Link
                key={p.id}
                href={`/player/${p.slug}`}
                className="flex items-center justify-between text-xs p-2 rounded-xl hover:bg-amber-50 transition-colors"
              >
                <span className="font-bold text-[#102D24]">
                  {idx + 1}. {p.full_name}
                </span>
                <span className="font-black text-amber-700">{p.runs} Runs</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Purple Cap */}
        <div className="bg-white rounded-3xl p-5 border border-purple-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-purple-700">
            <Trophy size={16} className="text-purple-600" />
            <span>Purple Cap (Most Wickets)</span>
          </div>
          <div className="space-y-2.5">
            {purpleCap.map((p, idx) => (
              <Link
                key={p.id}
                href={`/player/${p.slug}`}
                className="flex items-center justify-between text-xs p-2 rounded-xl hover:bg-purple-50 transition-colors"
              >
                <span className="font-bold text-[#102D24]">
                  {idx + 1}. {p.full_name}
                </span>
                <span className="font-black text-purple-700">{p.wickets} Wkts</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Tournament MVP */}
        <div className="bg-white rounded-3xl p-5 border border-emerald-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-[#16A36A]">
            <Award size={16} className="text-[#16A36A]" />
            <span>Tournament MVP</span>
          </div>
          <div className="space-y-2.5">
            {mvpLeaders.map((p, idx) => (
              <div
                key={p.playerId}
                className="flex items-center justify-between text-xs p-2 rounded-xl bg-[#F4F7F5]"
              >
                <span className="font-bold text-[#102D24]">
                  {idx + 1}. {p.playerName}
                </span>
                <span className="font-black text-[#16A36A]">{p.totalPoints} pts</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
