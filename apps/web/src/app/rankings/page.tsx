'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { getPlayers } from '../../lib/supabaseClient';
import { formatDateDMY } from '../../lib/dateUtils';
import { Player } from '@cricketmitra/shared';
import PlayerHeadToHead from '../../components/PlayerHeadToHead';
import SeasonHonorsCardButton from '../../components/SeasonHonorsCardButton';
import { EmptyStateCard, SkeletonCardList } from '../../components/UiStates';
import {
  Trophy,
  Award,
  Flame,
  Zap,
  Target,
  ShieldCheck,
  Calendar,
  Medal,
  ChevronRight,
  TrendingUp,
  User,
} from 'lucide-react';

export default function RankingsPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLocality, setSelectedLocality] = useState<string>('ALL');
  const [activeCategory, setActiveCategory] = useState<
    'runs' | 'wickets' | 'strike_rate' | 'sixes' | 'economy' | 'matches' | 'milestones' | 'fielding'
  >('runs');

  useEffect(() => {
    getPlayers()
      .then((data) => {
        setPlayers(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setPlayers([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const localities = Array.from(new Set(players.map((p) => p.city).filter(Boolean))).sort();
  const filteredPlayers =
    selectedLocality === 'ALL'
      ? players
      : players.filter((p) => p.city === selectedLocality);

  // Top 10 Leaderboards
  const top10Runs = [...filteredPlayers].sort((a, b) => b.runs - a.runs).slice(0, 10);
  const top10Wickets = [...filteredPlayers].sort((a, b) => b.wickets - a.wickets).slice(0, 10);
  const top10StrikeRate = [...filteredPlayers]
    .filter((p) => p.runs >= 80)
    .sort((a, b) => b.batting_strike_rate - a.batting_strike_rate)
    .slice(0, 10);
  const top10Sixes = [...filteredPlayers].sort((a, b) => b.sixes - a.sixes).slice(0, 10);
  const top10Economy = [...filteredPlayers]
    .filter((p) => p.overs_bowled >= 8)
    .sort((a, b) => a.bowling_economy - b.bowling_economy)
    .slice(0, 10);
  const top10Matches = [...filteredPlayers].sort((a, b) => b.matches - a.matches).slice(0, 10);
  const top10Milestones = [...filteredPlayers]
    .sort((a, b) => b.hundreds * 2 + b.fifties - (a.hundreds * 2 + a.fifties))
    .slice(0, 10);
  const top10Fielding = [...filteredPlayers]
    .sort((a, b) => b.catches + b.run_outs + b.stumpings - (a.catches + a.run_outs + a.stumpings))
    .slice(0, 10);

  const categories = [
    { id: 'runs', label: 'Top 10 Runs (Orange Cap)', icon: Flame, color: 'text-amber-500' },
    { id: 'wickets', label: 'Top 10 Wickets (Purple Cap)', icon: Trophy, color: 'text-purple-500' },
    { id: 'strike_rate', label: 'Top 10 Strike Rate', icon: Zap, color: 'text-amber-400' },
    { id: 'sixes', label: 'Top 10 Most Sixes (6s)', icon: Target, color: 'text-red-500' },
    { id: 'economy', label: 'Top 10 Best Economy', icon: Award, color: 'text-emerald-500' },
    { id: 'matches', label: 'Top 10 Most Matches', icon: Calendar, color: 'text-blue-500' },
    { id: 'milestones', label: 'Top 10 50s & 100s', icon: Medal, color: 'text-amber-600' },
    { id: 'fielding', label: 'Top 10 Fielders', icon: ShieldCheck, color: 'text-teal-500' },
  ];

  const getActiveList = () => {
    switch (activeCategory) {
      case 'runs':
        return {
          title: 'Most Runs Leaderboard (Orange Cap Top 10)',
          primaryMetric: 'Runs',
          metricKey: (p: Player) => `${p.runs} runs`,
          secondaryKey: (p: Player) => `Avg: ${p.batting_average} | HS: ${p.highest_score} | SR: ${p.batting_strike_rate}`,
          data: top10Runs,
        };
      case 'wickets':
        return {
          title: 'Most Wickets Leaderboard (Purple Cap Top 10)',
          primaryMetric: 'Wickets',
          metricKey: (p: Player) => `${p.wickets} wkts`,
          secondaryKey: (p: Player) => `BBI: ${p.best_bowling_figures} | Eco: ${p.bowling_economy} | Avg: ${p.bowling_average}`,
          data: top10Wickets,
        };
      case 'strike_rate':
        return {
          title: 'Highest Batting Strike Rate (Top 10)',
          primaryMetric: 'Strike Rate',
          metricKey: (p: Player) => `${p.batting_strike_rate}`,
          secondaryKey: (p: Player) => `${p.runs} runs (${p.sixes} sixes, ${p.fours} fours)`,
          data: top10StrikeRate,
        };
      case 'sixes':
        return {
          title: 'Maximum Sixes Hit (Top 10 Big Hitters)',
          primaryMetric: 'Sixes',
          metricKey: (p: Player) => `${p.sixes} 6s`,
          secondaryKey: (p: Player) => `${p.runs} total runs | SR: ${p.batting_strike_rate}`,
          data: top10Sixes,
        };
      case 'economy':
        return {
          title: 'Best Bowling Economy Rates (Top 10)',
          primaryMetric: 'Economy',
          metricKey: (p: Player) => `${p.bowling_economy} rpo`,
          secondaryKey: (p: Player) => `${p.overs_bowled} overs | ${p.wickets} wkts | BBI: ${p.best_bowling_figures}`,
          data: top10Economy,
        };
      case 'matches':
        return {
          title: 'Most Matches Played (Top 10 Grassroots Veterans)',
          primaryMetric: 'Matches',
          metricKey: (p: Player) => `${p.matches} matches`,
          secondaryKey: (p: Player) => `${p.runs} runs | ${p.wickets} wkts | Last: ${p.last_match_date ? formatDateDMY(p.last_match_date) : 'Recent'}`,
          data: top10Matches,
        };
      case 'milestones':
        return {
          title: 'Most 50s & 100s (Top 10 Milestone Makers)',
          primaryMetric: 'Milestones',
          metricKey: (p: Player) => `${p.hundreds}x100, ${p.fifties}x50`,
          secondaryKey: (p: Player) => `HS: ${p.highest_score} | ${p.runs} total runs`,
          data: top10Milestones,
        };
      case 'fielding':
        return {
          title: 'Best Fielders (Top 10 Catches & Dismissals)',
          primaryMetric: 'Dismissals',
          metricKey: (p: Player) => `${p.catches + p.run_outs + p.stumpings} outs`,
          secondaryKey: (p: Player) => `${p.catches} catches, ${p.run_outs} run-outs, ${p.stumpings} stumpings`,
          data: top10Fielding,
        };
    }
  };

  const activeData = getActiveList();

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center font-black text-xs shadow-md border border-amber-200">
          🥇 1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-slate-300 to-slate-100 text-slate-800 flex items-center justify-center font-black text-xs shadow border border-slate-300">
          🥈 2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-700 to-amber-500 text-white flex items-center justify-center font-black text-xs shadow border border-amber-600">
          🥉 3
        </span>
      );
    }
    return (
      <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-black text-xs">
        #{rank}
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#102D24]">
            Player Leaderboards &amp; Rankings
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Filter top performers by village, block, or city across batting, bowling, and fielding.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SeasonHonorsCardButton
            orangeCapName={top10Runs[0]?.full_name || 'TBD'}
            orangeCapRuns={top10Runs[0]?.runs || 0}
            purpleCapName={top10Wickets[0]?.full_name || 'TBD'}
            purpleCapWickets={top10Wickets[0]?.wickets || 0}
            sixesLeaderName={[...filteredPlayers].sort((a, b) => b.sixes - a.sixes)[0]?.full_name || 'TBD'}
            sixesCount={[...filteredPlayers].sort((a, b) => b.sixes - a.sixes)[0]?.sixes || 0}
            localityLabel={selectedLocality === 'ALL' ? 'All Grassroots Regions' : selectedLocality}
          />
          <select
            value={selectedLocality}
            onChange={(e) => setSelectedLocality(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#102D24] shadow-xs"
          >
          <option value="ALL">All Localities ({players.length} Players)</option>
          {localities.map((loc) => (
            <option key={loc} value={loc}>
              📍 {loc}
            </option>
          ))}
        </select>
        </div>
      </div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider flex items-center gap-1.5">
            <Trophy size={14} />
            <span>Verified Grassroots Statistics</span>
          </div>
          <h1 className="text-3xl font-black text-[#102D24] tracking-tight mt-1">
            Top 10 Player Rankings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Official Top 10 leaderboards across runs, wickets, strike rate, sixes, economy, and matches played.
          </p>
        </div>

        <Link
          href="/players"
          className="bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-sm self-start sm:self-auto transition-all"
        >
          <User size={15} className="text-[#16A36A]" />
          <span>Browse All Players Directory</span>
        </Link>
      </div>

      {/* Category Pills Strip */}
      <div className="flex flex-wrap items-center gap-2 pb-2">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id as any)}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#102D24] text-white shadow-md scale-[1.02]'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-[#F4B942]' : cat.color} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Top 10 Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden">
        <div className="bg-gradient-to-r from-[#102D24] via-[#16382e] to-[#102D24] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center">
              <Trophy size={20} className="text-[#F4B942]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">{activeData.title}</h2>
              <p className="text-xs text-emerald-200">Total {players.length} verified grassroots records</p>
            </div>
          </div>

          <span className="bg-[#16A36A] text-white text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
            Top 10 Ranks
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {loading ? (
            <div className="p-4">
              <SkeletonCardList count={5} />
            </div>
          ) : activeData.data.length === 0 ? (
            <div className="p-4">
              <EmptyStateCard
                title="No Verified Player Stats Yet"
                subtitle="Once matches are scored on CricketMitra, Top 10 leaderboards will appear here automatically."
                actionLabel="Browse Tournaments"
                actionHref="/tournaments"
              />
            </div>
          ) : (
            activeData.data.map((p, idx) => (
            <div
              key={p.id}
              className={`p-4 sm:p-5 flex items-center justify-between transition-colors ${
                idx === 0
                  ? 'bg-amber-50/40 hover:bg-amber-50/70'
                  : idx === 1
                  ? 'bg-slate-50/50 hover:bg-slate-100/60'
                  : idx === 2
                  ? 'bg-amber-50/20 hover:bg-amber-50/50'
                  : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {getRankBadge(idx + 1)}

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/player/${p.slug}`}
                      className="font-black text-sm sm:text-base text-[#102D24] hover:text-[#16A36A] truncate flex items-center gap-1.5"
                    >
                      <span>{p.full_name}</span>
                      <ChevronRight size={14} className="text-slate-400 shrink-0" />
                    </Link>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                      {p.playing_role}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5 flex items-center gap-2">
                    <span className="font-semibold text-emerald-700">{p.city}</span>
                    <span>•</span>
                    <span>{p.matches} Matches Played</span>
                    {p.last_match_date && (
                      <>
                        <span>•</span>
                        <span className="text-slate-400">Last: {formatDateDMY(p.last_match_date)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0 pl-3">
                <span className="text-base sm:text-lg font-black text-[#102D24] block">
                  {activeData.metricKey(p)}
                </span>
                <span className="text-[11px] text-slate-500 block font-medium">
                  {activeData.secondaryKey(p)}
                </span>
              </div>
            </div>
          ))
          )}
        </div>
      </div>

      {players.length >= 2 && <PlayerHeadToHead players={players} />}
    </div>
  );
}
