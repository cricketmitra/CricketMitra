'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  Play,
  Coins,
  Users,
  Shield,
  Clock,
  MapPin,
  CheckCircle2,
  Share2,
  Smartphone,
  ExternalLink,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Award,
  Zap,
  Activity,
  Layers,
  Copy,
  AlertCircle,
} from 'lucide-react';
import { MatchScoreSnapshot } from '@cricketmitra/shared';
import { setMatchSnapshot } from '../lib/supabaseClient';

export interface MatchFixtureData {
  id: string;
  matchNumber: string;
  tournamentName?: string;
  team1: string;
  team2: string;
  date?: string;
  venue?: string;
  overs?: number;
  ballType?: string;
  scorer?: string;
  status: string;
}

interface StartMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  fixture: MatchFixtureData | null;
  approvedTeams?: string[];
  onMatchStarted?: (startedData: {
    fixtureId: string;
    battingTeam: string;
    bowlingTeam: string;
    striker: string;
    nonStriker: string;
    bowler: string;
    tossWinner: string;
    tossDecision: 'bat' | 'bowl';
    overs: number;
    scorer: string;
  }) => void;
}

// Opening players must be entered by the scorer from the actual team sheets.
const TEAM_SQUAD_PRESETS: Record<string, string[]> = {};

export function StartMatchModal({
  isOpen,
  onClose,
  fixture,
  approvedTeams = [],
  onMatchStarted,
}: StartMatchModalProps) {
  // Wizard Steps: 1: Match Settings -> 2: Toss -> 3: Openers -> 4: Launched & Handover
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Match parameters
  const [team1, setTeam1] = useState(fixture?.team1 || approvedTeams[0] || '');
  const [team2, setTeam2] = useState(fixture?.team2 || approvedTeams[1] || '');
  const [overs, setOvers] = useState<number>(fixture?.overs || 12);
  const [ballType, setBallType] = useState(fixture?.ballType || 'Green Heavy Tennis');
  const [venue, setVenue] = useState(fixture?.venue || 'Main Ground');
  const [scorerName, setScorerName] = useState(fixture?.scorer || '');
  const [umpireNames, setUmpireNames] = useState('');

  // Toss state (physical toss must be conducted manually and recorded)
  const [tossWinner, setTossWinner] = useState<string>(team1);
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');
  const [tossRecorded, setTossRecorded] = useState(false);
  const [tossSaving, setTossSaving] = useState(false);

  // Calculated Batting and Bowling teams
  const [battingTeam, setBattingTeam] = useState<string>(team1);
  const [bowlingTeam, setBowlingTeam] = useState<string>(team2);

  // Opening Players
  const [striker, setStriker] = useState<string>('');
  const [nonStriker, setNonStriker] = useState<string>('');
  const [bowler, setBowler] = useState<string>('');

  // Status flags
  const [isLaunched, setIsLaunched] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Sync state when fixture prop changes
  useEffect(() => {
    if (fixture) {
      setTeam1(fixture.team1);
      setTeam2(fixture.team2);
      setTossWinner(fixture.team1);
      setBattingTeam(fixture.team1);
      setBowlingTeam(fixture.team2);
      if (fixture.venue) setVenue(fixture.venue);
      if (fixture.scorer && fixture.scorer !== 'Unassigned') setScorerName(fixture.scorer);
      if (fixture.overs) setOvers(fixture.overs);
      setStep(1);
      setIsLaunched(false);
      setTossRecorded(false);
    }
  }, [fixture]);

  // Recalculate batting & bowling team whenever toss winner or decision changes
  useEffect(() => {
    const otherTeam = tossWinner === team1 ? team2 : team1;
    if (tossDecision === 'bat') {
      setBattingTeam(tossWinner);
      setBowlingTeam(otherTeam);
    } else {
      setBattingTeam(otherTeam);
      setBowlingTeam(tossWinner);
    }
  }, [tossWinner, tossDecision, team1, team2]);

  // Clear openers when teams change; scorer enters names from team sheets.
  useEffect(() => {
    setStriker('');
    setNonStriker('');
    setBowler('');
    setTossRecorded(false);
  }, [battingTeam, bowlingTeam]);

  if (!isOpen) return null;

  const currentMatchId = fixture?.id || '';
  const matchTitle = fixture?.matchNumber || 'Fixture';
  const tournamentName = fixture?.tournamentName || '';
  if (!currentMatchId) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
        <div className="bg-white rounded-2xl p-6 max-w-sm text-center space-y-3">
          <p className="text-sm font-bold text-red-700">Match fixture is missing an ID. Create the fixture in the Android app or dashboard first.</p>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">Close</button>
        </div>
      </div>
    );
  }

  const handleSaveToss = async (): Promise<boolean> => {
    if (!tossWinner || !['bat', 'bowl'].includes(tossDecision)) {
      setErrorText('Select the physical toss winner and their decision.');
      return false;
    }
    setErrorText(null);
    setTossSaving(true);
    try {
      const res = await fetch('/api/scoring', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'record_toss',
          matchId: currentMatchId,
          winnerTeamName: tossWinner,
          decision: tossDecision,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        setErrorText(json?.error || 'Could not save toss. Sign in as the assigned scorer or admin.');
        return false;
      }
      setTossRecorded(true);
      return true;
    } catch {
      setErrorText('Could not save toss due to a network error.');
      return false;
    } finally {
      setTossSaving(false);
    }
  };

  // Launch Match Handler
  const handleLaunchMatch = async () => {
    if (!striker.trim() || !nonStriker.trim() || !bowler.trim()) {
      setErrorText('Please select or enter Striker, Non-Striker, and Opening Bowler.');
      return;
    }
    if (striker.trim().toLowerCase() === nonStriker.trim().toLowerCase()) {
      setErrorText('Striker Batsman and Non-Striker Batsman cannot be the same player.');
      return;
    }
    setErrorText(null);
    if (!tossRecorded) {
      const ok = await handleSaveToss();
      if (!ok) return;
    }

    // Build fresh initial MatchScoreSnapshot at 0/0 (0.0 ov)
    const freshSnapshot: MatchScoreSnapshot = {
      match_id: currentMatchId,
      current_innings: 1,
      batting_team_id: `team-${battingTeam.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      batting_team_name: battingTeam,
      bowling_team_id: `team-${bowlingTeam.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      bowling_team_name: bowlingTeam,
      total_runs: 0,
      total_wickets: 0,
      legal_balls: 0,
      overs_formatted: '0.0',
      max_overs: overs,
      current_run_rate: 0.0,
      current_striker: {
        player_id: `p-${striker.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        player_name: striker.trim(),
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strike_rate: 0.0,
      },
      current_non_striker: {
        player_id: `p-${nonStriker.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        player_name: nonStriker.trim(),
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strike_rate: 0.0,
      },
      current_bowler: {
        player_id: `p-${bowler.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        player_name: bowler.trim(),
        overs_formatted: '0.0',
        legal_balls: 0,
        maidens: 0,
        runs_conceded: 0,
        wickets: 0,
        economy: 0.0,
      },
      partnership: { runs: 0, balls: 0 },
      recent_balls: [],
      status: 'in_progress',
      last_updated: new Date().toISOString(),
    };

    // Persist snapshot through authenticated scoring API (no localStorage authority).
    const saved = await setMatchSnapshot(currentMatchId, freshSnapshot);
    if (!saved) {
      setErrorText('Could not initialize live score on the server. Sign in as the assigned scorer/admin and check the connection.');
      return;
    }

    if (onMatchStarted) {
      onMatchStarted({
        fixtureId: currentMatchId,
        battingTeam,
        bowlingTeam,
        striker: striker.trim(),
        nonStriker: nonStriker.trim(),
        bowler: bowler.trim(),
        tossWinner,
        tossDecision,
        overs,
        scorer: scorerName,
      });
    }

    setIsLaunched(true);
    setStep(4);
  };

  // WhatsApp Scorer Link
  const scorerConsoleUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/scorer/${currentMatchId}`
    : `https://cricketmitra.vercel.app/scorer/${currentMatchId}`;

  const livePublicScoreUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/match/${currentMatchId}`
    : `https://cricketmitra.vercel.app/match/${currentMatchId}`;

  const getScorerWhatsAppText = () => {
    return (
      `🏏 *CRICKET MITRA OFFICIAL SCORER ASSIGNMENT* 🏏\n` +
      `-------------------------------------------\n` +
      `🏆 Tournament: ${tournamentName}\n` +
      `⚔️ Match: ${team1} vs ${team2} (${matchTitle})\n` +
      `📍 Venue: ${venue}\n` +
      `⏱️ Overs: ${overs} Overs per side\n` +
      `👤 Official Scorer: ${scorerName}\n\n` +
      `🪙 *TOSS RESULT:*\n` +
      `${tossWinner} won the toss and chose to *${tossDecision.toUpperCase()} FIRST*.\n` +
      `🏏 Batting: *${battingTeam}* (Openers: ${striker} & ${nonStriker})\n` +
      `🎯 Bowling: *${bowlingTeam}* (Opening Bowler: ${bowler})\n\n` +
      `📱 *SCORER CONSOLE LINK:*\n` +
      `${scorerConsoleUrl}\n\n` +
      `_Note: Confirm the physical toss is recorded before scoring. Connection is required to sync live score._`
    );
  };

  const getMatchAnnouncementText = () => {
    return (
      `🔴 *MATCH IS LIVE! MATCH CHALU HO GAYA HAI!* 🔴\n` +
      `-------------------------------------------\n` +
      `🏆 *${tournamentName}*\n` +
      `⚔️ *${team1} vs ${team2}* (${matchTitle})\n` +
      `📍 Venue: ${venue}\n` +
      `⏱️ Format: ${overs} Overs | Ball: ${ballType}\n\n` +
      `🪙 *Toss Update:*\n` +
      `*${tossWinner}* won the toss and elected to *${tossDecision.toUpperCase()} FIRST*!\n\n` +
      `🏏 *Batting First:* ${battingTeam}\n` +
      `👉 Opening Batsmen: *${striker}* & *${nonStriker}*\n` +
      `🎯 *Opening Bowler:* *${bowler}* (${bowlingTeam})\n\n` +
      `📲 *Follow Live Ball-by-Ball Scorecard on CricketMitra:*\n` +
      `${livePublicScoreUrl}\n\n` +
      `#CricketMitra #GrassrootsCricket #Sarotiya #Godda`
    );
  };

  const copyToClipboard = (text: string, type: 'link' | 'notice') => {
    navigator.clipboard.writeText(text);
    if (type === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } else {
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 flex flex-col">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#102D24] via-[#0f382c] to-[#166534] text-white p-5 sm:p-6 flex items-center justify-between sticky top-0 z-10 border-b border-emerald-900">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-2xl">
              <Play size={22} className="fill-emerald-400 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-black tracking-tight text-white">
                  Start Match Wizard
                </span>
                <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Ground Control
                </span>
              </div>
              <p className="text-xs text-emerald-200">
                {matchTitle} • {team1} vs {team2}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Wizard Step Progress Indicator */}
        <div className="bg-slate-50 px-4 sm:px-6 py-3 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
            <button
              onClick={() => !isLaunched && setStep(1)}
              className={`flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-xl transition-all ${
                step === 1
                  ? 'bg-[#102D24] text-white'
                  : step > 1
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'text-slate-400'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white/20 text-[10px] flex items-center justify-center">1</span>
              <span>Ground & Rules</span>
            </button>
            <ChevronRight size={14} className="text-slate-300" />

            <button
              onClick={() => !isLaunched && setStep(2)}
              className={`flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-xl transition-all ${
                step === 2
                  ? 'bg-[#102D24] text-white'
                  : step > 2
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'text-slate-400'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white/20 text-[10px] flex items-center justify-center">2</span>
              <span>Toss Room</span>
            </button>
            <ChevronRight size={14} className="text-slate-300" />

            <button
              onClick={() => !isLaunched && setStep(3)}
              className={`flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-xl transition-all ${
                step === 3
                  ? 'bg-[#102D24] text-white'
                  : step > 3
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'text-slate-400'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white/20 text-[10px] flex items-center justify-center">3</span>
              <span>Openers</span>
            </button>
            <ChevronRight size={14} className="text-slate-300" />

            <button
              className={`flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-xl transition-all ${
                step === 4
                  ? 'bg-red-600 text-white animate-pulse'
                  : 'text-slate-400'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white/20 text-[10px] flex items-center justify-center">4</span>
              <span>Go Live</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-6 flex-1">
          {errorText && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2 text-xs text-red-800 font-bold animate-shake">
              <AlertCircle size={16} className="text-red-600 flex-shrink-0" />
              <span>{errorText}</span>
            </div>
          )}

          {/* ================= STEP 1: MATCH & GROUND SETTINGS ================= */}
          {step === 1 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <h3 className="text-base font-black text-[#102D24]">Step 1: Ground Conditions & Match Rules</h3>
                <p className="text-xs text-slate-500">Confirm overs, tennis ball type, and ground official before calling captains for toss.</p>
              </div>

              {/* Match Header Card */}
              <div className="bg-[#F4F7F5] rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold text-[#16A36A] uppercase">{tournamentName}</div>
                  <div className="text-base font-black text-[#102D24] mt-0.5">{team1} vs {team2}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                    <MapPin size={13} className="text-emerald-700" />
                    <span>{venue}</span>
                  </div>
                </div>

                <span className="text-xs font-bold px-3 py-1 bg-amber-100 text-amber-900 rounded-full border border-amber-300 self-start sm:self-auto">
                  Ready to Start
                </span>
              </div>

              {/* Approved Teams Selector */}
              {approvedTeams.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Team A (Approved)</label>
                    <select
                      value={team1}
                      onChange={(e) => setTeam1(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white text-[#102D24]"
                    >
                      <option value="">Select Approved Team A</option>
                      {approvedTeams.map((tm) => (
                        <option key={`t1-${tm}`} value={tm}>{tm}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Team B (Approved)</label>
                    <select
                      value={team2}
                      onChange={(e) => setTeam2(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white text-[#102D24]"
                    >
                      <option value="">Select Approved Team B</option>
                      {approvedTeams.map((tm) => (
                        <option key={`t2-${tm}`} value={tm}>{tm}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Overs Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Match Overs per Innings (पारी के कुल ओवर):
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {[8, 10, 12, 16, 20].map((ov) => (
                    <button
                      key={ov}
                      type="button"
                      onClick={() => setOvers(ov)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-all text-center ${
                        overs === ov
                          ? 'bg-[#102D24] text-white border-[#102D24] shadow-sm ring-2 ring-[#16A36A]/30'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {ov} Overs (T{ov})
                    </button>
                  ))}
                </div>
              </div>

              {/* Ball Type & Scorer Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tournament Ball Type:
                  </label>
                  <select
                    value={ballType}
                    onChange={(e) => setBallType(e.target.value)}
                    className="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-[#16A36A] outline-none"
                  >
                    <option value="Green Heavy Tennis">Green Heavy Tennis (Vicky / Sixer)</option>
                    <option value="Red Tennis">Red Tennis (Cosco Super)</option>
                    <option value="White Heavy Tennis">White Heavy Tennis</option>
                    <option value="Leather Ball (156g)">Leather Ball (156g Four-piece)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Designated Ground Scorer:
                  </label>
                  <input
                    type="text"
                    value={scorerName}
                    onChange={(e) => setScorerName(e.target.value)}
                    placeholder="Enter assigned scorer name"
                    className="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-[#16A36A] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Field Umpire(s) Name (Optional — No Login ID Needed)
                  </label>
                  <input
                    type="text"
                    value={umpireNames}
                    onChange={(e) => setUmpireNames(e.target.value)}
                    placeholder="Enter umpire names"
                    className="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-[#16A36A] outline-none"
                  />
                </div>
              </div>

              {/* Navigation button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="bg-[#102D24] hover:bg-[#16A36A] text-white font-black px-6 py-3 rounded-2xl text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-transform active:scale-95"
                >
                  <span>Proceed to Ground Toss</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* ================= STEP 2: TOSS ROOM ================= */}
          {step === 2 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <h3 className="text-base font-black text-[#102D24]">Step 2: Physical Toss (Manual Record)</h3>
                <p className="text-xs text-slate-500">
                  Conduct the coin toss physically on the ground with both captains. The app does not generate random toss outcomes. Enter the actual result below.
                </p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900 font-semibold">
                Physical/manual toss only. Any later correction requires a correction reason and is recorded in the toss audit log.
              </div>

              {/* Toss Winner & Decision Form */}
              <div className="bg-[#F4F7F5] p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      👑 Toss Winner Team:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTossWinner(team1)}
                        className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                          tossWinner === team1
                            ? 'bg-[#102D24] text-white border-[#102D24] ring-2 ring-[#16A36A]/30'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {team1}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTossWinner(team2)}
                        className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                          tossWinner === team2
                            ? 'bg-[#102D24] text-white border-[#102D24] ring-2 ring-[#16A36A]/30'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {team2}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ⚔️ Elected Decision:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTossDecision('bat')}
                        className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                          tossDecision === 'bat'
                            ? 'bg-amber-500 text-slate-950 font-black border-amber-600 ring-2 ring-amber-300'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        🏏 Bat First
                      </button>
                      <button
                        type="button"
                        onClick={() => setTossDecision('bowl')}
                        className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                          tossDecision === 'bowl'
                            ? 'bg-amber-500 text-slate-950 font-black border-amber-600 ring-2 ring-amber-300'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        🎯 Bowl First
                      </button>
                    </div>
                  </div>
                </div>

                {/* Auto Calculated Summary */}
                <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl flex items-center justify-between text-xs">
                  <div>
                    <span className="font-extrabold text-emerald-950">
                      🏏 1st Innings Batting: <strong className="text-[#102D24] font-black">{battingTeam}</strong>
                    </span>
                    <span className="mx-2 text-slate-400">•</span>
                    <span className="font-extrabold text-emerald-950">
                      🎯 Bowling: <strong className="text-[#102D24] font-black">{bowlingTeam}</strong>
                    </span>
                  </div>
                  <CheckCircle2 size={16} className="text-[#16A36A]" />
                </div>
              </div>

              {/* Navigation buttons */}
              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  ← Back to Ground Rules
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={tossSaving}
                    onClick={async () => {
                      const ok = await handleSaveToss();
                      if (ok) setStep(3);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-black px-4 py-3 rounded-2xl text-xs sm:text-sm"
                  >
                    {tossSaving ? 'Saving Toss...' : tossRecorded ? 'Toss Saved ✓ Continue' : 'Save Toss & Continue'}
                  </button>
                  <button
                    type="button"
                    disabled={!tossRecorded}
                    onClick={() => setStep(3)}
                    className="bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-40 text-white font-black px-4 py-3 rounded-2xl text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-transform active:scale-95"
                  >
                    <span>Select Openers</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 3: OPENING PLAYERS ================= */}
          {step === 3 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <h3 className="text-base font-black text-[#102D24]">Step 3: Select Opening Batsmen & Bowler</h3>
                <p className="text-xs text-slate-500">Pick who takes strike first ball and who bowls the first over from the club pavilion.</p>
              </div>

              {/* Batting Team Openers Box */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border-2 border-emerald-600/30 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A36A]"></span>
                    <h4 className="font-black text-[#102D24] text-sm">
                      Batting Lineup: <span className="text-[#16A36A]">{battingTeam}</span>
                    </h4>
                  </div>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                    1st Innings
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Striker Batsman */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      🏏 Striker Batsman (स्ट्राइकर - पहली गेंद खेलने वाला):
                    </label>
                    <input
                      type="text"
                      value={striker}
                      onChange={(e) => setStriker(e.target.value)}
                      placeholder="Enter player name"
                      list="striker-suggestions"
                      className="w-full text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#16A36A] outline-none"
                    />
                    <datalist id="striker-suggestions">
                      {(TEAM_SQUAD_PRESETS[battingTeam] || []).map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                    <p className="text-[10px] text-slate-400 mt-1">Select from team squad or type custom name.</p>
                  </div>

                  {/* Non-Striker Batsman */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      🏃 Non-Striker Batsman (नॉन-स्ट्राइकर - दूसरे छोर पर):
                    </label>
                    <input
                      type="text"
                      value={nonStriker}
                      onChange={(e) => setNonStriker(e.target.value)}
                      placeholder="e.g. Vicky Singh"
                      list="nonstriker-suggestions"
                      className="w-full text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#16A36A] outline-none"
                    />
                    <datalist id="nonstriker-suggestions">
                      {(TEAM_SQUAD_PRESETS[battingTeam] || []).map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                    <p className="text-[10px] text-slate-400 mt-1">Must be different from striker batsman.</p>
                  </div>
                </div>
              </div>

              {/* Bowling Team Opening Bowler Box */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border-2 border-slate-300 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-700"></span>
                    <h4 className="font-black text-[#102D24] text-sm">
                      Bowling Attack: <span className="text-slate-800">{bowlingTeam}</span>
                    </h4>
                  </div>
                  <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded">
                    Opening Over
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    🎯 Opening Bowler (पहला ओवर फेंकने वाला गेंदबाज):
                  </label>
                  <input
                    type="text"
                    value={bowler}
                    onChange={(e) => setBowler(e.target.value)}
                    placeholder="e.g. Deepak Roy"
                    list="bowler-suggestions"
                    className="w-full text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#16A36A] outline-none"
                  />
                  <datalist id="bowler-suggestions">
                    {(TEAM_SQUAD_PRESETS[bowlingTeam] || []).map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Ready Confirmation Banner */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs space-y-1">
                <div className="font-black text-amber-950 flex items-center gap-1.5">
                  <Zap size={15} className="text-amber-600" />
                  <span>Ready to Go Live!</span>
                </div>
                <p className="text-amber-800">
                  Clicking "Launch Match" will mark the fixture as <strong>LIVE</strong>, generate the official ball-by-ball score link, and initialize the scorer console at 0/0.
                </p>
              </div>

              {/* Navigation buttons */}
              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  ← Back to Toss
                </button>
                <button
                  type="button"
                  onClick={handleLaunchMatch}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black px-6 py-3 rounded-2xl text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-700/20 transition-transform active:scale-95"
                >
                  <Play size={16} className="fill-white" />
                  <span>Launch Live Match (मैच लाइव शुरू करें)</span>
                </button>
              </div>
            </div>
          )}

          {/* ================= STEP 4: LAUNCHED & HANDOVER ================= */}
          {step === 4 && (
            <div className="space-y-6 animate-fadeIn">
              {/* Success Hero Banner */}
              <div className="bg-gradient-to-r from-[#102D24] to-[#166534] text-white p-6 rounded-3xl border border-emerald-700 text-center space-y-3 shadow-xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-600 text-white text-xs font-extrabold rounded-full animate-pulse uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-white"></span>
                  <span>Match Is Now Officially Live</span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-white">
                  {team1} vs {team2}
                </h3>

                <p className="text-xs text-emerald-200">
                  {matchTitle} • {overs} Overs • {venue}
                </p>

                {/* Live scoreboard preview badge */}
                <div className="bg-emerald-950/80 rounded-2xl p-3 max-w-sm mx-auto border border-emerald-700/60 text-xs flex items-center justify-around">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Current Score</span>
                    <span className="text-lg font-black text-amber-300">0 / 0</span>
                    <span className="text-[10px] text-emerald-300 block">(0.0 ov)</span>
                  </div>
                  <div className="text-left text-[11px] border-l border-emerald-800 pl-3">
                    <div>🏏 Striker: <strong className="text-white">{striker}</strong></div>
                    <div>🏃 Non-Striker: <strong className="text-white">{nonStriker}</strong></div>
                    <div>🎯 Bowler: <strong className="text-white">{bowler}</strong></div>
                  </div>
                </div>
              </div>

              {/* Scorer Console Handover Actions */}
              <div className="space-y-3">
                <h4 className="font-black text-sm text-[#102D24]">
                  Ground Scorer Handover & WhatsApp Broadcasting:
                </h4>

                {/* Action 1: Open Scorer Console directly */}
                <Link
                  href={`/scorer/${currentMatchId}`}
                  className="w-full bg-[#102D24] hover:bg-[#16A36A] text-white font-black p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm shadow-md transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/20 text-emerald-300 rounded-xl group-hover:scale-110 transition-transform">
                      <Activity size={18} />
                    </div>
                    <div className="text-left">
                      <div className="font-extrabold text-white">Open Ground Scorer Console Directly</div>
                      <div className="text-[11px] text-emerald-300">If you or someone at the scoring table is using this phone</div>
                    </div>
                  </div>
                  <ExternalLink size={16} className="text-emerald-300" />
                </Link>

                {/* Action 2: Send WhatsApp Scorer link to official ground scorer */}
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-black text-emerald-950">
                      <Smartphone size={16} className="text-[#16A36A]" />
                      <span>Send Direct Mobile Link to Scorer ({scorerName})</span>
                    </div>
                    <span className="text-[10px] bg-emerald-200 text-emerald-900 font-bold px-2 py-0.5 rounded">
                      Sunlight High Contrast
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    The ground scorer doesn't need to log in or use a laptop. Send them this link on WhatsApp; they tap it and can start scoring ball-by-ball with big buttons.
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent(getScorerWhatsAppText())}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-[#25D366] hover:bg-emerald-600 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow"
                    >
                      <Share2 size={13} />
                      <span>Send Scorer Link via WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => copyToClipboard(scorerConsoleUrl, 'link')}
                      className="bg-white hover:bg-slate-100 text-slate-700 font-bold px-3 py-2 rounded-xl border border-slate-300 text-xs flex items-center gap-1.5"
                    >
                      {copiedLink ? <CheckCircle2 size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      <span>{copiedLink ? 'Link Copied!' : 'Copy Scorer URL'}</span>
                    </button>
                  </div>
                </div>

                {/* Action 3: Broadcast Match Start Notice to Fans & Community WhatsApp Groups */}
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-xs">
                  <div className="flex items-center justify-between font-black text-amber-950">
                    <div className="flex items-center gap-2">
                      <Share2 size={16} className="text-amber-600" />
                      <span>Broadcast Match Start Bulletin to Village Groups</span>
                    </div>
                    <span className="text-[10px] bg-amber-200 text-amber-900 font-bold px-2 py-0.5 rounded">
                      Community Alert
                    </span>
                  </div>

                  <p className="text-[11px] text-amber-800">
                    Share toss result and live match link to Sarotiya & Godda WhatsApp groups so villagers can watch live updates from home or shop.
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent(getMatchAnnouncementText())}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-[#102D24] hover:bg-[#16A36A] text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow"
                    >
                      <Share2 size={13} />
                      <span>Share Notice on WhatsApp Groups</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => copyToClipboard(getMatchAnnouncementText(), 'notice')}
                      className="bg-white hover:bg-slate-100 text-slate-700 font-bold px-3 py-2 rounded-xl border border-slate-300 text-xs flex items-center gap-1.5"
                    >
                      {copiedNotice ? <CheckCircle2 size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      <span>{copiedNotice ? 'Notice Copied!' : 'Copy WhatsApp Text'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Close / Return Button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-5 py-2.5 rounded-xl text-xs"
                >
                  Done (Close Wizard)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
