import React from 'react';
import Link from 'next/link';
import LiveMatchCard from '../components/LiveMatchCard';
import LiveMatchTicker from '../components/LiveMatchTicker';
import { LiveMatchAutoRefresh } from '../components/LiveMatchAutoRefresh';
import TournamentCard from '../components/TournamentCard';
import MatchCountdownBadge from '../components/MatchCountdownBadge';
import PointsTable from '../components/PointsTable';
import HomeHeroRoleActions from '../components/HomeHeroRoleActions';
import HomeRoleWidgets from '../components/HomeRoleWidgets';
import {
  getTournaments,
  getAllMatches,
  getScoreSnapshot,
  getStandings,
  getPlayers,
} from '../lib/supabaseClient';
import {
  Trophy,
  Activity,
  ArrowRight,
  BarChart2,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function HomePage() {
  const [tournaments, allMatches, players] = await Promise.all([
    getTournaments(),
    getAllMatches(),
    getPlayers(),
  ]);

  const liveMatches = allMatches.filter((m) =>
    ['in_progress', 'toss', 'innings_break', 'super_over'].includes(m.status)
  );
  const upcomingMatches = allMatches.filter((m) => m.status === 'scheduled');
  const ongoingTournament =
    tournaments.find((t) => t.status === 'ongoing') || tournaments[0];
  const featuredLiveMatch = liveMatches[0] || null;
  const [snapshot, standings] = await Promise.all([
    featuredLiveMatch ? getScoreSnapshot(featuredLiveMatch.id) : Promise.resolve(null),
    ongoingTournament ? getStandings(ongoingTournament.id) : Promise.resolve([]),
  ]);

  const topBatsmen = [...players].sort((a, b) => b.runs - a.runs).slice(0, 3);
  const topBowlers = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 3);

  return (
    <div className="min-h-screen bg-[#F4F7F5]">
      <LiveMatchTicker liveMatches={liveMatches} upcomingMatches={upcomingMatches} />
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#091E16] via-[#102D24] to-[#143D30] text-white border-b border-emerald-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/80 border border-emerald-700/60 text-xs font-bold text-[#F4B942]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Grassroots Cricket Tournaments & Live Scoring</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.1]">
                Your Cricket,{' '}
                <span className="text-[#F4B942]">Your Community.</span>
              </h1>

              <p className="text-sm sm:text-base text-emerald-100/80 max-w-xl leading-relaxed">
                Host tournaments with custom overs & rules, approve team squads & UPI payments, score matches ball-by-ball, and sync everything live between Web and Android App.
              </p>

              <HomeHeroRoleActions />

              <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-emerald-200/80">
                <Link
                  href="/download"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold transition-colors"
                >
                  <Smartphone className="w-4 h-4 text-[#F4B942]" />
                  <span>Download Android App v2.0</span>
                </Link>
                <Link
                  href="/tournaments"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-emerald-100 font-semibold transition-colors"
                >
                  <Trophy className="w-4 h-4 text-[#16A36A]" />
                  <span>Browse {tournaments.length} Tournaments</span>
                </Link>
              </div>
            </div>

            {/* Featured Live Card or Platform Summary */}
            <div className="lg:col-span-5">
              {featuredLiveMatch && snapshot ? (
                <div className="bg-white/5 backdrop-blur-sm border border-white/15 rounded-3xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-red-400 uppercase tracking-wider">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      Live Match Center
                    </span>
                    <div className="flex items-center gap-2">
                      <LiveMatchAutoRefresh isLive={liveMatches.length > 0} />
                      <Link
                        href="/live"
                        className="text-xs font-bold text-[#F4B942] hover:underline"
                      >
                        All Live →
                      </Link>
                    </div>
                  </div>
                  <LiveMatchCard
                    snapshot={snapshot}
                    tournamentName={ongoingTournament?.name}
                    venueName={featuredLiveMatch.venue}
                  />
                </div>
              ) : (
                <div className="bg-white/5 border border-white/15 rounded-3xl p-6 space-y-4">
                  <div className="flex items-center gap-2 text-[#F4B942] font-extrabold text-sm">
                    <Activity className="w-4 h-4" />
                    <span>Live Match Center</span>
                  </div>
                  <p className="text-sm text-emerald-100/80 leading-relaxed">
                    No live matches are in progress right now. Explore upcoming tournaments or host a new tournament.
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div className="rounded-2xl bg-emerald-950/60 border border-emerald-800/50 p-3 text-center">
                      <div className="text-lg font-black text-white">{tournaments.length}</div>
                      <div className="text-[10px] text-emerald-300 font-semibold uppercase">Events</div>
                    </div>
                    <div className="rounded-2xl bg-emerald-950/60 border border-emerald-800/50 p-3 text-center">
                      <div className="text-lg font-black text-[#F4B942]">{liveMatches.length}</div>
                      <div className="text-[10px] text-emerald-300 font-semibold uppercase">Live</div>
                    </div>
                    <div className="rounded-2xl bg-emerald-950/60 border border-emerald-800/50 p-3 text-center">
                      <div className="text-lg font-black text-[#16A36A]">{players.length}</div>
                      <div className="text-[10px] text-emerald-300 font-semibold uppercase">Players</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        <HomeRoleWidgets />

        {/* Live & Upcoming Matches Strip */}
        {(liveMatches.length > 0 || upcomingMatches.length > 0) && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {liveMatches.length > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                )}
                <h2 className="text-xl font-black text-slate-900">
                  {liveMatches.length > 0 ? 'Live & Upcoming Matches' : 'Upcoming Matches'}
                </h2>
              </div>
              <Link
                href="/live"
                className="inline-flex items-center gap-1 text-sm font-bold text-[#16A36A] hover:underline"
              >
                <span>View All</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[...liveMatches, ...upcomingMatches].slice(0, 6).map((m) => {
                const isLive = ['in_progress', 'toss', 'innings_break', 'super_over'].includes(m.status);
                return (
                <Link
                  key={m.id}
                  href={`/match/${m.id}`}
                  className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:border-[#16A36A] transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-red-600 uppercase">
                        <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                        LIVE
                      </span>
                    ) : (
                      <span className="text-[11px] font-extrabold text-[#16A36A] uppercase">
                        UPCOMING
                      </span>
                    )}
                    <span className="text-xs font-semibold text-slate-500">
                      {m.overs || 10} Overs
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-6 h-6 rounded-full bg-[#16A36A] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {((m as any).team_a?.name || m.team_a_name || 'A')[0].toUpperCase()}
                      </span>
                      <span className="font-black text-xs sm:text-sm text-slate-900 truncate">
                        {(m as any).team_a?.name || m.team_a_name || 'Team A'}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-[#F4B942] text-[#102D24] text-[9px] font-black shrink-0">
                      VS
                    </span>
                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                      <span className="font-black text-xs sm:text-sm text-slate-900 truncate text-right">
                        {(m as any).team_b?.name || m.team_b_name || 'Team B'}
                      </span>
                      <span className="w-6 h-6 rounded-full bg-blue-900 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {((m as any).team_b?.name || m.team_b_name || 'B')[0].toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <MatchCountdownBadge matchDate={m.match_date} status={m.status} />
                  <p className="text-xs text-slate-500">{m.venue || 'Ground'}</p>
                </Link>
              );
              })}
            </div>
          </section>
        )}

        {/* Featured Tournaments */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#16A36A]" />
              <h2 className="text-xl font-black text-slate-900">
                Active & Upcoming Tournaments
              </h2>
            </div>
            <Link
              href="/tournaments"
              className="inline-flex items-center gap-1 text-sm font-bold text-[#16A36A] hover:underline"
            >
              <span>All Events</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {tournaments.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
              <Trophy className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                No tournaments listed yet.
              </p>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16A36A] text-white text-sm font-bold"
              >
                Host First Tournament
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {tournaments.slice(0, 6).map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          )}
        </section>

        {/* Standings & Rankings (only when real data exists) */}
        {(standings.length > 0 || topBatsmen.length > 0 || topBowlers.length > 0) && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {standings.length > 0 && ongoingTournament && (
              <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-black text-slate-900 text-base">
                    {ongoingTournament.name} — Points Table
                  </h3>
                  <Link
                    href={`/tournament/${ongoingTournament.slug}`}
                    className="text-xs font-bold text-[#16A36A] hover:underline"
                  >
                    Full Table →
                  </Link>
                </div>
                <PointsTable standings={standings} />
              </div>
            )}

            {(topBatsmen.length > 0 || topBowlers.length > 0) && (
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart2 className="w-4 h-4 text-[#16A36A]" />
                    <h3 className="font-black text-slate-900 text-base">
                      Top Performers
                    </h3>
                  </div>
                  <Link
                    href="/rankings"
                    className="text-xs font-bold text-[#16A36A] hover:underline"
                  >
                    Rankings →
                  </Link>
                </div>

                {topBatsmen.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Top Run Scorers
                    </p>
                    {topBatsmen.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-[#102D24] text-[#F4B942] text-xs font-black flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-bold text-slate-800 truncate">
                            {p.full_name}
                          </span>
                        </div>
                        <span className="text-sm font-black text-[#16A36A] shrink-0">
                          {p.runs} runs
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {topBowlers.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Top Wicket Takers
                    </p>
                    {topBowlers.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-bold text-slate-800 truncate">
                            {p.full_name}
                          </span>
                        </div>
                        <span className="text-sm font-black text-slate-900 shrink-0">
                          {p.wickets} wkts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
