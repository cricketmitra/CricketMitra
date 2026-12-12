'use client';

import React, { useState, useEffect } from 'react';
import {
  MatchScoreSnapshot,
  BallEventInput,
  ExtraType,
  DismissalType,
  applyBallEvent,
  formatOvers,
  calculateDlsTarget,
  createSuperOverConfig,
  calculatePlayerMVPPoints,
} from '@cricketmitra/shared';
import { updateScoreSnapshot, completeMatchAndStandingsInDb, supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  Wifi,
  WifiOff,
  RotateCcw,
  Zap,
  CheckCircle,
  AlertTriangle,
  Users,
  ShieldAlert,
  ArrowLeft,
  LogIn,
  Tv,
  Check,
  RefreshCw,
  Youtube,
  HelpCircle,
  CloudRain,
  Coins,
  Flame,
  Award,
  Share2,
  Download,
} from 'lucide-react';
import Link from 'next/link';
import { getCurrentSession, UserSession } from '../lib/authService';

interface ScoringConsoleProps {
  initialSnapshot: MatchScoreSnapshot;
}

export default function ScoringConsole({ initialSnapshot }: ScoringConsoleProps) {
  const [snapshot, setSnapshot] = useState<MatchScoreSnapshot>(initialSnapshot);
  const [history, setHistory] = useState<MatchScoreSnapshot[]>([initialSnapshot]);
  const [isOnline, setIsOnline] = useState(true);
  const [copiedOverlay, setCopiedOverlay] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncingNow, setSyncingNow] = useState(false);
  const [showStreamGuide, setShowStreamGuide] = useState(false);
  const [showYouTubeModal, setShowYouTubeModal] = useState(false);
  const [youtubeUrlInput, setYoutubeUrlInput] = useState('');
  const [youtubeSaving, setYoutubeSaving] = useState(false);
  const [showTossModal, setShowTossModal] = useState(false);
  const [tossWinner, setTossWinner] = useState(initialSnapshot.batting_team_name);
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');
  const [tossCoinSide, setTossCoinSide] = useState<'HEADS' | 'TAILS' | null>(null);
  const [showDlsModal, setShowDlsModal] = useState(false);
  const [dlsTargetPreview, setDlsTargetPreview] = useState<number | null>(null);
  const [dlsOversLost, setDlsOversLost] = useState('4');
  const [ballAuditLog, setBallAuditLog] = useState<string[]>([]);
  const [showMvpModal, setShowMvpModal] = useState(false);
  const [selectedMotm, setSelectedMotm] = useState<string | null>(null);
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [selectedDismissal, setSelectedDismissal] = useState<DismissalType>('bowled');
  const [fielderName, setFielderName] = useState('');
  const [incomingBatterName, setIncomingBatterName] = useState('');
  const [wicketExtra, setWicketExtra] = useState<'none' | 'wide' | 'no_ball'>('none');
  const [lockedPlayers, setLockedPlayers] = useState<string[]>([]);
  const [playerEditTarget, setPlayerEditTarget] = useState<'striker' | 'non_striker' | 'bowler' | null>(null);
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [extraType, setExtraType] = useState<ExtraType>('none');
  const [freeHitActive, setFreeHitActive] = useState(false);
  const [shotZone, setShotZone] = useState<string | null>(null);
  const [consecutiveWickets, setConsecutiveWickets] = useState(0);
  const [umpireReview, setUmpireReview] = useState(false);
  const [deliveryTag, setDeliveryTag] = useState<'Yorker' | 'Bouncer' | 'Slower' | 'Overthrow' | null>(null);
  const [lastActionMessage, setLastActionMessage] = useState<string>('Console ready for scoring');

  // Load initialized match data from local storage only if newer than server snapshot
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(`cricketmitra_match_${initialSnapshot.match_id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            parsed &&
            parsed.batting_team_name &&
            (!initialSnapshot.last_updated ||
              new Date(parsed.last_updated || 0).getTime() >
                new Date(initialSnapshot.last_updated).getTime())
          ) {
            setSnapshot(parsed);
            setHistory([parsed]);
          }
        }
      } catch (e) {}
      try {
        const xiRaw = localStorage.getItem('cricketmitra_locked_xi');
        if (xiRaw) {
          const xiParsed = JSON.parse(xiRaw);
          if (Array.isArray(xiParsed?.players)) {
            setLockedPlayers(xiParsed.players);
          }
        }
      } catch {
        // ignore
      }
    }
  }, [initialSnapshot.match_id, initialSnapshot.last_updated]);

  // Real-time browser Online/Offline listener + auto-flush queued balls
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    const handleOnline = () => {
      setIsOnline(true);
      setPendingSyncCount((prev) => {
        if (prev > 0) {
          updateScoreSnapshot(snapshot.match_id, snapshot);
          setLastActionMessage(`✅ Back Online! Synced ${prev} queued ball(s) to cloud.`);
        }
        return 0;
      });
    };
    const handleOffline = () => {
      setIsOnline(false);
      setLastActionMessage('🟡 Offline Mode — Balls are saved locally & queued for sync.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [snapshot]);

  // Submit scoring delivery
  const handleScoreBall = (runsBat: number, isWicket = false, overrideExtra?: ExtraType) => {
    const activeExtra = overrideExtra ?? extraType;
    const isLegal = activeExtra !== 'wide' && activeExtra !== 'no_ball' && activeExtra !== 'penalty';
    const isByeOrLegBye = activeExtra === 'bye' || activeExtra === 'leg_bye';
    const isExtraOnly = isByeOrLegBye || activeExtra === 'wide' || activeExtra === 'penalty';
    // Wides and no-balls already carry an automatic +1 penalty inside
    // applyBallEvent, so `extra_runs` must only hold the additional runs.
    // For a no-ball the batter's runs live in `runs_bat`; for byes/leg-byes
    // and wides they live in `extra_runs`.
    const extraRunsForEvent =
      activeExtra === 'none' || activeExtra === 'no_ball' ? 0 : runsBat;
    const eventId = `evt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const event: BallEventInput = {
      id: eventId,
      match_id: snapshot.match_id,
      innings: snapshot.current_innings,
      over_number: Math.floor(snapshot.legal_balls / 6),
      ball_number_in_over: (snapshot.legal_balls % 6) + 1,
      bowler_id: snapshot.current_bowler.player_id,
      striker_id: snapshot.current_striker.player_id,
      non_striker_id: snapshot.current_non_striker.player_id,
      runs_bat: isExtraOnly ? 0 : runsBat,
      extra_type: activeExtra,
      extra_runs: extraRunsForEvent,
      is_wicket: isWicket,
      dismissal_type: isWicket ? selectedDismissal : undefined,
      dismissed_player_id: isWicket ? snapshot.current_striker.player_id : undefined,
      is_legal_delivery: isLegal,
      timestamp: new Date().toISOString(),
      idempotency_key: `idemp-${eventId}`,
    };

    const result = applyBallEvent(snapshot, event);

    // Save snapshot state
    const nextState =
      isWicket && incomingBatterName.trim()
        ? {
            ...result.nextState,
            current_striker: {
              ...result.nextState.current_striker,
              player_id: `p-in-${Date.now()}`,
              player_name: incomingBatterName.trim(),
              runs: 0,
              balls: 0,
              fours: 0,
              sixes: 0,
              strike_rate: 0,
            },
          }
        : result.nextState;

    setHistory((prev) => [...prev, snapshot]);
    setSnapshot(nextState);
    updateScoreSnapshot(snapshot.match_id, nextState);

    // Reset extras selection
    setExtraType('none');
    if (activeExtra === 'no_ball') {
      setFreeHitActive(true);
    } else if (isLegal) {
      setFreeHitActive(false);
    }
    setConsecutiveWickets((prev) => (isWicket ? prev + 1 : 0));
    setDeliveryTag(null);
    setShowWicketModal(false);
    if (isWicket) {
      setIncomingBatterName('');
    }
    if (isWicket && fielderName.trim() && ['caught', 'stumped', 'run_out'].includes(selectedDismissal)) {
      setLastActionMessage(
        `WICKET! ${snapshot.current_striker.player_name} ${selectedDismissal.replace('_', ' ')} (${fielderName.trim()})`
      );
      setFielderName('');
    }

    if (result.isMatchComplete && result.winMessage) {
      setLastActionMessage(`🏆 Match Finished: ${result.winMessage} — Auto-updating Standings...`);
      const battingWon =
        nextState.target_runs !== undefined && nextState.total_runs >= nextState.target_runs;
      const winnerId = battingWon ? nextState.batting_team_id : nextState.bowling_team_id;
      const loserId = battingWon ? nextState.bowling_team_id : nextState.batting_team_id;
      const firstInningsRuns = nextState.target_runs ? nextState.target_runs - 1 : 0;
      completeMatchAndStandingsInDb({
        matchId: nextState.match_id,
        winnerTeamId: winnerId,
        loserTeamId: loserId,
        winMargin: result.winMessage,
        winnerRuns: battingWon ? nextState.total_runs : firstInningsRuns,
        winnerOversDecimal: battingWon ? Math.max(0.1, nextState.legal_balls / 6) : nextState.max_overs,
        loserRuns: battingWon ? firstInningsRuns : nextState.total_runs,
        loserOversDecimal: battingWon ? nextState.max_overs : Math.max(0.1, nextState.legal_balls / 6),
        playerUpdates: [
          {
            playerName: nextState.current_striker.player_name,
            runs: nextState.current_striker.runs,
            balls: nextState.current_striker.balls,
          },
          {
            playerName: nextState.current_non_striker.player_name,
            runs: nextState.current_non_striker.runs,
            balls: nextState.current_non_striker.balls,
          },
          {
            playerName: nextState.current_bowler.player_name,
            wickets: nextState.current_bowler.wickets,
          },
        ],
      }).catch(() => {});
    } else if (result.isOverComplete) {
      setLastActionMessage('🔔 Over Completed! Please select the next bowler.');
      setPlayerEditTarget('bowler');
      setPlayerNameInput('');
    } else if (isWicket && !incomingBatterName.trim()) {
      setLastActionMessage(`☝️ Wicket! ${result.commentary} — Please enter next batter.`);
      setPlayerEditTarget('striker');
      setPlayerNameInput('');
    } else {
      setLastActionMessage(`Ball Recorded: ${result.commentary}`);
    }

    setBallAuditLog((prev) => [`${nextState.overs_formatted} ov: ${result.commentary}`, ...prev].slice(0, 6));

    if (!isOnline) {
      setPendingSyncCount((c) => c + 1);
    }
  };

  // Undo Last Ball (with confirmation & audit log)
  const handleUndo = () => {
    if (history.length <= 1) return;
    if (typeof window !== 'undefined' && !window.confirm('Undo the last recorded ball? This will revert the score and update the live scorecard.')) {
      return;
    }
    const previousSnapshot: MatchScoreSnapshot = {
      ...history[history.length - 1],
      last_updated: new Date().toISOString(),
    };
    setHistory((prev) => prev.slice(0, -1));
    setSnapshot(previousSnapshot);
    updateScoreSnapshot(snapshot.match_id, previousSnapshot);
    setBallAuditLog((prev) => [`↩️ UNDO applied at ${previousSnapshot.overs_formatted} ov`, ...prev].slice(0, 6));
    setLastActionMessage('Last ball reverted successfully (Undo)');
  };

  const handleManualSyncNow = async () => {
    setSyncingNow(true);
    await updateScoreSnapshot(snapshot.match_id, snapshot);
    setSyncingNow(false);
    setIsOnline(true);
    setPendingSyncCount(0);
    setLastActionMessage('✅ Live scorecard synced to Supabase!');
  };

  // Swap striker and non-striker manually
  const handleManualStrikeSwap = () => {
    const swappedState: MatchScoreSnapshot = {
      ...snapshot,
      current_striker: snapshot.current_non_striker,
      current_non_striker: snapshot.current_striker,
      last_updated: new Date().toISOString(),
    };
    setHistory((prev) => [...prev, snapshot]);
    setSnapshot(swappedState);
    updateScoreSnapshot(snapshot.match_id, swappedState);
    setLastActionMessage('Strike swapped manually between batsmen');
  };

  const [session, setSession] = useState<UserSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    setSession(getCurrentSession());
    setAuthChecked(true);
  }, []);

  if (!authChecked) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-white rounded-3xl border border-slate-200 shadow-sm text-center text-sm text-slate-500 font-semibold">
        Verifying scorer session...
      </div>
    );
  }

  if (!session || (session.role !== 'scorer' && session.role !== 'admin')) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-white rounded-3xl border border-red-200 shadow-xl text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-100 shadow-inner">
          <ShieldAlert size={32} />
        </div>
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-red-100 text-red-900 border border-red-200">
            Access Restricted
          </span>
          <h2 className="text-xl font-black text-[#102D24] mt-2">
            Match Scorer ID Required
          </h2>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            Ball-by-ball live scoring and match control are reserved exclusively for the designated ground scorer or platform admin.
          </p>
        </div>

        {session ? (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
            Current Login: <strong>{session.name}</strong> (Role: <span className="uppercase text-amber-700 font-bold">{session.role}</span>)
          </div>
        ) : (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
            Aap abhi match scorer account se signed in nahi hain.
          </div>
        )}

        <div className="space-y-2 pt-2">
          <Link
            href="/login?role=scorer"
            className="w-full bg-[#102D24] hover:bg-emerald-950 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow transition-all cursor-pointer"
          >
            <LogIn size={14} />
            <span>Sign In with Official Scorer ID</span>
          </Link>
          <Link
            href={`/match/${snapshot.match_id}`}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>View Public Match Scorecard</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-6 select-none font-sans">
      {/* Top Status Bar: Outdoor High-Contrast Readability */}
      <div className="bg-[#102D24] text-white rounded-2xl p-4 sm:p-6 shadow-xl mb-4 border-2 border-[#16A36A]">
        {/* Connection & Match Header */}
        <div className="flex items-center justify-between border-b border-emerald-800 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-extrabold text-sm sm:text-base tracking-wide text-amber-300">
              {snapshot.batting_team_name}
            </span>
            <span className="text-xs text-emerald-300">vs {snapshot.bowling_team_name}</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/match/${snapshot.match_id}/overlay?transparent=1`;
                navigator.clipboard?.writeText(url);
                setCopiedOverlay(true);
                setTimeout(() => setCopiedOverlay(false), 2500);
              }}
              className="flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30 transition-colors cursor-pointer"
              title="Copy OBS / PRISM Live Studio YouTube Overlay URL"
            >
              {copiedOverlay ? <Check size={13} /> : <Tv size={13} />}
              <span>{copiedOverlay ? 'Overlay URL Copied!' : 'YouTube Overlay'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStreamGuide(true)}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border bg-white/10 text-emerald-100 border-white/20 hover:bg-white/20 transition-colors cursor-pointer"
              title="How to stream live on YouTube with bottom score"
            >
              <HelpCircle size={13} />
              <span>How to Stream?</span>
            </button>

            <button
              type="button"
              onClick={() => setShowYouTubeModal(true)}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border bg-red-600/80 text-white border-red-400/50 hover:bg-red-600 transition-colors cursor-pointer"
            >
              <Youtube size={13} />
              <span>Attach Live Video</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTossModal(true)}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border bg-emerald-900/80 text-amber-300 border-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              <Coins size={13} />
              <span>Toss</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDlsModal(true)}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border bg-blue-900/80 text-blue-200 border-blue-700 hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <CloudRain size={13} />
              <span>DLS / Super Over</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMvpModal(true)}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border bg-amber-900/80 text-amber-200 border-amber-700 hover:bg-amber-800 transition-colors cursor-pointer"
            >
              <Award size={13} />
              <span>MOTM</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const msg = encodeURIComponent(
                  `🏏 *LIVE SCORE — ${snapshot.batting_team_name} vs ${snapshot.bowling_team_name}*\n` +
                    `Score: *${snapshot.total_runs}/${snapshot.total_wickets}* (${snapshot.overs_formatted}/${snapshot.max_overs} ov) • CRR: ${snapshot.current_run_rate}\n` +
                    `★ ${snapshot.current_striker.player_name}: ${snapshot.current_striker.runs} (${snapshot.current_striker.balls})\n` +
                    `${snapshot.current_non_striker.player_name}: ${snapshot.current_non_striker.runs} (${snapshot.current_non_striker.balls})\n` +
                    `🎳 ${snapshot.current_bowler.player_name}: ${snapshot.current_bowler.wickets}-${snapshot.current_bowler.runs_conceded}\n` +
                    `Last 6: ${snapshot.recent_balls.slice(-6).join(' • ') || '-'}\n\n` +
                    `Live Scorecard: ${window.location.origin}/match/${snapshot.match_id}`
                );
                window.open(`https://wa.me/?text=${msg}`, '_blank');
              }}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border bg-emerald-800/80 text-emerald-100 border-emerald-600 hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <Share2 size={13} />
              <span>WhatsApp Update</span>
            </button>

            <button
              onClick={() => setIsOnline(!isOnline)}
              className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${
                isOnline
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                  : 'bg-red-950 text-red-300 border-red-700'
              }`}
            >
              {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{isOnline ? 'Online Sync' : 'Offline Mode (SQLite)'}</span>
            </button>

            <button
              type="button"
              onClick={handleManualSyncNow}
              disabled={syncingNow}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <RefreshCw size={12} className={syncingNow ? 'animate-spin' : ''} />
              <span>{pendingSyncCount > 0 ? `Sync Now (${pendingSyncCount})` : 'Sync Now'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const backupPayload = {
                  exportedAt: new Date().toISOString(),
                  matchId: snapshot.match_id,
                  snapshot,
                  historyCount: history.length,
                  history,
                };
                const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `cricketmitra-match-${snapshot.match_id}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setLastActionMessage(`💾 Match JSON backup exported (${new Date().toLocaleTimeString('en-IN')})`);
              }}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-emerald-100 border border-white/20 cursor-pointer"
              title="Download offline JSON backup of this match"
            >
              <Download size={12} />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {/* Big Giant Score Numbers for Bright Sun Readability */}
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <div className="text-5xl sm:text-7xl font-black text-[#F4B942] tracking-tighter">
              {snapshot.total_runs}/{snapshot.total_wickets}
            </div>
            <div className="text-xl sm:text-3xl font-extrabold text-emerald-100">
              ({snapshot.overs_formatted} <span className="text-sm sm:text-lg font-normal text-emerald-300">/ {snapshot.max_overs} ov</span>)
            </div>
          </div>

          {/* CRR & RRR Stats */}
          <div className="text-right sm:text-right text-xs sm:text-sm font-semibold text-emerald-200">
            <div>CRR: <strong className="text-white text-base">{snapshot.current_run_rate}</strong></div>
            {snapshot.runs_needed !== undefined && snapshot.balls_remaining !== undefined && (
              <div className="text-amber-300">
                Need: <strong>{snapshot.runs_needed}</strong> runs ({snapshot.balls_remaining} balls)
              </div>
            )}
          </div>
        </div>

        {/* Action message ticker */}
        <div className="mt-3 pt-2 border-t border-emerald-800/70 text-xs text-emerald-200 flex items-center justify-between">
          <span className="truncate">{lastActionMessage}</span>
          <button
            onClick={handleUndo}
            disabled={history.length <= 1}
            className="flex items-center gap-1 text-xs bg-emerald-900/80 hover:bg-emerald-800 disabled:opacity-40 text-amber-300 font-bold px-2.5 py-1 rounded-lg border border-emerald-700/60"
          >
            <RotateCcw size={12} />
            <span>Undo Ball</span>
          </button>
        </div>
      </div>

      {/* Players on Crease Control Box */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        {/* Batsmen */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase mb-2">
              <span>Batsmen at Crease</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleManualStrikeSwap}
                  className="flex items-center gap-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-semibold"
                >
                  <Users size={12} />
                  <span>Swap Strike</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!confirm(`Start 2nd Innings? Target will be ${snapshot.total_runs + 1} runs.`)) return;
                    setSnapshot((prev) => ({
                      ...prev,
                      current_innings: 2,
                      target_runs: prev.total_runs + 1,
                      batting_team_id: prev.bowling_team_id,
                      batting_team_name: prev.bowling_team_name,
                      bowling_team_id: prev.batting_team_id,
                      bowling_team_name: prev.batting_team_name,
                      total_runs: 0,
                      total_wickets: 0,
                      legal_balls: 0,
                      overs_formatted: '0.0',
                      recent_balls: [],
                    }));
                    setLastActionMessage(`2nd Innings Started! Target: ${snapshot.total_runs + 1}`);
                    setPlayerEditTarget('striker');
                    setPlayerNameInput('');
                  }}
                  className="text-[11px] bg-amber-100 hover:bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-bold cursor-pointer"
                >
                  2nd Innings
                </button>
                <button
                  onClick={async () => {
                    if (!confirm('Finish this match and auto-update Tournament Points Table & NRR?')) return;
                    const battingWon =
                      snapshot.target_runs !== undefined && snapshot.total_runs >= snapshot.target_runs;
                    const winnerId = battingWon ? snapshot.batting_team_id : snapshot.bowling_team_id;
                    const loserId = battingWon ? snapshot.bowling_team_id : snapshot.batting_team_id;
                    const firstInningsRuns = snapshot.target_runs ? snapshot.target_runs - 1 : 0;
                    const ok = await completeMatchAndStandingsInDb({
                      matchId: snapshot.match_id,
                      winnerTeamId: winnerId,
                      loserTeamId: loserId,
                      winMargin: battingWon
                        ? `${snapshot.batting_team_name} won`
                        : `${snapshot.bowling_team_name} won`,
                      winnerRuns: battingWon ? snapshot.total_runs : firstInningsRuns,
                      winnerOversDecimal: battingWon
                        ? Math.max(0.1, snapshot.legal_balls / 6)
                        : snapshot.max_overs,
                      loserRuns: battingWon ? firstInningsRuns : snapshot.total_runs,
                      loserOversDecimal: battingWon
                        ? snapshot.max_overs
                        : Math.max(0.1, snapshot.legal_balls / 6),
                    });
                    alert(ok ? 'Match completed & Points Table/NRR updated!' : 'Match marked completed locally.');
                  }}
                  className="flex items-center gap-1 text-[11px] bg-[#16A36A] hover:bg-emerald-700 text-white px-2.5 py-0.5 rounded font-bold"
                >
                  <span>Finish Match</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!confirm('Start 6-Ball Super Over (Tie-Breaker, max 2 wickets)?')) return;
                    setSnapshot((prev) => ({
                      ...prev,
                      max_overs: 1,
                      total_runs: 0,
                      total_wickets: 0,
                      legal_balls: 0,
                      overs_formatted: '0.0',
                      recent_balls: [],
                    }));
                    setLastActionMessage('🔥 SUPER OVER STARTED (1 Over, Max 2 Wickets)');
                  }}
                  className="text-[11px] bg-purple-100 hover:bg-purple-200 text-purple-900 px-2 py-0.5 rounded font-bold cursor-pointer"
                >
                  Super Over
                </button>
              </div>
            </div>

            {/* Striker */}
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-2.5 mb-2 flex justify-between items-center">
              <div>
                <span className="text-xs font-black text-emerald-800 block tabular-nums">
                  ★ Striker: {snapshot.current_striker.player_name} <span className="text-[10px] font-bold text-emerald-600">(RHB)</span>
                  {snapshot.current_striker.runs >= 100 ? (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-300 text-amber-950 text-[10px]">💯 100!</span>
                  ) : snapshot.current_striker.runs >= 50 ? (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px]">🎉 50!</span>
                  ) : null}
                </span>
                <span className="text-[11px] text-emerald-600">
                  {snapshot.current_striker.runs} runs ({snapshot.current_striker.balls} balls) • 4s: {snapshot.current_striker.fours} • 6s: {snapshot.current_striker.sixes}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-emerald-900">
                  SR: {snapshot.current_striker.strike_rate}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPlayerEditTarget('striker');
                    setPlayerNameInput(snapshot.current_striker.player_name);
                  }}
                  className="text-[10px] font-black px-2 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>

            {/* Non-Striker */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex justify-between items-center">
              <div>
                <span className="text-xs font-bold text-slate-700 block">
                  Non-Striker: {snapshot.current_non_striker.player_name}
                </span>
                <span className="text-[11px] text-slate-500">
                  {snapshot.current_non_striker.runs} runs ({snapshot.current_non_striker.balls} balls)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  SR: {snapshot.current_non_striker.strike_rate}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPlayerEditTarget('non_striker');
                    setPlayerNameInput(snapshot.current_non_striker.player_name);
                  }}
                  className="text-[10px] font-black px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bowler & Over Stats */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase mb-2">
              Current Bowler
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 mb-3 flex justify-between items-center">
              <div>
                <span className="text-sm font-black text-amber-950 block">
                  {snapshot.current_bowler.player_name}
                </span>
                <span className="text-xs text-amber-800">
                  {snapshot.current_bowler.overs_formatted} ov • {snapshot.current_bowler.maidens} maidens • {snapshot.current_bowler.runs_conceded} runs • {snapshot.current_bowler.wickets} wkts
                  {snapshot.current_bowler.maidens > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-black text-[10px]">
                      MAIDEN (+15 MVP)
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-900">
                  Eco: {snapshot.current_bowler.economy}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPlayerEditTarget('bowler');
                    setPlayerNameInput(snapshot.current_bowler.player_name);
                  }}
                  className="text-[10px] font-black px-2 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-600 flex items-center justify-between">
              <span>Partnership: <strong>{snapshot.partnership.runs} runs</strong> ({snapshot.partnership.balls} balls)</span>
              <div className="flex items-center gap-2">
                {Math.floor(snapshot.legal_balls / 6) < 3 && (
                  <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-black text-[10px]">
                    POWERPLAY (Ov 1-3)
                  </span>
                )}
                <span>Max Overs: <strong>{snapshot.max_overs}</strong></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {freeHitActive && (
        <div className="mb-3 bg-gradient-to-r from-red-600 to-amber-500 text-white px-4 py-2 rounded-2xl text-xs font-black flex items-center justify-between shadow-sm">
          <span>🔥 FREE HIT ACTIVE — Bowler Cannot Dismiss via Bowled / Caught / LBW!</span>
          <button
            type="button"
            onClick={() => setFreeHitActive(false)}
            className="text-[10px] bg-black/25 px-2 py-0.5 rounded cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {consecutiveWickets >= 2 && (
        <div className="mb-3 bg-purple-700 text-white px-4 py-2 rounded-2xl text-xs font-black flex items-center justify-between shadow-sm animate-pulse">
          <span>🔥 HAT-TRICK BALL! {snapshot.current_bowler.player_name} on 2 in 2!</span>
        </div>
      )}

      {umpireReview && (
        <div className="mb-3 bg-amber-500 text-slate-950 px-4 py-2 rounded-2xl text-xs font-black flex items-center justify-between">
          <span>📺 UMPIRE REVIEW IN PROGRESS (Play Paused)</span>
          <button type="button" onClick={() => setUmpireReview(false)} className="text-[10px] bg-black/20 px-2 py-0.5 rounded cursor-pointer">
            Resume
          </button>
        </div>
      )}

      {snapshot.target_runs !== undefined && snapshot.max_overs * 6 - snapshot.legal_balls <= 12 && snapshot.target_runs > snapshot.total_runs && (
        <div className="mb-3 bg-[#102D24] text-[#F4B942] px-4 py-2 rounded-2xl text-xs font-black">
          ⚡ LAST-OVER THRILLER: Need {snapshot.target_runs - snapshot.total_runs} off {Math.max(0, snapshot.max_overs * 6 - snapshot.legal_balls)} balls
        </div>
      )}

      {/* Extras Selector Mode Bar */}
      <div className="bg-slate-100 rounded-2xl p-2 mb-3 flex flex-wrap items-center justify-around gap-1 border border-slate-300">
        <span className="text-xs font-bold text-slate-500 px-2">Extras:</span>
        {(['none', 'wide', 'no_ball', 'bye', 'leg_bye'] as ExtraType[]).map((t) => (
          <button
            key={t}
            onClick={() => setExtraType(t)}
            className={`flex-1 min-w-[70px] py-2 text-xs font-bold rounded-xl transition-all ${
              extraType === t
                ? 'bg-[#102D24] text-white shadow'
                : 'bg-white text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t === 'none'
              ? 'Normal'
              : t === 'wide'
              ? 'Wide (+1)'
              : t === 'no_ball'
              ? 'No-Ball (+1)'
              : t === 'bye'
              ? 'Bye'
              : 'Leg Bye'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleScoreBall(5, false, 'penalty')}
          className="px-3 py-2 rounded-xl text-xs font-black bg-amber-100 hover:bg-amber-200 text-amber-900 cursor-pointer"
        >
          +5 Pen
        </button>
        <button
          type="button"
          onClick={() => setLastActionMessage('Dead Ball recorded (0 runs, 0 balls counted)')}
          className="px-3 py-2 rounded-xl text-xs font-black bg-white border border-slate-300 text-slate-700 cursor-pointer"
        >
          Dead Ball
        </button>
      </div>

      {/* Optional Shot-Zone Picker for 4s & 6s */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="font-bold text-slate-500">Shot Zone (4s/6s):</span>
        {['Cover', 'Long On', 'Mid-Wicket', 'Fine Leg', 'Point'].map((z) => (
          <button
            key={z}
            type="button"
            onClick={() => {
              setShotZone(z);
              setLastActionMessage(`Shot Zone tagged: ${z}`);
            }}
            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
              shotZone === z ? 'bg-[#16A36A] text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {z}
          </button>
        ))}
        {(['Yorker', 'Bouncer', 'Slower', 'Overthrow'] as const).map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => {
              setDeliveryTag(tag);
              setLastActionMessage(`Delivery tagged: ${tag}`);
            }}
            className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
              deliveryTag === tag ? 'bg-[#102D24] text-[#F4B942]' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {tag}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setUmpireReview((p) => !p)}
          className="px-2.5 py-1 rounded-lg font-bold bg-amber-100 text-amber-900 cursor-pointer"
        >
          Umpire Review
        </button>
      </div>

      {/* Giant Fast Scoring Touch Buttons */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-4 mb-4">
        {/* Dot ball */}
        <button
          onClick={() => handleScoreBall(0)}
          className="h-20 sm:h-24 bg-white border-2 border-slate-300 hover:border-slate-500 active:scale-95 rounded-2xl flex flex-col items-center justify-center font-black text-2xl sm:text-3xl text-slate-800 shadow-sm"
        >
          <span>0</span>
          <span className="text-[10px] sm:text-xs font-semibold text-slate-500">Dot Ball</span>
        </button>

        {/* 1 Run */}
        <button
          onClick={() => handleScoreBall(1)}
          className="h-20 sm:h-24 bg-white border-2 border-[#16A36A] hover:bg-emerald-50 active:scale-95 rounded-2xl flex flex-col items-center justify-center font-black text-2xl sm:text-3xl text-[#16A36A] shadow-sm"
        >
          <span>1</span>
          <span className="text-[10px] sm:text-xs font-semibold text-slate-600">Single</span>
        </button>

        {/* 2 Runs */}
        <button
          onClick={() => handleScoreBall(2)}
          className="h-20 sm:h-24 bg-white border-2 border-slate-300 hover:bg-slate-50 active:scale-95 rounded-2xl flex flex-col items-center justify-center font-black text-2xl sm:text-3xl text-slate-800 shadow-sm"
        >
          <span>2</span>
          <span className="text-[10px] sm:text-xs font-semibold text-slate-500">Double</span>
        </button>

        {/* 3 Runs */}
        <button
          onClick={() => handleScoreBall(3)}
          className="h-20 sm:h-24 bg-white border-2 border-slate-300 hover:bg-slate-50 active:scale-95 rounded-2xl flex flex-col items-center justify-center font-black text-2xl sm:text-3xl text-slate-800 shadow-sm"
        >
          <span>3</span>
          <span className="text-[10px] sm:text-xs font-semibold text-slate-500">Three</span>
        </button>

        {/* Four (4) */}
        <button
          onClick={() => handleScoreBall(4)}
          className="h-20 sm:h-24 bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-2xl flex flex-col items-center justify-center font-black text-3xl sm:text-4xl text-white shadow-md col-span-1"
        >
          <span>4</span>
          <span className="text-[11px] sm:text-xs font-bold text-blue-100">FOUR</span>
        </button>

        {/* Six (6) */}
        <button
          onClick={() => handleScoreBall(6)}
          className="h-20 sm:h-24 bg-purple-700 hover:bg-purple-800 active:scale-95 rounded-2xl flex flex-col items-center justify-center font-black text-3xl sm:text-4xl text-white shadow-md col-span-1"
        >
          <span>6</span>
          <span className="text-[11px] sm:text-xs font-bold text-purple-200">SIX</span>
        </button>

        {/* WICKET */}
        <button
          onClick={() => setShowWicketModal(true)}
          className="h-20 sm:h-24 bg-red-600 hover:bg-red-700 active:scale-95 rounded-2xl flex flex-col items-center justify-center font-black text-2xl sm:text-3xl text-white shadow-md col-span-1 sm:col-span-2"
        >
          <span>WICKET!</span>
          <span className="text-[11px] sm:text-xs font-bold text-red-100">Out Delivery</span>
        </button>
      </div>

      {/* Recent Balls Reel display */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-500">Recent Deliveries:</span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {snapshot.recent_balls.map((b, i) => (
            <span
              key={i}
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
                b.includes('W')
                  ? 'bg-red-600 text-white'
                  : b === '6'
                  ? 'bg-purple-600 text-white'
                  : b === '4'
                  ? 'bg-blue-600 text-white'
                  : b.includes('wd') || b.includes('nb')
                  ? 'bg-amber-100 text-amber-900 border border-amber-400'
                  : 'bg-slate-100 text-slate-800 border border-slate-200'
              }`}
            >
              {b}
            </span>
          ))}
        </div>
      </div>

      {/* Wicket Dismissal Selection Modal */}
      {showWicketModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-red-600">Select Dismissal Type</h3>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  'bowled',
                  'caught',
                  'lbw',
                  'run_out',
                  'stumped',
                  'hit_wicket',
                ] as DismissalType[]
              ).map((type) => (
                <button
                  key={type}
                  onClick={() => setSelectedDismissal(type)}
                  className={`py-2 px-3 text-xs font-bold rounded-xl border text-center uppercase ${
                    selectedDismissal === type
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {type.replace('_', ' ')}
                </button>
              ))}
            </div>

            {(selectedDismissal === 'caught' || selectedDismissal === 'stumped' || selectedDismissal === 'run_out') && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 block">
                  {selectedDismissal === 'caught'
                    ? 'Caught By (Fielder Name)'
                    : selectedDismissal === 'stumped'
                    ? 'Stumped By (Wicketkeeper Name)'
                    : 'Run Out By (Fielder Name)'}
                </label>
                <input
                  type="text"
                  value={fielderName}
                  onChange={(e) => setFielderName(e.target.value)}
                  placeholder="Enter fielder / keeper name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                Next Incoming Batter (New Striker)
              </label>
              <input
                type="text"
                value={incomingBatterName}
                onChange={(e) => setIncomingBatterName(e.target.value)}
                placeholder="Enter new batsman name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
              {lockedPlayers.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {lockedPlayers.slice(0, 6).map((lp) => (
                    <button
                      key={lp}
                      type="button"
                      onClick={() => setIncomingBatterName(lp)}
                      className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer"
                    >
                      {lp}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="font-bold text-slate-600">Extra on Wicket Ball:</span>
              <div className="flex gap-1">
                {(['none', 'wide', 'no_ball'] as const).map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setWicketExtra(ex)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer ${
                      wicketExtra === ex ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {ex === 'none' ? 'Legal' : ex.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowWicketModal(false)}
                className="py-2 px-3 text-xs font-bold bg-slate-100 text-slate-700 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextName = incomingBatterName.trim() || 'New Batter';
                  setSnapshot((prev) => ({
                    ...prev,
                    current_striker: {
                      ...prev.current_striker,
                      player_id: `p-ret-${Date.now()}`,
                      player_name: nextName,
                      runs: 0,
                      balls: 0,
                      fours: 0,
                      sixes: 0,
                      strike_rate: 0,
                    },
                  }));
                  setLastActionMessage(`${snapshot.current_striker.player_name} Retired Hurt • New Striker: ${nextName}`);
                  setIncomingBatterName('');
                  setShowWicketModal(false);
                }}
                className="py-2 px-3 text-xs font-bold bg-amber-100 text-amber-900 rounded-xl cursor-pointer"
              >
                Retired Hurt
              </button>
              <button
                onClick={() => {
                  const extraToUse = wicketExtra;
                  setWicketExtra('none');
                  handleScoreBall(0, true, extraToUse);
                }}
                className="flex-1 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl"
              >
                Confirm Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Selector Modal (Striker / Non-Striker / Bowler) */}
      {ballAuditLog.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-3 text-xs space-y-1">
          <div className="font-black text-[#102D24] uppercase tracking-wider text-[10px]">
            Ball-by-Ball Audit Log (Last 6 Actions)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ballAuditLog.map((entry, idx) => (
              <span key={idx} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium text-[11px]">
                {entry}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Broadcast Setup Guide Modal */}
      {showStreamGuide && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-[#102D24]">How to Stream Live on YouTube with Bottom Score</h3>
            <div className="space-y-3 text-xs text-slate-700">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="font-black text-[#102D24]">Option 1: Mobile Phone (PRISM Live Studio — Free)</div>
                <p className="mt-1">1. Open <strong>PRISM Live Studio</strong> on your ground camera phone &amp; link YouTube.</p>
                <p>2. Add <strong>Web Widget</strong> and paste your Transparent Overlay URL.</p>
                <p>3. Place it at the bottom edge &amp; tap Go Live!</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-black text-[#102D24]">Option 2: Laptop (OBS Studio)</div>
                <p className="mt-1">Add <strong>Browser Source</strong> (1920×1080) with the Transparent Overlay URL above your camera feed.</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}/match/${snapshot.match_id}/overlay?transparent=1`);
                    setLastActionMessage('✅ Transparent Live Overlay URL copied!');
                  }}
                  className="bg-[#16A36A] text-white font-bold px-3 py-2 rounded-xl cursor-pointer"
                >
                  Copy Live Bottom Overlay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}/match/${snapshot.match_id}/overlay?transparent=1&mode=break`);
                    setLastActionMessage('✅ Innings Break Overlay URL copied!');
                  }}
                  className="bg-[#102D24] text-white font-bold px-3 py-2 rounded-xl cursor-pointer"
                >
                  Copy Innings Break Overlay
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowStreamGuide(false)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs cursor-pointer"
            >
              Close Guide
            </button>
          </div>
        </div>
      )}

      {/* Attach YouTube Live Video Modal */}
      {showYouTubeModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-[#102D24]">Attach YouTube Live Stream</h3>
            <p className="text-xs text-slate-500">
              Paste your YouTube Live link so fans watching this match on CricketMitra see the live video above the scorecard.
            </p>
            <input
              type="url"
              value={youtubeUrlInput}
              onChange={(e) => setYoutubeUrlInput(e.target.value)}
              placeholder="https://youtube.com/live/..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowYouTubeModal(false)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={youtubeSaving || !youtubeUrlInput.trim()}
                onClick={async () => {
                  setYoutubeSaving(true);
                  if (isSupabaseConfigured && supabase) {
                    await supabase.from('platform_settings').upsert({
                      key: `match_stream_${snapshot.match_id}`,
                      value: { url: youtubeUrlInput.trim(), updated_at: new Date().toISOString() },
                    });
                  }
                  setYoutubeSaving(false);
                  setShowYouTubeModal(false);
                  setLastActionMessage('📺 YouTube Live video attached to match page!');
                }}
                className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                {youtubeSaving ? 'Saving...' : 'Save Live Stream'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Digital Toss Coin Flip Modal */}
      {showTossModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-[#102D24]">Digital Match Toss</h3>
            <div className="text-center py-2">
              <button
                type="button"
                onClick={() => setTossCoinSide(Math.random() < 0.5 ? 'HEADS' : 'TAILS')}
                className="px-6 py-3 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-[#102D24] font-black text-sm shadow-lg active:scale-95 cursor-pointer"
              >
                {tossCoinSide ? `🪙 ${tossCoinSide}! (Tap to Flip Again)` : '🪙 Flip Digital Coin'}
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <label className="block font-bold text-slate-700">Toss Winner</label>
              <div className="grid grid-cols-2 gap-2">
                {[snapshot.batting_team_name, snapshot.bowling_team_name].map((team) => (
                  <button
                    key={team}
                    type="button"
                    onClick={() => setTossWinner(team)}
                    className={`py-2 px-3 rounded-xl font-bold border ${
                      tossWinner === team ? 'bg-emerald-50 border-[#16A36A] text-[#102D24]' : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    {team}
                  </button>
                ))}
              </div>
              <label className="block font-bold text-slate-700 pt-1">Decision</label>
              <div className="grid grid-cols-2 gap-2">
                {(['bat', 'bowl'] as const).map((dec) => (
                  <button
                    key={dec}
                    type="button"
                    onClick={() => setTossDecision(dec)}
                    className={`py-2 px-3 rounded-xl font-bold uppercase border ${
                      tossDecision === dec ? 'bg-[#102D24] text-white border-[#102D24]' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Elected to {dec}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowTossModal(false)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  const summary = `${tossWinner} won the toss and elected to ${tossDecision}`;
                  if (isSupabaseConfigured && supabase) {
                    await supabase.from('platform_settings').upsert({
                      key: `match_toss_${snapshot.match_id}`,
                      value: { summary, coin: tossCoinSide, updated_at: new Date().toISOString() },
                    });
                  }
                  setShowTossModal(false);
                  setLastActionMessage(`🪙 ${summary}`);
                }}
                className="flex-1 py-2.5 bg-[#16A36A] text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Publish Toss to Fans
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DLS & Super Over Modal */}
      {showDlsModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-[#102D24]">Rain DLS &amp; Super Over</h3>
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-2 text-xs">
              <div className="font-black text-blue-900">Quick DLS Target Calculator</div>
              <div className="flex items-center gap-2">
                <span>Overs Lost:</span>
                <input
                  type="number"
                  min={1}
                  max={snapshot.max_overs - 1}
                  value={dlsOversLost}
                  onChange={(e) => setDlsOversLost(e.target.value)}
                  className="w-20 px-2 py-1 rounded-lg border border-blue-300 bg-white font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const lost = Math.max(1, Number(dlsOversLost) || 1);
                    const res = calculateDlsTarget({
                      firstInningsRuns: snapshot.target_runs ? snapshot.target_runs - 1 : snapshot.total_runs,
                      scheduledOvers: snapshot.max_overs,
                      revisedOvers: Math.max(2, snapshot.max_overs - lost),
                      wicketsLost: snapshot.total_wickets,
                    });
                    setDlsTargetPreview(res.revisedTarget);
                  }}
                  className="px-3 py-1 bg-blue-700 text-white font-bold rounded-lg cursor-pointer"
                >
                  Compute
                </button>
              </div>
              {dlsTargetPreview !== null && (
                <div className="font-black text-blue-950">
                  Revised Target: {dlsTargetPreview} runs (in {Math.max(2, snapshot.max_overs - (Number(dlsOversLost) || 1))} ov)
                </div>
              )}
            </div>
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs">
              <div className="font-black text-amber-900 flex items-center gap-1">
                <Flame size={14} />
                <span>Tie-Breaker Super Over</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const cfg = createSuperOverConfig(
                    snapshot.batting_team_name,
                    snapshot.bowling_team_name
                  );
                  const superSnap: MatchScoreSnapshot = {
                    ...snapshot,
                    max_overs: cfg.overs,
                    total_runs: 0,
                    total_wickets: 0,
                    legal_balls: 0,
                    overs_formatted: '0.0',
                    recent_balls: [],
                    target_runs: undefined,
                    last_updated: new Date().toISOString(),
                  };
                  setHistory((prev) => [...prev, snapshot]);
                  setSnapshot(superSnap);
                  updateScoreSnapshot(snapshot.match_id, superSnap);
                  setShowDlsModal(false);
                  setLastActionMessage('🔥 Super Over started (1 Over per side)!');
                }}
                className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl cursor-pointer"
              >
                Start Super Over Now
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowDlsModal(false)}
              className="w-full py-2 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Man of the Match Auto-Suggestion Modal */}
      {showMvpModal && (() => {
        const candidates = [
          {
            name: snapshot.current_striker.player_name,
            team: snapshot.batting_team_name,
            mvp: calculatePlayerMVPPoints({
              playerId: snapshot.current_striker.player_id,
              playerName: snapshot.current_striker.player_name,
              teamId: 'bat-team',
              teamName: snapshot.batting_team_name,
              batting: {
                runs: snapshot.current_striker.runs,
                balls: snapshot.current_striker.balls,
                fours: snapshot.current_striker.fours,
                sixes: snapshot.current_striker.sixes,
                isOut: false,
              },
            }),
          },
          {
            name: snapshot.current_non_striker.player_name,
            team: snapshot.batting_team_name,
            mvp: calculatePlayerMVPPoints({
              playerId: snapshot.current_non_striker.player_id,
              playerName: snapshot.current_non_striker.player_name,
              teamId: 'bat-team',
              teamName: snapshot.batting_team_name,
              batting: {
                runs: snapshot.current_non_striker.runs,
                balls: snapshot.current_non_striker.balls,
                fours: snapshot.current_non_striker.fours,
                sixes: snapshot.current_non_striker.sixes,
                isOut: false,
              },
            }),
          },
          {
            name: snapshot.current_bowler.player_name,
            team: snapshot.bowling_team_name,
            mvp: calculatePlayerMVPPoints({
              playerId: snapshot.current_bowler.player_id,
              playerName: snapshot.current_bowler.player_name,
              teamId: 'bowl-team',
              teamName: snapshot.bowling_team_name,
              bowling: {
                overs: Number(snapshot.current_bowler.overs_formatted) || 1,
                maidens: snapshot.current_bowler.maidens,
                runsConceded: snapshot.current_bowler.runs_conceded,
                wickets: snapshot.current_bowler.wickets,
                dotBalls: 0,
              },
            }),
          },
        ].sort((a, b) => b.mvp.totalPoints - a.mvp.totalPoints);

        return (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
              <h3 className="text-lg font-black text-[#102D24]">Man of the Match (MVP Auto-Suggestion)</h3>
              <p className="text-xs text-slate-500">
                Top performers ranked automatically by CricketMitra MVP points. Tap to award Man of the Match:
              </p>
              <div className="space-y-2 text-xs">
                {candidates.map((c, idx) => (
                  <button
                    key={c.name + idx}
                    type="button"
                    onClick={async () => {
                      setSelectedMotm(c.name);
                      if (isSupabaseConfigured && supabase) {
                        await supabase.from('platform_settings').upsert({
                          key: `match_motm_${snapshot.match_id}`,
                          value: { player: c.name, team: c.team, points: c.mvp.totalPoints },
                        });
                      }
                      setShowMvpModal(false);
                      setLastActionMessage(`🏆 Man of the Match Awarded: ${c.name} (${c.mvp.totalPoints} MVP pts)`);
                    }}
                    className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between cursor-pointer ${
                      selectedMotm === c.name ? 'bg-amber-50 border-amber-400' : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    <div>
                      <div className="font-black text-[#102D24]">#{idx + 1} {c.name}</div>
                      <div className="text-[11px] text-slate-500">{c.team} • {c.mvp.highlightText || 'Active Performer'}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#102D24] text-[#F4B942] font-black text-[11px]">
                      {c.mvp.totalPoints} pts
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowMvpModal(false)}
                className="w-full py-2 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs"
              >
                Close
              </button>
            </div>
          </div>
        );
      })()}

      {playerEditTarget && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-[#102D24] capitalize">
              Select {playerEditTarget.replace('_', ' ')}
            </h3>
            <input
              type="text"
              value={playerNameInput}
              onChange={(e) => setPlayerNameInput(e.target.value)}
              placeholder="Enter player name"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
            />
            {lockedPlayers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {lockedPlayers.map((lp) => (
                  <button
                    key={lp}
                    type="button"
                    onClick={() => setPlayerNameInput(lp)}
                    className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer"
                  >
                    {lp}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPlayerEditTarget(null)}
                className="flex-1 py-2 text-xs font-bold bg-slate-100 text-slate-700 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const clean = playerNameInput.trim();
                  if (!clean) return;
                  setSnapshot((prev) => {
                    if (playerEditTarget === 'striker') {
                      return { ...prev, current_striker: { ...prev.current_striker, player_name: clean } };
                    }
                    if (playerEditTarget === 'non_striker') {
                      return { ...prev, current_non_striker: { ...prev.current_non_striker, player_name: clean } };
                    }
                    return { ...prev, current_bowler: { ...prev.current_bowler, player_name: clean } };
                  });
                  setLastActionMessage(`Updated ${playerEditTarget.replace('_', ' ')} to ${clean}`);
                  setPlayerEditTarget(null);
                }}
                className="flex-1 py-2 text-xs font-bold bg-[#16A36A] text-white rounded-xl cursor-pointer"
              >
                Save Player
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
