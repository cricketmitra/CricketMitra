import React from 'react';
import Link from 'next/link';
import LiveMatchCard from '../components/LiveMatchCard';
import TournamentCard from '../components/TournamentCard';
import PointsTable from '../components/PointsTable';
import UniversalSearchBar from '../components/UniversalSearchBar';
import HomeHeroRoleActions from '../components/HomeHeroRoleActions';
import HomeQuickChips from '../components/HomeQuickChips';
import {
  getTournaments,
  getLiveMatches,
  getScoreSnapshot,
  getStandings,
  getPlayers,
  getTeams,
} from '../lib/supabaseClient';
import {
  Trophy,
  Activity,
  ArrowRight,
  Shield,
  MapPin,
  Flame,
  Award,
  BarChart2,
  Users,
  Zap,
  Sparkles,
} from 'lucide-react';

export const revalidate = 60; // ISR cache revalidation (Cost-optimized for Vercel/Supabase)

export default async function HomePage() {
  const [tournaments, liveMatches, players, teams] = await Promise.all([
    getTournaments(),
    getLiveMatches(),
    getPlayers(),
    getTeams(),
  ]);

  const ongoingTournament = tournaments.find((t) => t.status === 'ongoing') || tournaments[0];
  const featuredLiveMatch = liveMatches[0] || null;
  const [snapshot, standings] = await Promise.all([
    featuredLiveMatch ? getScoreSnapshot(featuredLiveMatch.id) : Promise.resolve(null),
    ongoingTournament ? getStandings(ongoingTournament.id) : Promise.resolve([]),
  ]);
  const topBatsmen = [...players].sort((a, b) => b.runs - a.runs).slice(0, 3);
  const topBowlers = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 3);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1. HERO SECTION */}
      <section className="bg-gradient-to-b from-[#091E16] via-[#102D24] to-[#16382e] text-white pt-3 sm:pt-5 pb-5 sm:pb-7 px-4 sm:px-6 lg:px-8 border-b border-emerald-900/60 shadow-inner">
        <div className="max-w-7xl mx-auto">
          {/* Live Platform Announcement Badge */}
          <div className="inline-flex items-center gap-2 bg-[#06140e]/90 border border-emerald-500/40 text-emerald-300 px-3 py-1 rounded-full text-xs font-semibold mb-2.5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#16A36A] animate-ping shrink-0"></span>
            <span className="truncate">Grassroots Cricket Tournaments & Live Digital Scoring</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Hero Text */}
            <div className="lg:col-span-7 space-y-2.5">
              <h1 className="text-3xl sm:text-5xl lg:text-5xl font-black tracking-tight leading-tight">
                Your Cricket, <br />
                <span className="text-[#F4B942]">Your Community.</span>
              </h1>
              <p className="text-emerald-100/90 text-xs sm:text-sm max-w-xl leading-relaxed">
                Discover grassroots cricket tournaments, follow verified ball-by-ball scorecards,
                view upcoming fixtures, and empower local cricket talent.
              </p>

              {/* Universal Search Bar */}
              <div className="pt-1 pb-1 max-w-xl">
                <UniversalSearchBar />
              </div>

              {/* Role-Aware CTAs */}
              <HomeHeroRoleActions />

              <div className="pt-1">
                <Link
                  href="/download"
                  className="inline-flex items-center gap-2 bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black px-4 py-2 rounded-xl shadow-md transition-all"
                >
                  <span>📱 Download Android App (APK)</span>
                  <ArrowRight size={14} />
                </Link>
              </div>

              {/* Quick Metrics */}
              <div className="grid grid-cols-3 gap-2.5 pt-2.5 border-t border-emerald-800/80 max-w-md">
                <div className="bg-emerald-950/40 p-2 rounded-xl border border-emerald-800/40">
                  <div className="text-lg sm:text-xl font-black text-white">{teams.length}</div>
                  <div className="text-[10px] text-emerald-300 font-medium">Registered Teams</div>
                </div>
                <div className="bg-emerald-950/40 p-2 rounded-xl border border-emerald-800/40">
                  <div className="text-lg sm:text-xl font-black text-[#F4B942]">{tournaments.length}</div>
                  <div className="text-[10px] text-emerald-300 font-medium">Tournaments</div>
                </div>
                <div className="bg-emerald-950/40 p-2 rounded-xl border border-emerald-800/40">
                  <div className="text-lg sm:text-xl font-black text-[#16A36A]">100%</div>
                  <div className="text-[10px] text-emerald-300 font-medium">Free &amp; Live</div>
                </div>
              </div>
            </div>

            {/* Right: Live Match Spotlight Box */}
            <div className="lg:col-span-5">
              <div className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Flame size={14} className="text-red-400 animate-pulse" />
                <span>Featured Live Match</span>
              </div>
              {featuredLiveMatch && snapshot ? (
                <LiveMatchCard
                  snapshot={snapshot}
                  tournamentName={ongoingTournament?.name || 'Live Tournament'}
                  roundName={featuredLiveMatch.round_name || 'Live Match'}
                  venueName={featuredLiveMatch.venue || ongoingTournament?.venue_name || 'Main Cricket Ground'}
                />
              ) : (
                <div className="bg-[#0b1f19] border border-emerald-800/80 rounded-3xl p-6 text-center space-y-3 shadow-lg">
                  <Activity size={28} className="text-[#16A36A] mx-auto" />
                  <h3 className="text-base font-black text-white">No Live Match Right Now</h3>
                  <p className="text-xs text-emerald-200/80">
                    Start a match from the Scorer Console or browse scheduled tournaments.
                  </p>
                  <div className="flex justify-center gap-2 pt-1">
                    <Link
                      href="/live"
                      className="bg-[#16A36A] hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
                    >
                      View Match Center
                    </Link>
                    <Link
                      href="/tournaments"
                      className="bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-700 text-xs font-bold px-4 py-2 rounded-xl transition-colors"
                    >
                      Tournaments
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* MOBILE QUICK-ACTION CHIPS STRIP (Role-Aware) */}
      <HomeQuickChips />

      {/* 2. MAIN CONTENT CONTAINER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* SECTION: FEATURED TOURNAMENTS */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider flex items-center gap-1.5">
                <Trophy size={13} />
                <span>Featured Competitions</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#102D24] mt-0.5">
                Active Tournaments
              </h2>
            </div>
            <Link
              href="/tournaments"
              className="text-xs sm:text-sm font-bold text-[#16A36A] hover:underline flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200"
            >
              <span>View All</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {tournaments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tournaments.map((tournament) => (
                <TournamentCard key={tournament.id} tournament={tournament} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-2">
              <p className="text-sm font-bold text-[#102D24]">No Active Tournaments Yet</p>
              <p className="text-xs text-slate-500">
                Organizers can publish a new tournament to start team registrations and live scoring.
              </p>
            </div>
          )}
        </section>

        {/* SECTION: TOURNAMENT POINTS TABLE & TOP PERFORMERS */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Points Table (8 Cols) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-black text-[#102D24] flex items-center gap-2">
                <BarChart2 size={22} className="text-[#16A36A]" />
                <span>{ongoingTournament ? `${ongoingTournament.name} Standings` : 'Tournament Standings'}</span>
              </h2>
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Includes Net Run Rate (NRR)</span>
            </div>
            {standings.length > 0 ? (
              <PointsTable standings={standings} tournamentName={ongoingTournament?.name || 'Tournament Standings'} />
            ) : (
              <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center text-xs text-slate-500">
                Points table will update automatically as tournament matches are completed.
              </div>
            )}
          </div>

          {/* Top Performers Spotlight (4 Cols) */}
          <div className="lg:col-span-4 space-y-4">
            <h2 className="text-xl sm:text-2xl font-black text-[#102D24] flex items-center gap-2">
              <Award className="text-amber-500" />
              <span>Top Performers</span>
            </h2>

            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-5">
              {/* Top Runs */}
              <div>
                <div className="text-xs font-black text-amber-700 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                  <span>Orange Cap (Most Runs)</span>
                  <span>Runs (Avg)</span>
                </div>
                <div className="space-y-2">
                  {topBatsmen.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs pb-2.5 border-b border-slate-100 last:border-0"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-900 font-black flex items-center justify-center text-[10px] shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-bold text-[#102D24] block">{p.full_name}</span>
                          <span className="text-[10px] text-slate-400">{p.city}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-amber-700 text-sm block">{p.runs}</span>
                        <span className="text-[10px] text-slate-500">Avg {p.batting_average}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Wickets */}
              <div className="pt-2 border-t border-slate-200">
                <div className="text-xs font-black text-purple-700 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                  <span>Purple Cap (Most Wickets)</span>
                  <span>Wkts (Econ)</span>
                </div>
                <div className="space-y-2">
                  {topBowlers.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs pb-2.5 border-b border-slate-100 last:border-0"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-900 font-black flex items-center justify-center text-[10px] shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-bold text-[#102D24] block">{p.full_name}</span>
                          <span className="text-[10px] text-slate-400">{p.city}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-purple-700 text-sm block">{p.wickets}</span>
                        <span className="text-[10px] text-slate-500">Eco {p.bowling_economy}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Link
                href="/rankings"
                className="w-full bg-[#102D24] hover:bg-[#16A36A] active:scale-[0.98] text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm"
              >
                <span>View Complete Rankings</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
