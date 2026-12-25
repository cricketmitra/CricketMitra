'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Match, MatchScoreSnapshot } from '../shared/types/index';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

interface BroadcastOverlayTickerProps {
  match: Match;
  snapshot: MatchScoreSnapshot;
}

export default function BroadcastOverlayTicker({
  match: initialMatch,
  snapshot: initialSnapshot,
}: BroadcastOverlayTickerProps) {
  const router = useRouter();
  const [match, setMatch] = useState<Match>(initialMatch);
  const [snapshot, setSnapshot] = useState<MatchScoreSnapshot>(initialSnapshot);
  const [isTransparentMode, setIsTransparentMode] = useState(false);
  const [isBreakMode, setIsBreakMode] = useState(false);
  const [overlayTheme, setOverlayTheme] = useState<'green' | 'gold' | 'neon'>('green');
  const [celebrationVisible, setCelebrationVisible] = useState(false);

  useEffect(() => {
    setMatch(initialMatch);
  }, [initialMatch]);

  useEffect(() => {
    setSnapshot(initialSnapshot);
  }, [initialSnapshot]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('transparent') === '1') {
        setIsTransparentMode(true);
        document.documentElement.style.background = 'transparent';
        document.body.style.background = 'transparent';
      }
      if (params.get('mode') === 'break') {
        setIsBreakMode(true);
      }
      const themeParam = params.get('theme');
      if (themeParam === 'green' || themeParam === 'gold' || themeParam === 'neon') {
        setOverlayTheme(themeParam);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Supabase Realtime (<200ms) + 8s fallback refresh when visible
  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      router.refresh();
    }, 8000);

    if (!isSupabaseConfigured || !supabase) {
      return () => clearInterval(id);
    }

    const channel = supabase
      .channel(`overlay-${initialMatch.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_score_snapshots',
          filter: `match_id=eq.${initialMatch.id}`,
        },
        (payload) => {
          const nextSnap = (payload.new as { snapshot?: Partial<MatchScoreSnapshot> })?.snapshot;
          if (nextSnap && typeof nextSnap === 'object') {
            setSnapshot((prev) => ({
              ...prev,
              ...nextSnap,
              current_striker: nextSnap.current_striker
                ? { ...prev.current_striker, ...nextSnap.current_striker }
                : prev.current_striker,
              current_non_striker: nextSnap.current_non_striker
                ? { ...prev.current_non_striker, ...nextSnap.current_non_striker }
                : prev.current_non_striker,
              current_bowler: nextSnap.current_bowler
                ? { ...prev.current_bowler, ...nextSnap.current_bowler }
                : prev.current_bowler,
              recent_balls: Array.isArray(nextSnap.recent_balls)
                ? nextSnap.recent_balls
                : prev.recent_balls,
            }));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'matches',
          filter: `id=eq.${initialMatch.id}`,
        },
        (payload) => {
          const nextMatch = payload.new as Partial<Match> | undefined;
          if (nextMatch && typeof nextMatch === 'object') {
            setMatch((prev) => ({ ...prev, ...nextMatch }));
          }
        }
      )
      .subscribe();

    return () => {
      clearInterval(id);
      supabase?.removeChannel(channel);
    };
  }, [router, initialMatch.id]);

  const recentBalls = Array.isArray(snapshot.recent_balls) ? snapshot.recent_balls : [];
  const lastBall = recentBalls[recentBalls.length - 1] || '';

  useEffect(() => {
    if (!lastBall || (!lastBall.includes('W') && lastBall !== '6' && lastBall !== '4')) {
      return;
    }
    setCelebrationVisible(true);
    const t = setTimeout(() => setCelebrationVisible(false), 3500);
    return () => clearTimeout(t);
  }, [lastBall, snapshot.total_runs, snapshot.total_wickets, snapshot.overs_formatted]);

  const eventBanner = celebrationVisible
    ? lastBall.includes('W')
      ? { label: 'WICKET!', bg: 'bg-red-600' }
      : lastBall === '6'
      ? { label: 'MAXIMUM SIX!', bg: 'bg-purple-600' }
      : lastBall === '4'
      ? { label: 'CRACKING FOUR!', bg: 'bg-blue-600' }
      : null
    : null;

  const milestoneBanner =
    snapshot.current_striker.runs >= 100
      ? `CENTURY! ${snapshot.current_striker.player_name} ${snapshot.current_striker.runs}*`
      : snapshot.current_striker.runs >= 50
      ? `HALF CENTURY! ${snapshot.current_striker.player_name} ${snapshot.current_striker.runs}*`
      : snapshot.current_bowler.wickets >= 5
      ? `5-WICKET HAUL! ${snapshot.current_bowler.player_name} (${snapshot.current_bowler.wickets}W)`
      : snapshot.current_bowler.wickets >= 3
      ? `3-WICKET HAUL! ${snapshot.current_bowler.player_name} (${snapshot.current_bowler.wickets}W)`
      : null;

  if (isBreakMode) {
    return (
      <div className="fixed inset-0 pointer-events-none flex items-center justify-center p-6 bg-transparent">
        <div className="w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl border-2 border-[#F4B942] bg-[#0b1f19]/95 text-white">
          <div className="px-6 py-3 bg-[#102D24] border-b border-emerald-800 flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-widest text-[#F4B942]">
              Innings Break Summary • CricketMitra Live
            </span>
            <span className="text-xs font-bold text-emerald-200">{match.venue}</span>
          </div>
          <div className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs uppercase font-bold text-emerald-300">{snapshot.batting_team_name}</div>
                <div className="text-5xl font-black text-[#F4B942]">
                  {snapshot.total_runs}/{snapshot.total_wickets}
                </div>
                <div className="text-sm font-bold text-emerald-100 mt-1">
                  Overs: {snapshot.overs_formatted} / {match.overs} • CRR: {snapshot.current_run_rate}
                </div>
              </div>
              {snapshot.target_runs ? (
                <div className="bg-emerald-950 border border-emerald-700 rounded-2xl px-5 py-3 text-right">
                  <div className="text-[11px] uppercase font-bold text-emerald-300">Target</div>
                  <div className="text-3xl font-black text-white">{snapshot.target_runs}</div>
                  {snapshot.runs_needed !== undefined && (
                    <div className="text-xs font-bold text-[#F4B942]">
                      Need {snapshot.runs_needed} in {snapshot.balls_remaining} balls
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-emerald-950 border border-emerald-700 rounded-2xl px-5 py-3 text-right">
                  <div className="text-[11px] uppercase font-bold text-emerald-300">1st Innings Target</div>
                  <div className="text-3xl font-black text-white">{snapshot.total_runs + 1}</div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs border-t border-emerald-800/80 pt-4">
              <div className="bg-white/5 rounded-xl p-3">
                <div className="text-[10px] uppercase font-bold text-emerald-300 mb-1">Batters at Crease</div>
                <div className="font-bold">★ {snapshot.current_striker.player_name}: {snapshot.current_striker.runs} ({snapshot.current_striker.balls})</div>
                <div className="text-emerald-200">{snapshot.current_non_striker.player_name}: {snapshot.current_non_striker.runs} ({snapshot.current_non_striker.balls})</div>
              </div>
              <div className="bg-white/5 rounded-xl p-3">
                <div className="text-[10px] uppercase font-bold text-emerald-300 mb-1">Lead Bowler</div>
                <div className="font-bold">🎳 {snapshot.current_bowler.player_name}</div>
                <div className="text-emerald-200">
                  {snapshot.current_bowler.wickets}-{snapshot.current_bowler.runs_conceded} ({snapshot.current_bowler.overs_formatted} ov)
                </div>
              </div>
            </div>
          </div>
          <div className="px-6 py-2 bg-[#16A36A] text-white text-xs font-black flex items-center justify-between">
            <span>CRICKETMITRA LIVE OVERLAY</span>
            <span>{match.team_a_name} vs {match.team_b_name}</span>
          </div>
        </div>
      </div>
    );
  }

  const tossWinnerName =
    match.toss_winner_team_id === match.team_a_id
      ? match.team_a_name
      : match.toss_winner_team_id === match.team_b_id
      ? match.team_b_name
      : '';
  const tossBannerText = tossWinnerName
    ? `TOSS: ${tossWinnerName} won & elected to ${match.toss_decision === 'bowl' ? 'bowl' : 'bat'}`
    : '';
  const showPreMatchToss =
    Boolean(tossBannerText) && snapshot.legal_balls === 0 && snapshot.total_runs === 0;

  return (
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-end p-4 sm:p-6 bg-transparent">
      {(showPreMatchToss || eventBanner || milestoneBanner || (snapshot as any)?.is_free_hit) && (
        <div className="w-full max-w-6xl mx-auto mb-2 flex justify-center gap-2 flex-wrap">
          {showPreMatchToss && (
            <span className="bg-[#102D24]/95 border border-[#F4B942] text-[#F4B942] text-xs font-black px-4 py-1.5 rounded-full shadow-lg tracking-wide">
              🪙 {tossBannerText}
            </span>
          )}
          {(snapshot as any)?.is_free_hit && (
            <span className="bg-amber-500 text-[#102D24] text-sm font-black px-5 py-1.5 rounded-full shadow-lg tracking-widest animate-pulse">
              ⚡ FREE HIT
            </span>
          )}
          {eventBanner && (
            <span
              className={`${eventBanner.bg} text-white text-sm font-black px-5 py-1.5 rounded-full shadow-lg tracking-widest animate-pulse`}
            >
              {eventBanner.label}
            </span>
          )}
          {milestoneBanner && (
            <span className="bg-[#F4B942] text-[#102D24] text-sm font-black px-5 py-1.5 rounded-full shadow-lg tracking-wide">
              {milestoneBanner}
            </span>
          )}
        </div>
      )}
      <div className="w-full max-w-6xl mx-auto rounded-2xl overflow-hidden shadow-2xl border-2 border-[#F4B942] bg-[#0b1f19]/95 text-white">
        <div className="px-4 py-1 bg-[#102D24] border-b border-emerald-800 flex items-center justify-between text-[11px] font-black">
          <span className="text-[#F4B942] uppercase tracking-wider">
            CricketMitra Live Overlay
          </span>
          <span className="text-emerald-200">
            {match.team_a_name} vs {match.team_b_name} • {match.venue}
          </span>
        </div>

        <div className="grid grid-cols-12 gap-3 items-center px-4 py-2.5">
          {/* Team & Score */}
          <div className="col-span-4 flex items-center gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase text-emerald-300">
                {snapshot.batting_team_name}
              </div>
              <div className="text-2xl font-black text-[#F4B942] leading-none">
                {snapshot.total_runs}/{snapshot.total_wickets}
              </div>
            </div>
            <div className="text-xs font-bold">
              <div>OV {snapshot.overs_formatted} ({match.overs})</div>
              <div className="text-[11px] text-emerald-300">
                CRR {snapshot.current_run_rate}
                {snapshot.required_run_rate !== undefined && snapshot.target_runs ? (
                  <span className="text-[#F4B942]"> • RRR {snapshot.required_run_rate}</span>
                ) : null}
              </div>
              {snapshot.target_runs ? (
                <div className="text-[10px] font-black text-amber-300">
                  Target {snapshot.target_runs}
                </div>
              ) : null}
            </div>
          </div>

          {/* Batters */}
          <div className="col-span-4 space-y-0.5 text-xs border-x border-emerald-800/70 px-3">
            <div className="flex justify-between font-bold">
              <span className="truncate">★ {snapshot.current_striker.player_name}</span>
              <span className="text-[#F4B942] font-mono">
                {snapshot.current_striker.runs} ({snapshot.current_striker.balls})
              </span>
            </div>
            <div className="flex justify-between text-emerald-200">
              <span className="truncate">{snapshot.current_non_striker.player_name}</span>
              <span className="font-mono">
                {snapshot.current_non_striker.runs} ({snapshot.current_non_striker.balls})
              </span>
            </div>
          </div>

          {/* Bowler + Recent Balls + Equation */}
          <div className="col-span-4 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="font-bold text-emerald-200 truncate">
                🎳 {snapshot.current_bowler.player_name}
              </span>
              <span className="font-mono font-black">
                {snapshot.current_bowler.wickets}-{snapshot.current_bowler.runs_conceded} (
                {snapshot.current_bowler.overs_formatted})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {snapshot.recent_balls.slice(-6).map((b, i) => (
                  <span
                    key={i}
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                      b.includes('W')
                        ? 'bg-red-600 text-white'
                        : b === '6'
                        ? 'bg-purple-600 text-white'
                        : b === '4'
                        ? 'bg-blue-600 text-white'
                        : 'bg-emerald-900 text-emerald-100'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
              {snapshot.runs_needed !== undefined && (
                <span className="text-[11px] font-black text-[#F4B942]">
                  Need {snapshot.runs_needed} in {snapshot.balls_remaining}b
                </span>
              )}
            </div>
          </div>
        </div>
        <div
          className={`px-4 py-1 text-white text-[10px] font-black tracking-wider flex items-center justify-between gap-3 flex-wrap ${
            overlayTheme === 'gold'
              ? 'bg-amber-600'
              : overlayTheme === 'neon'
              ? 'bg-purple-700'
              : 'bg-[#16A36A]'
          }`}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span>CRICKETMITRA LIVE OVERLAY</span>
            {snapshot.partnership && (snapshot.partnership.runs > 0 || snapshot.partnership.balls > 0) ? (
              <span className="bg-black/25 px-2 py-0.5 rounded">
                P&apos;SHIP {snapshot.partnership.runs} ({snapshot.partnership.balls})
              </span>
            ) : null}
            {typeof (snapshot as any)?.extras_total === 'number' && (snapshot as any).extras_total > 0 ? (
              <span className="bg-black/25 px-2 py-0.5 rounded">
                EXT {(snapshot as any).extras_total}
              </span>
            ) : null}
            {(snapshot as any)?.last_wicket ? (
              <span className="bg-red-700/80 px-2 py-0.5 rounded truncate max-w-[260px]">
                LAST WKT: {(snapshot as any).last_wicket}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {!isTransparentMode && (['green', 'gold', 'neon'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setOverlayTheme(t)}
                className={`pointer-events-auto px-1.5 py-0.5 rounded text-[9px] uppercase cursor-pointer ${
                  overlayTheme === t ? 'bg-black/40 text-amber-300' : 'bg-black/15 text-white/80'
                }`}
              >
                {t}
              </button>
            ))}
            <span>SERVER LIVE FEED</span>
          </div>
        </div>
      </div>
    </div>
  );
}
