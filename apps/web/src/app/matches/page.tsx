import React from 'react';
import Link from 'next/link';
import LiveMatchCard from '../../components/LiveMatchCard';
import { LiveMatchAutoRefresh } from '../../components/LiveMatchAutoRefresh';
import { getAllMatches, getScoreSnapshot, getTournaments } from '../../lib/supabaseClient';
import { Calendar, Trophy, ArrowRight } from 'lucide-react';
import MatchCountdownBadge from '../../components/MatchCountdownBadge';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Live Cricket Scores & Match Fixtures',
  description:
    'Follow live ball-by-ball cricket scores, upcoming fixtures, match timings, and YouTube live streams across grassroots cricket tournaments on CricketMitra.',
  alternates: { canonical: '/matches' },
};

export default async function MatchesPage() {
  const [matches, tournaments] = await Promise.all([
    getAllMatches(),
    getTournaments(),
  ]);

  const tournamentById = new Map(tournaments.map((t) => [t.id, t]));
  const liveMatches = matches.filter((m) => ['in_progress', 'toss', 'innings_break', 'super_over'].includes(m.status));
  const upcomingMatches = matches.filter((m) => m.status === 'scheduled');
  const pastMatches = matches.filter((m) => m.status === 'completed');

  const liveSnapshots = await Promise.all(
    liveMatches.slice(0, 6).map(async (m) => ({
      match: m,
      snapshot: await getScoreSnapshot(m.id),
      tournament: tournamentById.get(m.tournament_id),
    }))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div>
        <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
          Match Center
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
            Matches &amp; Results
          </h1>
          <LiveMatchAutoRefresh isLive={liveMatches.length > 0} />
        </div>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Live games, upcoming fixtures, and verified scorecards from active cricket tournaments.
        </p>
      </div>

      {/* LIVE SECTION */}
      {liveSnapshots.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span>
            <h2 className="text-xl font-black text-[#102D24]">
              Live Now ({liveSnapshots.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {liveSnapshots.map(({ match, snapshot, tournament }) => (
              <LiveMatchCard
                key={match.id}
                snapshot={snapshot}
                tournamentName={tournament?.name || match.tournament_name || 'CricketMitra Tournament'}
                roundName={match.round_name || 'Live Match'}
                venueName={match.venue || tournament?.venue_name || 'Cricket Ground'}
              />
            ))}
          </div>
        </section>
      )}

      {/* UPCOMING FIXTURES */}
      <section className="space-y-4">
        <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
          <Calendar size={20} className="text-[#16A36A]" />
          <span>Upcoming Matches ({upcomingMatches.length})</span>
        </h2>
        {upcomingMatches.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
            No upcoming matches scheduled yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingMatches.map((m) => (
              <div
                key={m.id}
                className="cm-card-interactive p-5 flex flex-col justify-between space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-2">
                  <span className="font-bold text-[#102D24]">
                    {tournamentById.get(m.tournament_id)?.name || m.tournament_name || 'Tournament Match'}
                  </span>
                  <span className="bg-emerald-50 text-[#16A36A] px-2 py-0.5 rounded font-bold text-[10px] uppercase">
                    Scheduled • {m.overs || 10} Ov
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="w-7 h-7 rounded-full bg-[#16A36A] text-white text-xs font-black flex items-center justify-center shrink-0">
                      {(m.team_a_name || 'A')[0].toUpperCase()}
                    </span>
                    <span className="font-black text-sm text-[#102D24] truncate">{m.team_a_name || 'Team A'}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-[#F4B942] text-[#102D24] text-[10px] font-black shrink-0">
                    VS
                  </span>
                  <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                    <span className="font-black text-sm text-[#102D24] truncate text-right">{m.team_b_name || 'Team B'}</span>
                    <span className="w-7 h-7 rounded-full bg-blue-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                      {(m.team_b_name || 'B')[0].toUpperCase()}
                    </span>
                  </div>
                </div>
                <MatchCountdownBadge matchDate={m.match_date} status={m.status} />
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs gap-2">
                  <span className="text-slate-500 truncate">{m.venue || 'Cricket Ground'}</span>
                  <Link
                    href={`/match/${m.id}`}
                    className="cm-btn-secondary !px-3.5 !py-2 !text-xs shrink-0"
                  >
                    <span>Match Center</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* COMPLETED MATCHES */}
      <section className="space-y-4">
        <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
          <Trophy size={20} className="text-amber-500" />
          <span>Recent Match Results</span>
        </h2>
        {pastMatches.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
            No completed match results yet. Completed scorecards will appear here automatically.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pastMatches.map((m) => {
            const marginText = String(m.win_margin || '').trim();
            const marginLower = marginText.toLowerCase();
            const resultType = String((m as any).result_type || '').toLowerCase();
            const isTie = resultType === 'tie' || marginLower.includes('tied');
            const isNoResult =
              resultType === 'no_result' ||
              marginLower.includes('no result') ||
              marginLower.includes('abandoned') ||
              marginLower.includes('cancelled');
            const winner = !isTie && !isNoResult
              ? (m.winner_team_id === m.team_a_id
                  ? m.team_a_name
                  : m.winner_team_id === m.team_b_id
                  ? m.team_b_name
                  : null)
              : null;
            const statusPill = isTie ? 'Tied' : isNoResult ? (marginText || 'No Result') : 'Completed';
            return (
            <div
              key={m.id}
              className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-2 gap-2">
                <span className="font-bold text-[#102D24] truncate">{tournamentById.get(m.tournament_id)?.name || m.tournament_name || 'Tournament Match'}</span>
                <span className={`px-2 py-0.5 rounded font-semibold text-[10px] shrink-0 ${
                  isTie ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-700'
                }`}>
                  {statusPill}
                </span>
              </div>

              <div>
                <div className="text-base font-bold text-[#102D24] flex flex-wrap items-center gap-1.5">
                  <span className={winner === m.team_a_name ? 'text-[#16A36A] font-black' : 'text-[#102D24]'}>
                    {m.team_a_name}
                  </span>
                  <span className="text-slate-400 font-normal text-xs">vs</span>
                  <span className={winner === m.team_b_name ? 'text-[#16A36A] font-black' : 'text-[#102D24]'}>
                    {m.team_b_name}
                  </span>
                </div>
                {winner && (
                  <div className="text-xs font-extrabold text-[#16A36A] mt-1">
                    {marginText && marginText.toLowerCase().includes(winner.toLowerCase())
                      ? `🏆 ${marginText}`
                      : `🏆 Winner: ${winner}${marginText ? ` • ${marginText}` : ''}`}
                  </div>
                )}
                {!winner && marginText && (
                  <div className="text-xs font-semibold text-slate-600 mt-1">
                    {marginText}
                  </div>
                )}
                {(m as any).player_of_the_match_name && (
                  <div className="text-[11px] font-bold text-amber-700 mt-1">
                    🏅 MOTM: {(m as any).player_of_the_match_name}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs gap-2">
                <span className="text-slate-500 truncate">{m.venue}</span>
                <Link
                  href={`/match/${m.id}`}
                  className="bg-[#102D24] hover:bg-[#16A36A] active:scale-95 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-all shrink-0 min-h-[40px]"
                >
                  <span>Scorecard</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
            );
          })}
        </div>
        )}
      </section>
    </div>
  );
}
