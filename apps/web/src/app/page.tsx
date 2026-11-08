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
} from 'lucide-react';

export const revalidate = 60; // ISR cache revalidation (Cost-optimized for Vercel/Supabase)

export default async function HomePage() {
  const [tournaments, snapshot, standings, players] = await Promise.all([
    getTournaments(),
    getScoreSnapshot('m3333333-3333-3333-3333-333333333333'),
    getStandings('tr111111-1111-1111-1111-111111111111'),
    getPlayers(),
  ]);

  const ongoingTournament = tournaments.find((t) => t.status === 'ongoing');
  const topBatsmen = [...players].sort((a, b) => b.runs - a.runs).slice(0, 3);
  const topBowlers = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 3);

  return (
    <div className="space-y-10 pb-16">
      {/* 1. HERO SECTION */}
      <section className="bg-gradient-to-b from-[#102D24] via-[#102D24] to-[#16382e] text-white pt-8 pb-14 px-4 sm:px-6 lg:px-8 border-b border-emerald-900 shadow-inner">
        <div className="max-w-7xl mx-auto">
          {/* Locality badge */}
          <div className="inline-flex items-center gap-2 bg-[#0b1f19]/80 border border-emerald-500/40 text-emerald-300 px-3.5 py-1.5 rounded-full text-xs font-semibold mb-6 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#16A36A] animate-ping"></span>
            <span>📍 Sarotiya, Mahagama, Godda (Jharkhand) – 814165</span>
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
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/tournaments"
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-5 py-3 rounded-xl text-sm shadow-lg hover:shadow-xl transition-all flex items-center gap-2"
                >
                  <Trophy size={18} />
                  <span>Explore Tournaments</span>
                </Link>
                <Link
                  href="/live"
                  className="bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold px-5 py-3 rounded-xl text-sm transition-all flex items-center gap-2"
                >
                  <Activity size={18} className="text-red-400" />
                  <span>Watch Live Matches</span>
                </Link>
                <Link
                  href="/dashboard/tournaments/new"
                  className="bg-[#F4B942] hover:bg-amber-400 text-[#102D24] font-black px-4 py-3 rounded-xl text-sm shadow transition-all"
                >
                  + Host Tournament
                </Link>
              </div>

              {/* Quick Metrics */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-emerald-800/80 max-w-md">
                <div>
                  <div className="text-2xl font-black text-white">16+</div>
                  <div className="text-xs text-emerald-300">Local Teams</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-[#F4B942]">₹51,000</div>
                  <div className="text-xs text-emerald-300">SPL First Prize</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-[#16A36A]">100%</div>
                  <div className="text-xs text-emerald-300">Live Scoring</div>
                </div>
              </div>
            </div>

            {/* Right: Live Match Spotlight Box */}
            <div className="lg:col-span-5">
              <div className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Flame size={14} className="text-red-400" />
                <span>Featured Live Match (Happening Now)</span>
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

      {/* 2. MAIN CONTENT CONTAINER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* SECTION: FEATURED TOURNAMENTS */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
                Region: Godda, Mahagama, Sarotiya
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#102D24]">
                Featured Tournaments
              </h2>
            </div>
            <Link
              href="/tournaments"
              className="text-xs sm:text-sm font-bold text-[#16A36A] hover:underline flex items-center gap-1"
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
                <span>📊</span>
                <span>Sarotiya Premier League 2026 Standings</span>
              </h2>
              <span className="text-xs font-semibold text-slate-500">Includes Net Run Rate (NRR)</span>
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
                <div className="text-xs font-black text-amber-600 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Most Runs (Orange Cap)</span>
                  <span>Runs (Avg)</span>
                </div>
                <div className="space-y-2">
                  {topBatsmen.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs pb-2 border-b border-slate-100 last:border-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-900 font-bold flex items-center justify-center text-[10px]">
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
                <div className="text-xs font-black text-purple-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Most Wickets (Purple Cap)</span>
                  <span>Wkts (Econ)</span>
                </div>
                <div className="space-y-2">
                  {topBowlers.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs pb-2 border-b border-slate-100 last:border-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-900 font-bold flex items-center justify-center text-[10px]">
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
                className="block text-center text-xs font-bold text-[#16A36A] hover:underline pt-2"
              >
                View Complete Rankings →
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
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
            CricketMitra started in Sarotiya (PIN: 814165), Mahagama, Godda (Jharkhand).
            Coverage expands dynamically across neighboring blocks and districts via the Admin Portal.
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
                className="bg-[#F4F7F5] border border-slate-200 p-3 rounded-xl text-center space-y-1 hover:border-[#16A36A] transition-colors"
              >
                <div className="font-bold text-xs text-[#102D24]">{loc.name}</div>
                <div className="text-[10px] text-slate-500 font-mono">PIN: {loc.pin}</div>
                <span className="inline-block text-[9px] bg-emerald-100 text-emerald-800 font-semibold px-1.5 py-0.2 rounded">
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
