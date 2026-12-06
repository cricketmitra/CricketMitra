import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMatchById, getScoreSnapshot, getTournaments } from '../../../lib/supabaseClient';
import ScoringConsole from '../../../components/ScoringConsole';
import ScorerToolsPanel from '../../../components/ScorerToolsPanel';
import ScorerUrlGuard from '../../../components/ScorerUrlGuard';
import { ArrowLeft } from 'lucide-react';

export const revalidate = 0; // Dynamic scoring page

export default async function ScorerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [snapshot, match, tournaments] = await Promise.all([
    getScoreSnapshot(id),
    getMatchById(id),
    getTournaments().catch(() => []),
  ]);

  if (!snapshot) {
    notFound();
  }

  const matchedTournament = tournaments.find((t) => t.id === match?.tournament_id);
  const tournamentName = matchedTournament?.name || 'CricketMitra Tournament';

  return (
    <div className="min-h-screen bg-[#F4F7F5] pb-16">
      {/* Top Header */}
      <div className="bg-[#102D24] text-white px-4 py-3 flex items-center justify-between border-b border-emerald-900">
        <Link
          href={`/match/${id}`}
          className="flex items-center gap-1.5 text-xs text-emerald-200 hover:text-white"
        >
          <ArrowLeft size={16} />
          <span>Exit to Match View</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="text-xs font-black text-amber-300">
            Ground Scorer Console (High Visibility Mode)
          </span>
        </div>

        <div className="text-xs text-emerald-300 hidden sm:block">
          High-contrast enabled for bright sunlight
        </div>
      </div>

      <ScorerUrlGuard tournamentName={tournamentName}>
        <ScorerToolsPanel
          matchId={id}
          teamAName={snapshot.batting_team_name || 'Team A'}
          teamBName={snapshot.bowling_team_name || 'Team B'}
          tournamentRules={{
            overs: matchedTournament?.overs || match?.overs,
            ballType: matchedTournament?.ball_type || match?.ball_type,
          }}
        />
        <ScoringConsole initialSnapshot={snapshot} />
      </ScorerUrlGuard>
    </div>
  );
}
