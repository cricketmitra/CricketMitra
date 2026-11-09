import React from 'react';
import Link from 'next/link';
import LiveMatchCard from '../components/LiveMatchCard';
import TournamentCard from '../components/TournamentCard';
import PointsTable from '../components/PointsTable';
import {
  getTournaments,
  getScoreSnapshot,
  getStandings,
  getPlayers,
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
  const [tournaments, snapshot, standings, players] = await Promise.all([
    getTournaments(),
    getScoreSnapshot('0b333333-3333-3333-3333-333333333333'),
    getStandings('0a111111-1111-1111-1111-111111111111'),
    getPlayers(),
  ]);

  const ongoingTournament = tournaments.find((t) => t.status === 'ongoing') || tournaments[0];
  const topBatsmen = [...players].sort((a, b) => b.runs - a.runs).slice(0, 3);
  const topBowlers = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 3);

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* 1. HERO SECTION */}
      <section className="bg-gradient-to-b from-[#091E16] via-[#102D24] to-[#16382e] text-white pt-6 sm:pt-10 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-8 border-b border-emerald-900/60 shadow-inner">
        <div className="max-w-7xl mx-auto">
          {/* Locality badge */}
          <div className="inline-flex items-center gap-2 bg-[#06140e]/90 border border-emerald-500/40 text-emerald-300 px-3.5 py-1.5 rounded-full text-xs font-semibold mb-5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#16A36A] animate-ping shrink-0"></span>
            <MapPin size={13} className="text-emerald-400 shrink-0" />
            <span className="truncate">Sarotiya, Mahagama, Godda (Jharkhand) – 814165</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Hero Text */}
            <div className="lg:col-span-7 space-y-4">
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
                Your Cricket, <br />
                <span className="text-[#F4B942]">Your Community.</span>
              </h1>
              <p className="text-emerald-100/90 text-sm sm:text-base max-w-xl leading-relaxed">
                Discover grassroots cricket tournaments across Godda, Mahagama, Sarotiya,
                and nearby regions. Follow verified ball-by-ball scorecards, fixtures,
                and empower local talent.
              </p>

              {/* CTAs */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Link
                  href="/tournaments"
                  className="bg-[#16A36A] hover:bg-emerald-600 active:scale-[0.98] text-white font-bold px-5 py-3 rounded-xl text-xs sm:text-sm shadow-lg hover:shadow-xl transition-all flex items-center gap-2 min-h-[44px]"
                >
                  <Trophy size={18} />
                  <span>Explore Tournaments</span>
                </Link>
                <Link
                  href="/live"
                  className="bg-white/10 hover:bg-white/20 active:scale-[0.98] text-white border border-white/20 font-bold px-5 py-3 rounded-xl text-xs sm:text-sm transition-all flex items-center gap-2 min-h-[44px]"
                >
                  <Activity size={18} className="text-red-400" />
                  <span>Watch Live Matches</span>
                </Link>
                <Link
                  href="/dashboard/tournaments/new"
                  className="bg-[#F4B942] hover:bg-amber-400 active:scale-[0.98] text-[#102D24] font-black px-4 py-3 rounded-xl text-xs sm:text-sm shadow transition-all min-h-[44px] flex items-center gap-1.5"
                >
                  <span>+ Host Tournament</span>
                </Link>
              </div>

              {/* Quick Metrics */}
              <div className="grid grid-cols-3 gap-3 pt-5 border-t border-emerald-800/80 max-w-md">
                <div className="bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-800/40">
                  <div className="text-xl sm:text-2xl font-black text-white">16+</div>
                  <div className="text-[11px] text-emerald-300 font-medium">Local Teams</div>
                </div>
                <div className="bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-800/40">
                  <div className="text-xl sm:text-2xl font-black text-[#F4B942]">₹51,000</div>
                  <div className="text-[11px] text-emerald-300 font-medium">SPL Top Prize</div>
                </div>
                <div className="bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-800/40">
                  <div className="text-xl sm:text-2xl font-black text-[#16A36A]">100%</div>
                  <div className="text-[11px] text-emerald-300 font-medium">Ball-by-Ball</div>
                </div>
              </div>
            </div>

            {/* Right: Live Match Spotlight Box */}
            <div className="lg:col-span-5">
              <div className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <Flame size={14} className="text-red-400 animate-pulse" />
                <span>Featured Live Match (Live from Gandhi Maidan)</span>
              </div>
              <LiveMatchCard
                snapshot={snapshot}
                tournamentName="Sarotiya Premier League 2026"
                roundName="Group Derby Match"
                venueName="Gandhi Maidan, Sarotiya"
              />
            </div>
          </div>
        </div>
      </section>

      {/* MOBILE QUICK-ACTION CHIPS STRIP (High Ergonomics) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 sm:-mt-6">
        <div className="bg-white rounded-2xl p-2.5 border border-slate-200 shadow-md flex items-center gap-2 overflow-x-auto no-scrollbar">
          <Link
            href="/live"
            className="shrink-0 flex items-center gap-1.5 bg-red-50 text-red-700 font-extrabold text-xs px-3.5 py-2 rounded-xl border border-red-200 active:scale-95 transition-transform"
          >
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
            <span>Live Score (1)</span>
          </Link>

          <Link
            href="/tournaments"
            className="shrink-0 flex items-center gap-1.5 bg-emerald-50 text-emerald-800 font-bold text-xs px-3.5 py-2 rounded-xl border border-emerald-200 active:scale-95 transition-transform"
          >
            <Trophy size={14} className="text-[#16A36A]" />
            <span>Tournaments (3)</span>
          </Link>

          <Link
            href="/teams"
            className="shrink-0 flex items-center gap-1.5 bg-slate-50 text-slate-700 font-bold text-xs px-3.5 py-2 rounded-xl border border-slate-200 active:scale-95 transition-transform"
          >
            <Users size={14} className="text-slate-600" />
            <span>Teams (6)</span>
          </Link>

          <Link
            href="/rankings"
            className="shrink-0 flex items-center gap-1.5 bg-amber-50 text-amber-900 font-bold text-xs px-3.5 py-2 rounded-xl border border-amber-200 active:scale-95 transition-transform"
          >
            <Award size={14} className="text-amber-600" />
            <span>Leaderboard</span>
          </Link>

          <Link
            href="/dashboard/tournaments/new"
            className="shrink-0 flex items-center gap-1.5 bg-[#102D24] text-amber-300 font-black text-xs px-3.5 py-2 rounded-xl active:scale-95 transition-transform ml-auto"
          >
            <Zap size={13} className="text-amber-400" />
            <span>+ Host</span>
          </Link>
        </div>
      </div>

      {/* 2. MAIN CONTENT CONTAINER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* SECTION: FEATURED TOURNAMENTS */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider flex items-center gap-1.5">
                <MapPin size={13} />
                <span>Godda • Mahagama • Sarotiya</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#102D24] mt-0.5">
                Local Tournaments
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tournaments.map((tournament) => (
              <TournamentCard key={tournament.id} tournament={tournament} />
            ))}
          </div>
        </section>

        {/* SECTION: SPL 2026 POINTS TABLE & TOP PERFORMERS */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Points Table (8 Cols) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-black text-[#102D24] flex items-center gap-2">
                <BarChart2 size={22} className="text-[#16A36A]" />
                <span>Sarotiya Premier League 2026 Standings</span>
              </h2>
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Includes Net Run Rate (NRR)</span>
            </div>
            <PointsTable standings={standings} tournamentName="SPL Season 4" />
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

        {/* SECTION: COVERAGE DISTRICTS & LOCALITIES */}
        <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#16A36A] uppercase tracking-wider">
            <MapPin size={16} />
            <span>Coverage Region</span>
          </div>
          <h2 className="text-2xl font-black text-[#102D24]">
            Jharkhand & Bihar Local Districts
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
            CricketMitra is tailored for grassroots cricket tournaments starting in Sarotiya (PIN: 814165),
            Mahagama, and Godda (Jharkhand), with active coverage extending to Banka and Bhagalpur.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-3">
            {[
              { name: 'Sarotiya', pin: '814165', district: 'Godda' },
              { name: 'Mahagama', pin: '814154', district: 'Godda' },
              { name: 'Urjanagar', pin: '814154', district: 'Godda' },
              { name: 'Godda Town', pin: '814133', district: 'Godda' },
              { name: 'Kahalgaon', pin: '813203', district: 'Bhagalpur' },
              { name: 'Banka', pin: '813102', district: 'Banka' },
            ].map((loc) => (
              <div
                key={loc.name}
                className="bg-[#F4F7F5] border border-slate-200 p-3.5 rounded-xl text-center space-y-1 hover:border-[#16A36A] transition-colors"
              >
                <div className="font-bold text-xs text-[#102D24]">{loc.name}</div>
                <div className="text-[10px] text-slate-500 font-mono">PIN: {loc.pin}</div>
                <span className="inline-block text-[9px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-md">
                  Active Area
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
