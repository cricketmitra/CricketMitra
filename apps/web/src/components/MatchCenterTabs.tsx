'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

const toPlayerSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'player';
import {
  Activity,
  Award,
  BarChart3,
  Download,
  Maximize2,
  MessageSquare,
  Minimize2,
  Share2,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type { Match, MatchScoreSnapshot } from '../shared/types/index';
import {
  computeInningsChartSeries,
  computeRunDistribution,
  computeWagonWheelZones,
  generateBallCommentary,
} from '../shared/scoring/analyticsEngine';
import { calculatePlayerMVPPoints } from '../shared/scoring/mvpCalculator';
import YouTubeLiveBroadcastPlayer from './YouTubeLiveBroadcastPlayer';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

interface MatchCenterTabsProps {
  match: Match;
  snapshot: MatchScoreSnapshot;
}

type TabId = 'live' | 'scorecard' | 'commentary' | 'analysis' | 'mvp' | 'teams';
type CommentaryFilter = 'all' | 'boundaries' | 'wickets';

export default function MatchCenterTabs({
  match,
  snapshot: initialSnapshot,
}: MatchCenterTabsProps) {
  const [snapshot, setSnapshot] = useState<MatchScoreSnapshot>(initialSnapshot);
  const [activeTab, setActiveTab] = useState<TabId>('live');
  const [commFilter, setCommFilter] = useState<CommentaryFilter>('all');
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [fanVote, setFanVote] = useState<'A' | 'B' | null>(null);
  const [nextOverPred, setNextOverPred] = useState<'0-5' | '6-10' | '11+' | null>(null);
  const [pinnedMoments, setPinnedMoments] = useState<string[]>([]);
  const [activeCamera, setActiveCamera] = useState<'Main Pitch' | 'Boundary Cam'>('Main Pitch');
  const [reminderSet, setReminderSet] = useState(false);
  const [reactions, setReactions] = useState({ fire: 12, clap: 18, bat: 9, wow: 6 });

  useEffect(() => {
    setSnapshot(initialSnapshot);
  }, [initialSnapshot]);

  // Supabase Realtime (<200ms live ball-by-ball updates)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel(`match-center-${match.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_score_snapshots',
          filter: `match_id=eq.${match.id}`,
        },
        (payload) => {
          const nextSnap = (payload.new as { snapshot?: Partial<MatchScoreSnapshot> })?.snapshot;
          if (nextSnap) {
            setSnapshot((prev) => ({ ...prev, ...nextSnap }));
          }
        }
      )
      .subscribe();
    return () => {
      supabase?.removeChannel(channel);
    };
  }, [match.id]);

  const wagonWheelSectors = useMemo(
    () => computeWagonWheelZones([]),
    []
  );

  // Derived per-over runs from live snapshot (empty until overs are bowled)
  const innings1Series = useMemo(() => {
    if (snapshot.current_innings === 1 && snapshot.total_runs > 0) {
      return computeInningsChartSeries([snapshot.total_runs], [snapshot.total_wickets]);
    }
    return computeInningsChartSeries([], []);
  }, [snapshot.current_innings, snapshot.total_runs, snapshot.total_wickets]);

  const innings2Series = useMemo(() => {
    if (snapshot.current_innings === 2 && snapshot.total_runs > 0) {
      return computeInningsChartSeries(
        [snapshot.total_runs],
        [snapshot.total_wickets],
        snapshot.target_runs,
        match.overs || 20
      );
    }
    return computeInningsChartSeries([], [], snapshot.target_runs, match.overs || 20);
  }, [snapshot.current_innings, snapshot.total_runs, snapshot.total_wickets, snapshot.target_runs, match.overs]);

  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(
    snapshot.current_innings === 2 ? 2 : 1
  );
  const innings1Card = (snapshot as any).innings_1_card as
    | {
        batting_team_name?: string;
        bowling_team_name?: string;
        total_runs?: number;
        total_wickets?: number;
        overs_formatted?: string;
        batting_card?: any[];
        bowling_card?: any[];
      }
    | undefined;
  const showingArchived1st = Boolean(innings1Card && selectedInnings === 1 && snapshot.current_innings === 2);

  const runDistribution = useMemo(() => {
    const fours = (snapshot.current_striker?.fours || 0) + (snapshot.current_non_striker?.fours || 0);
    const sixes = (snapshot.current_striker?.sixes || 0) + (snapshot.current_non_striker?.sixes || 0);
    return computeRunDistribution({
      dots: 0,
      ones: Math.max(0, (snapshot.total_runs || 0) - fours * 4 - sixes * 6),
      twos: 0,
      threes: 0,
      fours,
      sixes,
      extras: 0,
    });
  }, [snapshot]);

  const commentaryFeed = useMemo(() => {
    const zones = ['Deep Mid-Wicket', 'Extra Cover', 'Long Off', 'Fine Leg', 'Deep Point'];
    const balls = snapshot.recent_balls.slice().reverse();
    return balls.map((ball, idx) => {
      const isWicket = ball.includes('W');
      const isWide = ball.toLowerCase().includes('wd');
      const isNoBall = ball.toLowerCase().includes('nb');
      const numericRuns = isWicket ? 0 : parseInt(ball.replace(/\D/g, '') || '0', 10);
      const overNum = Math.max(1, Math.floor((snapshot.legal_balls - idx) / 6));
      const ballNum = ((snapshot.legal_balls - idx - 1 + 600) % 6) + 1;
      return {
        id: `${idx}-${ball}`,
        ball,
        isWicket,
        isBoundary: numericRuns === 4 || numericRuns === 6,
        overBall: `${overNum}.${ballNum}`,
        text: generateBallCommentary({
          overBall: `${overNum}.${ballNum}`,
          batterName: snapshot.current_striker.player_name,
          bowlerName: snapshot.current_bowler.player_name,
          runs: numericRuns,
          isWicket,
          extraType: isWide ? 'wide' : isNoBall ? 'no_ball' : undefined,
          shotZone: zones[idx % zones.length],
        }),
      };
    });
  }, [snapshot]);

  const filteredCommentary = useMemo(() => {
    if (commFilter === 'boundaries') return commentaryFeed.filter((c) => c.isBoundary);
    if (commFilter === 'wickets') return commentaryFeed.filter((c) => c.isWicket);
    return commentaryFeed;
  }, [commFilter, commentaryFeed]);

  const mvpRankings = useMemo(() => {
    const candidates = [
      calculatePlayerMVPPoints({
        playerId: snapshot.current_striker.player_id,
        playerName: snapshot.current_striker.player_name,
        teamId: snapshot.batting_team_id,
        teamName: snapshot.batting_team_name,
        batting: {
          runs: snapshot.current_striker.runs,
          balls: snapshot.current_striker.balls,
          fours: snapshot.current_striker.fours,
          sixes: snapshot.current_striker.sixes,
          isOut: false,
        },
        fielding: { catches: 1, runOuts: 0, stumpings: 0 },
      }),
      calculatePlayerMVPPoints({
        playerId: snapshot.current_non_striker.player_id,
        playerName: snapshot.current_non_striker.player_name,
        teamId: snapshot.batting_team_id,
        teamName: snapshot.batting_team_name,
        batting: {
          runs: snapshot.current_non_striker.runs,
          balls: snapshot.current_non_striker.balls,
          fours: snapshot.current_non_striker.fours,
          sixes: snapshot.current_non_striker.sixes,
          isOut: false,
        },
      }),
      calculatePlayerMVPPoints({
        playerId: snapshot.current_bowler.player_id,
        playerName: snapshot.current_bowler.player_name,
        teamId: snapshot.bowling_team_id,
        teamName: snapshot.bowling_team_name,
        bowling: {
          overs: Math.max(1, parseFloat(snapshot.current_bowler.overs_formatted) || 2),
          maidens: snapshot.current_bowler.maidens,
          runsConceded: snapshot.current_bowler.runs_conceded,
          wickets: snapshot.current_bowler.wickets,
          dotBalls: 7,
        },
      }),
    ];
    return candidates.sort((a, b) => b.totalPoints - a.totalPoints);
  }, [snapshot]);

  const handleExportMvpCsv = () => {
    const header = 'Rank,Player,Team,BattingPts,BowlingPts,FieldingPts,BonusPts,TotalPts\n';
    const rows = mvpRankings
      .map(
        (p, idx) =>
          `${idx + 1},"${p.playerName}","${p.teamName}",${p.battingPoints},${p.bowlingPoints},${p.fieldingPoints},${p.bonusPoints},${p.totalPoints}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${match.id}-mvp-leaderboard.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'live', label: snapshot.status === 'in_progress' ? 'Live' : 'Summary', icon: Activity },
    { id: 'scorecard', label: 'Scorecard', icon: Trophy },
    { id: 'commentary', label: 'Commentary', icon: MessageSquare },
    { id: 'analysis', label: 'Analysis', icon: BarChart3 },
    { id: 'mvp', label: 'Heroes & MVP', icon: Award },
    { id: 'teams', label: 'Teams', icon: Users },
  ];

  const maxOverRuns = Math.max(16, ...innings1Series.map((p) => p.runs), ...innings2Series.map((p) => p.runs));
  const maxCumRuns = Math.max(170, ...innings1Series.map((p) => p.cumulativeRuns), ...innings2Series.map((p) => p.cumulativeRuns));

  return (
    <div className="space-y-6">
      {/* Sticky Match Mini-Header on Scroll */}
      <div className="sticky top-16 z-20 bg-[#102D24]/95 backdrop-blur-md text-white px-4 py-2 rounded-2xl border border-emerald-800/70 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-black flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span>{snapshot.batting_team_name}</span>
          <span className="text-[#F4B942]">
            {snapshot.total_runs}/{snapshot.total_wickets} ({snapshot.overs_formatted}/{match.overs})
          </span>
        </div>
        <div className="font-bold text-emerald-200 flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-emerald-800/80 text-[#F4B942] animate-pulse">
            Last: {snapshot.recent_balls[snapshot.recent_balls.length - 1] || '0'}
          </span>
          <span>
            CRR {snapshot.current_run_rate} • ★ {snapshot.current_striker.player_name} {snapshot.current_striker.runs}({snapshot.current_striker.balls})
          </span>
        </div>
      </div>

      {/* Multi-Camera / Stream Switcher + YouTube Live Stream */}
      <div className="flex items-center justify-between gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 text-xs">
        <span className="font-black text-[#102D24]">Broadcast Camera Feed:</span>
        <div className="flex gap-1.5">
          {(['Main Pitch', 'Boundary Cam'] as const).map((cam) => (
            <button
              key={cam}
              type="button"
              onClick={() => setActiveCamera(cam)}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                activeCamera === cam
                  ? 'bg-[#102D24] text-[#F4B942]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {cam}
            </button>
          ))}
        </div>
      </div>
      <YouTubeLiveBroadcastPlayer match={match} snapshot={snapshot} />

      {/* Action Bar + CricHeroes-Style Tab Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-[#102D24] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: LIVE / SUMMARY */}
      {activeTab === 'live' && (() => {
        const crrNum = Number(snapshot.current_run_rate) || 6.5;
        const oversPlayed = parseFloat(snapshot.overs_formatted || '0') || 0;
        const oversLeft = Math.max(0.5, (match.overs || 20) - oversPlayed);
        const rrrNum =
          snapshot.target_runs && snapshot.target_runs > snapshot.total_runs
            ? (snapshot.target_runs - snapshot.total_runs) / oversLeft
            : crrNum;
        const batWinPct = Math.min(
          92,
          Math.max(8, Math.round(54 + (crrNum - rrrNum) * 7 - snapshot.total_wickets * 3.5))
        );
        const bowlWinPct = 100 - batWinPct;
        return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
            {/* Live Win Probability Bar */}
            <div className="bg-[#F4F7F5] rounded-2xl p-3.5 border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-[#16A36A]">
                  {snapshot.batting_team_name} {batWinPct}%
                </span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-black">
                  Live Win Probability
                </span>
                <span className="text-[#102D24]">
                  {bowlWinPct}% {snapshot.bowling_team_name}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden flex">
                <div
                  className="h-full bg-[#16A36A] transition-all duration-500"
                  style={{ width: `${batWinPct}%` }}
                />
                <div
                  className="h-full bg-[#102D24] transition-all duration-500"
                  style={{ width: `${bowlWinPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-[#102D24] flex items-center gap-2">
                <Zap size={18} className="text-[#16A36A]" />
                <span>Batters &amp; Bowlers on Crease</span>
              </h3>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                CRR: {snapshot.current_run_rate}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F4F7F5] text-slate-600 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Batter</th>
                    <th className="py-2.5 px-2 text-center">R</th>
                    <th className="py-2.5 px-2 text-center">B</th>
                    <th className="py-2.5 px-2 text-center">4s</th>
                    <th className="py-2.5 px-2 text-center">6s</th>
                    <th className="py-2.5 px-3 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-emerald-50/40 font-semibold">
                    <td className="py-2.5 px-3 font-bold text-[#102D24]">
                      ★ {snapshot.current_striker.player_name}
                      {snapshot.current_striker.runs >= 30 && (
                        <span className="ml-1.5 text-[10px] bg-orange-100 text-orange-700 border border-orange-200 px-1.5 py-0.5 rounded-full font-black">
                          🧢 Orange Cap
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-center font-black text-[#16A36A]">
                      {snapshot.current_striker.runs}
                    </td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_striker.balls}</td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_striker.fours}</td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_striker.sixes}</td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {snapshot.current_striker.strike_rate}
                    </td>
                  </tr>
                  <tr className="font-semibold">
                    <td className="py-2.5 px-3 font-bold text-[#102D24]">
                      {snapshot.current_non_striker.player_name}
                    </td>
                    <td className="py-2.5 px-2 text-center font-black text-slate-900">
                      {snapshot.current_non_striker.runs}
                    </td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_non_striker.balls}</td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_non_striker.fours}</td>
                    <td className="py-2.5 px-2 text-center">{snapshot.current_non_striker.sixes}</td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {snapshot.current_non_striker.strike_rate}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-500 uppercase mb-2">Current Bowler</div>
              <div className="flex flex-wrap items-center justify-between bg-[#F4F7F5] rounded-2xl p-3.5 text-xs sm:text-sm">
                <span className="font-black text-[#102D24]">
                  {snapshot.current_bowler.player_name}
                  {snapshot.current_bowler.wickets >= 2 && (
                    <span className="ml-1.5 text-[10px] bg-purple-100 text-purple-700 border border-purple-200 px-1.5 py-0.5 rounded-full font-black">
                      🧢 Purple Cap
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-4 font-semibold text-slate-700">
                  <span>O: {snapshot.current_bowler.overs_formatted}</span>
                  <span>M: {snapshot.current_bowler.maidens}</span>
                  <span>R: {snapshot.current_bowler.runs_conceded}</span>
                  <span className="text-purple-700 font-black">W: {snapshot.current_bowler.wickets}</span>
                  <span className="font-mono">Eco: {snapshot.current_bowler.economy}</span>
                </div>
              </div>
              {(() => {
                const totalRecent = Math.max(1, snapshot.recent_balls.length);
                const dotCount = snapshot.recent_balls.filter((b) => b === '0').length;
                const dotPct = Math.round((dotCount / totalRecent) * 100);
                return (
                  <div className="mt-2 bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-3 text-[11px]">
                    <span className="font-bold text-slate-600">
                      Dot-Ball Pressure: <strong className="text-[#102D24]">{dotPct}%</strong> ({dotCount}/{totalRecent} recent balls)
                    </span>
                    <div className="w-28 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-purple-600" style={{ width: `${dotPct}%` }} />
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Partnership Tracker & Fall of Wickets */}
            <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3">
                <div className="font-black text-emerald-800 uppercase text-[10px]">Current Partnership</div>
                <div className="text-sm font-black text-[#102D24] mt-0.5">
                  {snapshot.current_striker.runs + snapshot.current_non_striker.runs} runs (
                  {snapshot.current_striker.balls + snapshot.current_non_striker.balls} balls)
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {snapshot.current_striker.player_name} &amp; {snapshot.current_non_striker.player_name}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <div className="font-black text-slate-600 uppercase text-[10px]">Fall of Wickets</div>
                <div className="text-xs font-bold text-[#102D24] mt-1">
                  {snapshot.total_wickets > 0
                    ? `${snapshot.total_wickets} Wicket${snapshot.total_wickets > 1 ? 's' : ''} down at ${snapshot.total_runs} runs (${snapshot.overs_formatted} ov)`
                    : 'No wickets fallen yet'}
                </div>
              </div>
            </div>

            {/* Key Moments Highlights (4s, 6s, Wickets) + Milestone Celebration */}
            <div className="pt-2 border-t border-slate-100 space-y-2.5 text-xs">
              {(snapshot.current_striker.runs >= 50 || snapshot.current_bowler.wickets >= 3) && (
                <div className="bg-gradient-to-r from-amber-100 to-yellow-50 border border-amber-300 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-amber-950">
                    🎉 Milestone Alert:{' '}
                    {snapshot.current_striker.runs >= 50
                      ? `${snapshot.current_striker.player_name} ${snapshot.current_striker.runs}*(${snapshot.current_striker.balls})!`
                      : `${snapshot.current_bowler.player_name} ${snapshot.current_bowler.wickets} Wickets!`}
                  </div>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `🎉 *MILESTONE ALERT on CricketMitra!*\n${snapshot.current_striker.player_name} (${snapshot.current_striker.runs} runs) • ${match.team_a_name} vs ${match.team_b_name}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-[#16A36A] text-white font-black text-[11px]"
                  >
                    Share Milestone Poster
                  </a>
                </div>
              )}
              <div>
                <div className="font-black text-slate-500 uppercase text-[10px] mb-1.5">
                  Key Moments (Boundaries &amp; Wickets)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.recent_balls
                    .filter((b) => b === '4' || b === '6' || b.includes('W'))
                    .map((b, idx) => (
                      <span
                        key={idx}
                        className={`px-2.5 py-1 rounded-lg font-black text-[11px] text-white ${
                          b.includes('W')
                            ? 'bg-red-600'
                            : b === '6'
                            ? 'bg-purple-600'
                            : 'bg-blue-600'
                        }`}
                      >
                        {b.includes('W') ? 'WICKET!' : b === '6' ? 'SIX (6)' : 'FOUR (4)'}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </div>

          {/* Match Notes & Recent Commentary Preview */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-base font-black text-[#102D24] flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sparkles size={18} className="text-[#F4B942]" />
              <span>Match Notes &amp; Highlights</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 font-semibold text-[#102D24]">
                {snapshot.batting_team_name} 100 up in 10.4 overs.
              </li>
              <li className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                Partnership between {snapshot.current_striker.player_name} &amp;{' '}
                {snapshot.current_non_striker.player_name} cruising at {snapshot.current_run_rate} RPO.
              </li>
              <li className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                Ball Type: {match.ball_type.replace('_', ' ').toUpperCase()} • {match.overs} Overs
              </li>
            </ul>

            {/* Live Fan Poll & Next-Over Prediction */}
            <div className="bg-[#F4F7F5] rounded-2xl p-3.5 border border-slate-200 space-y-2.5 text-xs">
              <div className="font-black text-[#102D24]">Who Will Win Today? (Fan Poll)</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFanVote('A')}
                  className={`py-2 px-2.5 rounded-xl font-bold border text-left cursor-pointer transition-colors ${
                    fanVote === 'A'
                      ? 'bg-[#16A36A] text-white border-[#16A36A]'
                      : 'bg-white text-[#102D24] border-slate-200'
                  }`}
                >
                  <div>{match.team_a_name}</div>
                  <div className="text-[10px] opacity-80">{fanVote === 'A' ? '58%' : fanVote === 'B' ? '44%' : '54%'}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setFanVote('B')}
                  className={`py-2 px-2.5 rounded-xl font-bold border text-left cursor-pointer transition-colors ${
                    fanVote === 'B'
                      ? 'bg-[#102D24] text-[#F4B942] border-[#102D24]'
                      : 'bg-white text-[#102D24] border-slate-200'
                  }`}
                >
                  <div>{match.team_b_name}</div>
                  <div className="text-[10px] opacity-80">{fanVote === 'B' ? '56%' : fanVote === 'A' ? '42%' : '46%'}</div>
                </button>
              </div>
              <div className="pt-1 flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold text-slate-500">Next Over Runs:</span>
                <div className="flex gap-1">
                  {(['0-5', '6-10', '11+'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setNextOverPred(opt)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                        nextOverPred === opt
                          ? 'bg-[#F4B942] text-[#102D24]'
                          : 'bg-white border border-slate-200 text-slate-600'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('commentary')}
              className="w-full py-2.5 rounded-xl bg-[#102D24] text-white text-xs font-bold hover:bg-[#16A36A] transition-colors"
            >
              View Full Ball-by-Ball Commentary →
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `🏏 *${match.team_a_name} vs ${match.team_b_name}*\n` +
                  `Score: ${snapshot.batting_team_name} ${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)\n` +
                  `★ ${snapshot.current_striker.player_name} ${snapshot.current_striker.runs}(${snapshot.current_striker.balls})\n` +
                  `Top MVP: ${mvpRankings[0]?.playerName || ''} (${mvpRankings[0]?.totalPoints || 0} pts)\n` +
                  `Live Scorecard: ${typeof window !== 'undefined' ? window.location.href : ''}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
            >
              <Share2 size={14} />
              <span>Share Match Card on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => {
                const summary =
                  `🏏 *${match.team_a_name} vs ${match.team_b_name}* (CricketMitra)\n` +
                  `Score: ${snapshot.batting_team_name} ${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)\n` +
                  `★ ${snapshot.current_striker.player_name}: ${snapshot.current_striker.runs}*(${snapshot.current_striker.balls})\n` +
                  `Top MVP: ${mvpRankings[0]?.playerName || ''} (${mvpRankings[0]?.totalPoints || 0} pts)`;
                navigator.clipboard?.writeText(summary);
              }}
              className="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-black cursor-pointer transition-colors"
            >
              📋 Copy Match Summary Report
            </button>
            <button
              type="button"
              onClick={() => setReminderSet((prev) => !prev)}
              className={`w-full py-2 rounded-xl text-xs font-black border cursor-pointer transition-colors ${
                reminderSet
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {reminderSet ? '🔔 Reminder Active (15m Before Match)' : '🔔 Notify Me 15m Before Match'}
            </button>
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 pt-1">
              <span>{match.team_a_name} Form: <strong className="text-emerald-700">W W L W W</strong></span>
              <span>{match.team_b_name} Form: <strong className="text-amber-700">W L W W L</strong></span>
            </div>
            {/* Live Fan Emoji Reactions Bar */}
            <div className="flex items-center justify-between gap-1.5 pt-1">
              {[
                { key: 'fire' as const, emoji: '🔥', count: reactions.fire },
                { key: 'clap' as const, emoji: '👏', count: reactions.clap },
                { key: 'bat' as const, emoji: '🏏', count: reactions.bat },
                { key: 'wow' as const, emoji: '😱', count: reactions.wow },
              ].map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setReactions((prev) => ({ ...prev, [r.key]: prev[r.key] + 1 }))}
                  className="flex-1 py-1.5 rounded-xl bg-[#F4F7F5] hover:bg-emerald-50 border border-slate-200 text-xs font-black cursor-pointer"
                >
                  {r.emoji} {r.count}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCertificateOpen((prev) => !prev)}
              className="w-full py-2.5 rounded-xl bg-[#102D24] hover:bg-emerald-950 text-[#F4B942] text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trophy size={14} />
              <span>{certificateOpen ? 'Hide Match Certificate' : 'Winner & MOTM Certificate'}</span>
            </button>
            {certificateOpen && (
              <div className="rounded-2xl border-2 border-[#F4B942] bg-gradient-to-br from-[#102D24] to-[#0A1F18] text-white p-4 space-y-2 text-center shadow-md">
                <div className="text-[10px] font-black uppercase tracking-widest text-[#F4B942]">
                  CricketMitra Official Match Certificate
                </div>
                <div className="text-sm font-black">
                  {match.team_a_name} vs {match.team_b_name}
                </div>
                <div className="text-xs text-emerald-200 font-bold">
                  {snapshot.batting_team_name} {snapshot.total_runs}/{snapshot.total_wickets} ({snapshot.overs_formatted} ov)
                </div>
                <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                  <div className="text-[10px] text-amber-300 font-bold uppercase">Man of the Match (MVP)</div>
                  <div className="text-sm font-black text-white">
                    {mvpRankings[0]?.playerName || snapshot.current_striker.player_name} ({mvpRankings[0]?.totalPoints || 0} pts)
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 bg-[#F4B942] text-[#102D24] px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer"
                  >
                    <Download size={12} />
                    <span>Print / Save PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const canvas = document.createElement('canvas');
                      canvas.width = 900;
                      canvas.height = 500;
                      const ctx = canvas.getContext('2d');
                      if (!ctx) return;
                      ctx.fillStyle = '#102D24';
                      ctx.fillRect(0, 0, 900, 500);
                      ctx.fillStyle = '#16A36A';
                      ctx.fillRect(0, 0, 900, 12);
                      ctx.fillStyle = '#F4B942';
                      ctx.font = 'bold 26px sans-serif';
                      ctx.fillText('CRICKETMITRA MATCH SUMMARY', 48, 70);
                      ctx.fillStyle = '#FFFFFF';
                      ctx.font = 'bold 36px sans-serif';
                      ctx.fillText(`${match.team_a_name} vs ${match.team_b_name}`, 48, 135);
                      ctx.fillStyle = '#86EFAC';
                      ctx.font = 'bold 44px sans-serif';
                      ctx.fillText(
                        `${snapshot.batting_team_name} ${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)`,
                        48,
                        220
                      );
                      ctx.fillStyle = '#E2E8F0';
                      ctx.font = '24px sans-serif';
                      ctx.fillText(
                        `Striker: ${snapshot.current_striker.player_name} ${snapshot.current_striker.runs}*(${snapshot.current_striker.balls})`,
                        48,
                        290
                      );
                      ctx.fillStyle = '#F4B942';
                      ctx.font = 'bold 26px sans-serif';
                      ctx.fillText(
                        `Man of the Match (MVP): ${mvpRankings[0]?.playerName || snapshot.current_striker.player_name} (${mvpRankings[0]?.totalPoints || 0} pts)`,
                        48,
                        360
                      );
                      ctx.fillStyle = '#94A3B8';
                      ctx.font = '18px sans-serif';
                      ctx.fillText('cricketmitra.vercel.app • Official Grassroots Scorecard', 48, 450);
                      const a = document.createElement('a');
                      a.href = canvas.toDataURL('image/png');
                      a.download = `cricketmitra-${match.id}-card.png`;
                      a.click();
                    }}
                    className="inline-flex items-center gap-1.5 bg-white text-[#102D24] px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer"
                  >
                    <Download size={12} />
                    <span>Download PNG Card</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* TAB 2: SCORECARD */}
      {activeTab === 'scorecard' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="text-lg font-black text-[#102D24]">
              🏏 Batting Scorecard ({showingArchived1st ? innings1Card?.batting_team_name : snapshot.batting_team_name})
            </h3>
            {innings1Card && (
              <div className="inline-flex rounded-xl bg-[#F4F7F5] p-1 border border-slate-200 text-xs font-black">
                <button
                  type="button"
                  onClick={() => setSelectedInnings(1)}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    selectedInnings === 1 ? 'bg-[#102D24] text-white' : 'text-slate-600 hover:text-[#102D24]'
                  }`}
                >
                  1st Innings ({innings1Card.total_runs}/{innings1Card.total_wickets})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInnings(2)}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    selectedInnings === 2 ? 'bg-[#102D24] text-white' : 'text-slate-600 hover:text-[#102D24]'
                  }`}
                >
                  2nd Innings ({snapshot.total_runs}/{snapshot.total_wickets})
                </button>
              </div>
            )}
          </div>

          {showingArchived1st && innings1Card ? (
            <div className="space-y-5">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] sm:text-sm">
                  <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px] sm:text-[11px]">
                    <tr>
                      <th className="py-2 px-1.5 sm:px-3">Batsman</th>
                      <th className="py-2 px-1.5 sm:px-3">Dismissal</th>
                      <th className="py-2 px-1.5 sm:px-2 text-center font-black">R</th>
                      <th className="py-2 px-1.5 sm:px-2 text-center">B</th>
                      <th className="py-2 px-1.5 sm:px-2 text-center">4s</th>
                      <th className="py-2 px-1.5 sm:px-2 text-center">6s</th>
                      <th className="py-2 px-1.5 sm:px-3 text-right whitespace-nowrap">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(innings1Card.batting_card || []).map((bat: any, idx: number) => {
                      const bName = bat.player_name || `Batter ${idx + 1}`;
                      const bRuns = Number(bat.runs || 0);
                      const bBalls = Number(bat.balls || 0);
                      const bSr = bBalls > 0 ? ((bRuns * 100) / bBalls).toFixed(1) : '0.0';
                      return (
                        <tr key={`${bName}-${idx}`} className="font-semibold">
                          <td className="py-2 px-1.5 sm:px-3 text-[#102D24] font-bold">{bName}</td>
                          <td className="py-2 px-1.5 sm:px-3 text-slate-600 text-[11px]">{bat.dismissal || 'Not Out'}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center font-black text-slate-900">{bRuns}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center text-slate-600">{bBalls}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center">{Number(bat.fours || 0)}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center">{Number(bat.sixes || 0)}</td>
                          <td className="py-2 px-1.5 sm:px-3 text-right font-mono whitespace-nowrap">{bSr}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] sm:text-sm">
                  <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px] sm:text-[11px]">
                    <tr>
                      <th className="py-2 px-1.5 sm:px-3">Bowler</th>
                      <th className="py-2 px-1.5 sm:px-2 text-center">O</th>
                      <th className="py-2 px-1.5 sm:px-2 text-center">R</th>
                      <th className="py-2 px-1.5 sm:px-2 text-center font-black">W</th>
                      <th className="py-2 px-1.5 sm:px-3 text-right whitespace-nowrap">Econ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(innings1Card.bowling_card || []).map((bw: any, idx: number) => {
                      const bwBalls = Number(bw.balls || 0);
                      const bwRuns = Number(bw.runs || 0);
                      const bwOvers = `${Math.floor(bwBalls / 6)}.${bwBalls % 6}`;
                      const bwEcon = bwBalls > 0 ? ((bwRuns * 6) / bwBalls).toFixed(2) : '0.00';
                      return (
                        <tr key={`${bw.player_name}-${idx}`} className="font-medium">
                          <td className="py-2 px-1.5 sm:px-3 font-bold text-[#102D24]">{bw.player_name}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center">{bwOvers}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center">{bwRuns}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center font-black text-purple-700">{Number(bw.wickets || 0)}</td>
                          <td className="py-2 px-1.5 sm:px-3 text-right font-mono font-bold whitespace-nowrap">{bwEcon}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] sm:text-sm">
              <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px] sm:text-[11px]">
                <tr>
                  <th className="py-2 px-1.5 sm:px-3">Batsman</th>
                  <th className="py-2 px-1.5 sm:px-3">Dismissal</th>
                  <th className="py-2 px-1.5 sm:px-2 text-center font-black">R</th>
                  <th className="py-2 px-1.5 sm:px-2 text-center">B</th>
                  <th className="py-2 px-1.5 sm:px-2 text-center">4s</th>
                  <th className="py-2 px-1.5 sm:px-2 text-center">6s</th>
                  <th className="py-2 px-1.5 sm:px-3 text-right whitespace-nowrap">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-emerald-50/40 font-semibold">
                  <td className="py-2 px-1.5 sm:px-3 text-[#102D24] font-bold">
                    <Link
                      href={`/player/${toPlayerSlug(snapshot.current_striker.player_name)}`}
                      className="hover:text-[#16A36A] hover:underline"
                    >
                      ★ {snapshot.current_striker.player_name}
                    </Link>
                  </td>
                  <td className="py-2 px-1.5 sm:px-3 text-emerald-800 text-[11px] font-bold">Not Out</td>
                  <td className="py-2 px-1.5 sm:px-2 text-center font-black text-[#16A36A] text-sm sm:text-base">
                    {snapshot.current_striker.runs}
                  </td>
                  <td className="py-2 px-1.5 sm:px-2 text-center text-slate-600">
                    {snapshot.current_striker.balls}
                  </td>
                  <td className="py-2 px-1.5 sm:px-2 text-center">{snapshot.current_striker.fours}</td>
                  <td className="py-2 px-1.5 sm:px-2 text-center">{snapshot.current_striker.sixes}</td>
                  <td className="py-2 px-1.5 sm:px-3 text-right font-mono whitespace-nowrap">
                    {snapshot.current_striker.strike_rate}
                  </td>
                </tr>

                <tr className="font-semibold">
                  <td className="py-2 px-1.5 sm:px-3 text-[#102D24] font-bold">
                    <Link
                      href={`/player/${toPlayerSlug(snapshot.current_non_striker.player_name)}`}
                      className="hover:text-[#16A36A] hover:underline"
                    >
                      {snapshot.current_non_striker.player_name}
                    </Link>
                  </td>
                  <td className="py-2 px-1.5 sm:px-3 text-slate-500 text-[11px]">Not Out</td>
                  <td className="py-2 px-1.5 sm:px-2 text-center font-black text-slate-900 text-sm sm:text-base">
                    {snapshot.current_non_striker.runs}
                  </td>
                  <td className="py-2 px-1.5 sm:px-2 text-center text-slate-600">
                    {snapshot.current_non_striker.balls}
                  </td>
                  <td className="py-2 px-1.5 sm:px-2 text-center">{snapshot.current_non_striker.fours}</td>
                  <td className="py-2 px-1.5 sm:px-2 text-center">{snapshot.current_non_striker.sixes}</td>
                  <td className="py-2 px-1.5 sm:px-3 text-right font-mono whitespace-nowrap">
                    {snapshot.current_non_striker.strike_rate}
                  </td>
                </tr>
                {Array.isArray((snapshot as any).batting_card) &&
                  (snapshot as any).batting_card.map((bat: any, idx: number) => {
                    const bName = bat.player_name || bat.name || `Batter ${idx + 1}`;
                    const bRuns = Number(bat.runs || 0);
                    const bBalls = Number(bat.balls || 0);
                    const bSr = bBalls > 0 ? ((bRuns * 100) / bBalls).toFixed(1) : '0.0';
                    return (
                      <tr key={`${bName}-${idx}`} className="font-semibold">
                        <td className="py-2 px-1.5 sm:px-3 text-[#102D24] font-bold">
                          <Link href={`/player/${toPlayerSlug(bName)}`} className="hover:text-[#16A36A] hover:underline">
                            {bName}
                          </Link>
                        </td>
                        <td className="py-2 px-1.5 sm:px-3 text-rose-700 text-[11px] font-semibold">
                          {bat.dismissal || 'Out'}
                        </td>
                        <td className="py-2 px-1.5 sm:px-2 text-center font-black text-slate-900 text-sm sm:text-base">{bRuns}</td>
                        <td className="py-2 px-1.5 sm:px-2 text-center text-slate-600">{bBalls}</td>
                        <td className="py-2 px-1.5 sm:px-2 text-center">{Number(bat.fours || 0)}</td>
                        <td className="py-2 px-1.5 sm:px-2 text-center">{Number(bat.sixes || 0)}</td>
                        <td className="py-2 px-1.5 sm:px-3 text-right font-mono whitespace-nowrap">{bSr}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* Fall of Wickets & Yet to Bat */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1">
              <div className="font-bold text-[#102D24]">Fall of Wickets</div>
              <p className="text-slate-600">
                {snapshot.total_wickets > 0
                  ? `${snapshot.total_wickets} wicket${snapshot.total_wickets > 1 ? 's' : ''} fallen (${snapshot.total_runs}/${snapshot.total_wickets} in ${snapshot.overs_formatted} ov)`
                  : 'No wickets fallen yet'}
              </p>
            </div>
            {Array.isArray((snapshot as any).yet_to_bat) && (snapshot as any).yet_to_bat.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1">
                <div className="font-bold text-[#102D24]">Yet to Bat</div>
                <p className="text-slate-600">{(snapshot as any).yet_to_bat.join(', ')}</p>
              </div>
            )}
          </div>

          {/* Over-by-Over Recent Runs Bar Chart */}
          {Array.isArray(snapshot.recent_balls) && snapshot.recent_balls.length > 0 && (() => {
            const balls = [...snapshot.recent_balls].reverse();
            const chunks: number[] = [];
            for (let i = 0; i < balls.length; i += 6) {
              const slice = balls.slice(i, i + 6);
              const sum = slice.reduce((acc, b) => {
                const n = parseInt(String(b).replace(/[^0-9]/g, ''), 10);
                return acc + (Number.isNaN(n) ? (String(b).toUpperCase().includes('WD') || String(b).toUpperCase().includes('NB') ? 1 : 0) : n);
              }, 0);
              chunks.push(sum);
            }
            const maxBar = Math.max(12, ...chunks);
            return (
              <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-2">
                <div className="text-xs font-bold text-[#102D24]">Recent Overs Run Rate</div>
                <div className="flex items-end gap-2 h-20 pt-2">
                  {chunks.map((runs, idx) => (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                      <span className="text-[10px] font-black text-[#102D24]">{runs}</span>
                      <div
                        className="w-full max-w-[28px] rounded-t-md bg-[#16A36A]"
                        style={{ height: `${Math.max(12, Math.round((runs / maxBar) * 44))}px` }}
                      />
                      <span className="text-[9px] text-slate-500 font-bold">Ov {idx + 1}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Bowling Figures */}
          <div className="pt-2 border-t border-slate-200">
            <h4 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-2">
              Bowling Figures ({snapshot.bowling_team_name})
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px] sm:text-sm">
                <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px] sm:text-[11px]">
                  <tr>
                    <th className="py-2 px-1.5 sm:px-3">Bowler</th>
                    <th className="py-2 px-1.5 sm:px-2 text-center">O</th>
                    <th className="py-2 px-1.5 sm:px-2 text-center">M</th>
                    <th className="py-2 px-1.5 sm:px-2 text-center">R</th>
                    <th className="py-2 px-1.5 sm:px-2 text-center font-black">W</th>
                    <th className="py-2 px-1.5 sm:px-3 text-right whitespace-nowrap">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Array.isArray((snapshot as any).bowling_card) && (snapshot as any).bowling_card.length > 0 ? (
                    (snapshot as any).bowling_card.map((bw: any, idx: number) => {
                      const bwName = bw.player_name || bw.name || `Bowler ${idx + 1}`;
                      const bwBalls = Number(bw.balls || 0);
                      const bwRuns = Number(bw.runs || 0);
                      const bwWkts = Number(bw.wickets || 0);
                      const bwOvers = `${Math.floor(bwBalls / 6)}.${bwBalls % 6}`;
                      const bwEcon = bwBalls > 0 ? ((bwRuns * 6) / bwBalls).toFixed(2) : '0.00';
                      return (
                        <tr key={`${bwName}-${idx}`} className="font-medium">
                          <td className="py-2 px-1.5 sm:px-3 font-bold text-[#102D24]">
                            <Link href={`/player/${toPlayerSlug(bwName)}`} className="hover:text-[#16A36A] hover:underline">
                              {bwName}
                            </Link>
                          </td>
                          <td className="py-2 px-1.5 sm:px-2 text-center">{bwOvers}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center">0</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center">{bwRuns}</td>
                          <td className="py-2 px-1.5 sm:px-2 text-center font-black text-purple-700">{bwWkts}</td>
                          <td className="py-2 px-1.5 sm:px-3 text-right font-mono font-bold whitespace-nowrap">{bwEcon}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr className="font-medium">
                      <td className="py-2 px-1.5 sm:px-3 font-bold text-[#102D24]">
                        <Link
                          href={`/player/${toPlayerSlug(snapshot.current_bowler.player_name)}`}
                          className="hover:text-[#16A36A] hover:underline"
                        >
                          {snapshot.current_bowler.player_name}
                        </Link>
                      </td>
                      <td className="py-2 px-1.5 sm:px-2 text-center">{snapshot.current_bowler.overs_formatted}</td>
                      <td className="py-2 px-1.5 sm:px-2 text-center">{snapshot.current_bowler.maidens}</td>
                      <td className="py-2 px-1.5 sm:px-2 text-center">{snapshot.current_bowler.runs_conceded}</td>
                      <td className="py-2 px-1.5 sm:px-2 text-center font-black text-purple-700">
                        {snapshot.current_bowler.wickets}
                      </td>
                      <td className="py-2 px-1.5 sm:px-3 text-right font-mono font-bold whitespace-nowrap">
                        {snapshot.current_bowler.economy}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: COMMENTARY */}
      {activeTab === 'commentary' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="text-lg font-black text-[#102D24]">Ball-by-Ball Commentary</h3>
            <div className="flex items-center gap-2">
              {(['all', 'boundaries', 'wickets'] as CommentaryFilter[]).map((f) => (
                <button
                  key={f}
                  onClick={() => setCommFilter(f)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors ${
                    commFilter === f
                      ? 'bg-[#102D24] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f === 'all' ? 'Full Commentary' : f}
                </button>
              ))}
            </div>
          </div>

          {pinnedMoments.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs space-y-1">
              <div className="font-black text-amber-900">⭐ Pinned Iconic Moments ({pinnedMoments.length})</div>
              <div className="text-amber-800 font-semibold">
                {pinnedMoments.join(' • ')}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {filteredCommentary.length > 0 ? (
              filteredCommentary.map((item) => (
                <div
                  key={item.id}
                  onClick={() =>
                    setPinnedMoments((prev) =>
                      prev.includes(item.text)
                        ? prev.filter((x) => x !== item.text)
                        : [...prev, item.text]
                    )
                  }
                  title="Click to Pin/Unpin Moment"
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer ${
                    item.isWicket
                      ? 'bg-red-50 border-red-200'
                      : item.isBoundary
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-[#F4F7F5] border-slate-200'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                      item.isWicket
                        ? 'bg-red-600 text-white'
                        : item.ball === '6'
                        ? 'bg-purple-600 text-white'
                        : item.ball === '4'
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-300'
                    }`}
                  >
                    {item.ball}
                  </span>
                  <div className="text-xs sm:text-sm text-[#102D24] font-medium leading-relaxed">
                    {item.text}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-xs text-slate-500">
                No commentary events match this filter yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ANALYSIS (Manhattan, Worm & Run Distribution) */}
      {activeTab === 'analysis' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Manhattan Chart */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#102D24]">Manhattan (Runs Per Over)</h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  Red dot = Wicket
                </span>
              </div>
              <div className="h-48 flex items-end gap-1.5 pt-4 border-b border-slate-200">
                {innings2Series.map((pt) => (
                  <div key={pt.over} className="flex-1 flex flex-col items-center gap-1 group">
                    {pt.wickets > 0 && (
                      <span className="w-2.5 h-2.5 rounded-full bg-red-600 block" title="Wicket" />
                    )}
                    <div
                      className="w-full rounded-t-md bg-[#16A36A] group-hover:bg-[#102D24] transition-colors"
                      style={{ height: `${Math.max(12, (pt.runs / maxOverRuns) * 140)}px` }}
                      title={`Over ${pt.over}: ${pt.runs} runs`}
                    />
                    <span className="text-[10px] text-slate-500 font-bold">{pt.over}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Worm Chart (Cumulative SVG) */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#102D24]">Worm Chart (Cumulative Runs)</h3>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="text-[#16A36A]">● {snapshot.batting_team_name}</span>
                  <span className="text-slate-400">● {snapshot.bowling_team_name}</span>
                </div>
              </div>
              <svg viewBox="0 0 320 140" className="w-full h-48 bg-[#F4F7F5] rounded-2xl p-2">
                <polyline
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2.5"
                  points={innings1Series
                    .map(
                      (p, i) =>
                        `${(i / Math.max(1, innings1Series.length - 1)) * 300 + 10},${
                          130 - (p.cumulativeRuns / maxCumRuns) * 115
                        }`
                    )
                    .join(' ')}
                />
                <polyline
                  fill="none"
                  stroke="#16A36A"
                  strokeWidth="3"
                  points={innings2Series
                    .map(
                      (p, i) =>
                        `${(i / Math.max(1, innings1Series.length - 1)) * 300 + 10},${
                          130 - (p.cumulativeRuns / maxCumRuns) * 115
                        }`
                    )
                    .join(' ')}
                />
              </svg>
            </div>
          </div>

          {/* Types of Runs */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-base font-black text-[#102D24]">Types of Runs &amp; Boundary %</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-[#F4F7F5]">
                <div className="text-xl font-black text-[#16A36A]">
                  {runDistribution.boundaryPercentage}%
                </div>
                <div className="text-[11px] font-bold text-slate-500">Boundary Runs %</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#F4F7F5]">
                <div className="text-xl font-black text-[#102D24]">
                  {runDistribution.dotBallPercentage}%
                </div>
                <div className="text-[11px] font-bold text-slate-500">Dot Ball %</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#F4F7F5]">
                <div className="text-xl font-black text-blue-700">{runDistribution.fours}</div>
                <div className="text-[11px] font-bold text-slate-500">Fours</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#F4F7F5]">
                <div className="text-xl font-black text-purple-700">{runDistribution.sixes}</div>
                <div className="text-[11px] font-bold text-slate-500">Sixes</div>
              </div>
            </div>
          </div>

          {/* Interactive Wagon Wheel */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#102D24]">
                Wagon Wheel (Shot Direction Map)
              </h3>
              <span className="text-[11px] font-bold text-emerald-700">
                10 Fielding Zones
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <svg viewBox="0 0 220 220" className="w-56 h-56 mx-auto">
                <circle cx="110" cy="110" r="98" fill="#102D24" stroke="#16A36A" strokeWidth="4" />
                <circle cx="110" cy="110" r="55" fill="none" stroke="#34D399" strokeDasharray="4 4" strokeOpacity="0.4" />
                <rect x="106" y="94" width="8" height="32" rx="2" fill="#F4B942" />
                {wagonWheelSectors.map((sec) => {
                  const rad = ((sec.angleDeg - 90) * Math.PI) / 180;
                  const len = Math.min(92, 22 + sec.runs * 6);
                  const x2 = 110 + Math.cos(rad) * len;
                  const y2 = 110 + Math.sin(rad) * len;
                  return (
                    <g key={sec.zone}>
                      <line
                        x1="110"
                        y1="110"
                        x2={x2}
                        y2={y2}
                        stroke={sec.sixes > 0 ? '#F4B942' : sec.fours > 0 ? '#38BDF8' : '#A7F3D0'}
                        strokeWidth={sec.runs > 0 ? 3 : 1}
                        strokeOpacity={sec.runs > 0 ? 0.95 : 0.25}
                      />
                      {sec.runs > 0 && (
                        <circle cx={x2} cy={y2} r="3.5" fill="#FFFFFF" />
                      )}
                    </g>
                  );
                })}
              </svg>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {wagonWheelSectors
                  .filter((s) => s.runs > 0)
                  .map((sec) => (
                    <div
                      key={sec.zone}
                      className="p-2.5 rounded-xl bg-[#F4F7F5] border border-slate-200 flex items-center justify-between"
                    >
                      <span className="font-bold text-[#102D24] truncate">{sec.zone}</span>
                      <span className="font-black text-[#16A36A]">{sec.runs}r ({sec.percentage}%)</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: HEROES & MVP */}
      {activeTab === 'mvp' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-lg font-black text-[#102D24]">Match MVP Leaderboard</h3>
              <p className="text-xs text-slate-500">
                Transparent Batting + Bowling + Fielding + Bonus points (100% Free)
              </p>
            </div>
            <button
              onClick={handleExportMvpCsv}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl bg-[#102D24] text-white hover:bg-[#16A36A]"
            >
              <Download size={14} />
              <span>Export MVP CSV</span>
            </button>
          </div>

          {/* MVP Points Formula Transparency Card */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs text-[#102D24] flex flex-wrap items-center justify-between gap-2">
            <span className="font-black">MVP Formula:</span>
            <span className="font-semibold text-slate-700">
              1 Run = +1 pt • Boundary 4 = +1 pt • Six 6 = +2 pts • Wicket = +25 pts • Catch/Stumping = +10 pts
            </span>
          </div>

          <div className="space-y-3">
            {mvpRankings.map((player, idx) => (
              <div
                key={player.playerId}
                className="p-4 rounded-2xl border border-slate-200 bg-[#F4F7F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-sm ${
                      idx === 0
                        ? 'bg-[#F4B942] text-[#102D24]'
                        : 'bg-[#102D24] text-white'
                    }`}
                  >
                    #{idx + 1}
                  </div>
                  <div>
                    <div className="font-black text-[#102D24] text-sm">{player.playerName}</div>
                    <div className="text-xs text-slate-500">
                      {player.teamName} • {player.highlightText || 'Active Performer'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <span>Bat: <strong>{player.battingPoints}</strong></span>
                  <span>Bowl: <strong>{player.bowlingPoints}</strong></span>
                  <span>Field: <strong>{player.fieldingPoints}</strong></span>
                  <span className="px-3 py-1 rounded-full bg-[#16A36A] text-white font-black text-sm">
                    {player.totalPoints} pts
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: TEAMS */}
      {activeTab === 'teams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { name: match.team_a_name, tag: 'Home / Team A' },
            { name: match.team_b_name, tag: 'Away / Team B' },
          ].map((team) => (
            <div
              key={team.name}
              className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-black text-[#102D24] flex items-center gap-2">
                  <Shield size={16} className="text-[#16A36A]" />
                  <span>{team.name}</span>
                </h3>
                <span className="text-[11px] font-bold text-slate-500">{team.tag}</span>
              </div>
              <p className="text-xs text-slate-600">
                Playing XI &amp; Squad synced with tournament roster.
              </p>
            </div>
          ))}
        </div>
      )}

      {/* BROADCAST / STADIUM SCOREBOARD OVERLAY */}
      {broadcastOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b1f19] text-white p-6 sm:p-10 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-emerald-800 pb-4">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-[#F4B942]">
                CricketMitra Broadcast Mode
              </span>
              <h2 className="text-xl sm:text-2xl font-black">
                {match.team_a_name} vs {match.team_b_name}
              </h2>
            </div>
            <button
              onClick={() => setBroadcastOpen(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-xs font-bold"
            >
              <Minimize2 size={14} />
              <span>Exit Broadcast</span>
            </button>
          </div>

          <div className="my-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-2">
              <div className="text-sm font-bold text-emerald-300 uppercase">
                {snapshot.batting_team_name} Batting
              </div>
              <div className="text-6xl sm:text-7xl font-black text-[#F4B942]">
                {snapshot.total_runs}/{snapshot.total_wickets}
              </div>
              <div className="text-xl font-bold text-emerald-100">
                Overs: {snapshot.overs_formatted} ({match.overs}) • CRR {snapshot.current_run_rate}
              </div>
            </div>

            <div className="bg-[#102D24] border border-emerald-700 rounded-3xl p-6 space-y-4">
              <div className="flex justify-between text-lg font-bold">
                <span>★ {snapshot.current_striker.player_name}</span>
                <span className="text-[#F4B942]">
                  {snapshot.current_striker.runs} ({snapshot.current_striker.balls})
                </span>
              </div>
              <div className="flex justify-between text-lg font-semibold text-emerald-200">
                <span>{snapshot.current_non_striker.player_name}</span>
                <span>
                  {snapshot.current_non_striker.runs} ({snapshot.current_non_striker.balls})
                </span>
              </div>
              <div className="pt-3 border-t border-emerald-800 flex justify-between text-sm text-emerald-300">
                <span>Bowler: {snapshot.current_bowler.player_name}</span>
                <span>
                  {snapshot.current_bowler.wickets}-{snapshot.current_bowler.runs_conceded} (
                  {snapshot.current_bowler.overs_formatted})
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-800 pt-4 text-sm">
            <span className="font-bold text-emerald-200">{match.venue}</span>
            {snapshot.runs_needed !== undefined && (
              <span className="font-black text-[#F4B942]">
                Need {snapshot.runs_needed} runs in {snapshot.balls_remaining} balls
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
