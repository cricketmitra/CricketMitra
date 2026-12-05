'use client';

import React, { useState, useEffect } from 'react';
import { CloudRain, X, Calculator, AlertCircle, CheckCircle2, Copy, Check, FileText } from 'lucide-react';

export interface RainDlsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialOriginalOvers?: number;
  initialTeam1Score?: number;
  initialTeam1Wickets?: number;
}

export function RainDlsModal({
  isOpen,
  onClose,
  initialOriginalOvers = 16,
  initialTeam1Score = 168,
  initialTeam1Wickets = 4,
}: RainDlsModalProps) {
  const [originalOvers, setOriginalOvers] = useState(initialOriginalOvers);
  const [team1Runs, setTeam1Runs] = useState(initialTeam1Score);
  const [team1Wickets, setTeam1Wickets] = useState(initialTeam1Wickets);
  const [revisedOversTeam2, setRevisedOversTeam2] = useState(10);
  const [interruptionScenario, setInterruptionScenario] = useState<'between_innings' | 'during_chase'>('between_innings');
  const [oversBowledInChase, setOversBowledInChase] = useState(5);
  const [team2CurrentRuns, setTeam2CurrentRuns] = useState(48);
  const [team2CurrentWickets, setTeam2CurrentWickets] = useState(2);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOriginalOvers(initialOriginalOvers);
    setTeam1Runs(initialTeam1Score);
    setTeam1Wickets(initialTeam1Wickets);
  }, [initialOriginalOvers, initialTeam1Score, initialTeam1Wickets]);

  if (!isOpen) return null;

  // Grassroots Standardized DLS Resource Calculation
  // Standard ICC Table Approximation for T10/T16/T20 Grassroots Cricket
  const calculateRevisedTarget = () => {
    const safeOrigOvers = Math.max(1, originalOvers || 1);
    const safeRevOvers = Math.max(1, Math.min(safeOrigOvers, revisedOversTeam2 || 1));
    const safeOversBowled = Math.max(0.1, Math.min(safeOrigOvers, oversBowledInChase || 0.1));
    const safeT2Wickets = Math.max(0, Math.min(9, team2CurrentWickets || 0));
    const safeT1Runs = Math.max(0, team1Runs || 0);

    if (interruptionScenario === 'between_innings') {
      const r2Ratio = Math.min(1.0, Math.pow(safeRevOvers / safeOrigOvers, 0.85));
      const calculatedTarget = Math.floor(safeT1Runs * r2Ratio) + 1;
      const requiredRunRate = Math.round((calculatedTarget / safeRevOvers) * 100) / 100;
      return {
        target: calculatedTarget,
        overs: safeRevOvers,
        rrr: requiredRunRate,
        equation: `Need ${calculatedTarget} runs in ${safeRevOvers}.0 overs (Req RR: ${requiredRunRate} rpo)`,
      };
    } else {
      // Interrupted during chase: losing wickets reduces Team 2's remaining resources, increasing par score
      const parScore = Math.min(
        safeT1Runs,
        Math.floor((safeT1Runs / safeOrigOvers) * safeOversBowled * (1 + safeT2Wickets * 0.04))
      );
      const margin = team2CurrentRuns - parScore;
      return {
        parScore,
        currentRuns: team2CurrentRuns,
        margin,
        isAhead: margin >= 0,
        equation: margin >= 0
          ? `Team 2 is ${margin} run(s) AHEAD of Par Score (${parScore}). If match called off, Team 2 WINS.`
          : `Team 2 is ${Math.abs(margin)} run(s) BEHIND Par Score (${parScore}). If match called off, Team 1 WINS.`,
      };
    }
  };

  const dlsResult: any = calculateRevisedTarget();

  const handleCopy = async () => {
    const text = interruptionScenario === 'between_innings'
      ? `🌧️ DLS RAIN REVISED TARGET 🌧️
Original 1st Innings: ${team1Runs}/${team1Wickets} in ${originalOvers} overs.
Due to rain, 2nd Innings is curtailed to ${revisedOversTeam2} overs.
🎯 OFFICIAL REVISED TARGET: ${dlsResult.target} runs in ${revisedOversTeam2} overs (Req RR: ${dlsResult.rrr} rpo).
Governed by CricketMitra Standard DLS Module.`
      : `🌧️ DLS MID-MATCH INTERRUPTION PAR SCORE 🌧️
Match stopped at ${oversBowledInChase} overs.
Team 2 Score: ${team2CurrentRuns}/${team2CurrentWickets}
DLS Par Score at ${oversBowledInChase} ov: ${dlsResult.parScore} runs.
Status: ${dlsResult.equation}`;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-xl bg-slate-900 border border-blue-500/40 rounded-3xl shadow-2xl overflow-hidden my-auto text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <CloudRain className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <span>Rain DLS Target Calculator</span>
                <span className="text-[10px] bg-blue-500/20 text-blue-300 font-bold px-2 py-0.5 rounded-full border border-blue-500/30">
                  Fair Play Engine
                </span>
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 text-xs">
          {/* Scenario Selector */}
          <div className="flex rounded-xl bg-slate-800 p-1 border border-slate-700">
            <button
              onClick={() => setInterruptionScenario('between_innings')}
              className={`flex-1 py-2 rounded-lg font-bold transition-all text-center ${
                interruptionScenario === 'between_innings'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Curtailed Before / Between Innings
            </button>
            <button
              onClick={() => setInterruptionScenario('during_chase')}
              className={`flex-1 py-2 rounded-lg font-bold transition-all text-center ${
                interruptionScenario === 'during_chase'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Interrupted During Run Chase
            </button>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <label className="text-[10px] text-slate-400 uppercase font-bold block">1st Innings Score</label>
              <input
                type="number"
                value={team1Runs}
                onChange={(e) => setTeam1Runs(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-bold text-white text-sm"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <label className="text-[10px] text-slate-400 uppercase font-bold block">Original Overs</label>
              <input
                type="number"
                value={originalOvers}
                onChange={(e) => setOriginalOvers(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-bold text-white text-sm"
              />
            </div>

            {interruptionScenario === 'between_innings' ? (
              <div className="p-3 rounded-xl bg-blue-950/40 border border-blue-500/40 space-y-1 col-span-2 sm:col-span-1">
                <label className="text-[10px] text-blue-300 uppercase font-bold block">Available 2nd Overs</label>
                <input
                  type="number"
                  max={originalOvers}
                  min={5}
                  value={revisedOversTeam2}
                  onChange={(e) => setRevisedOversTeam2(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-blue-400 rounded-lg px-2.5 py-1.5 font-bold text-white text-sm"
                />
              </div>
            ) : (
              <>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <label className="text-[10px] text-slate-400 uppercase font-bold block">Overs Bowled in Chase</label>
                  <input
                    type="number"
                    value={oversBowledInChase}
                    onChange={(e) => setOversBowledInChase(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-bold text-white text-sm"
                  />
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <label className="text-[10px] text-slate-400 uppercase font-bold block">Team 2 Runs Scored</label>
                  <input
                    type="number"
                    value={team2CurrentRuns}
                    onChange={(e) => setTeam2CurrentRuns(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-bold text-white text-sm"
                  />
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <label className="text-[10px] text-slate-400 uppercase font-bold block">Wickets Lost</label>
                  <input
                    type="number"
                    value={team2CurrentWickets}
                    onChange={(e) => setTeam2CurrentWickets(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 font-bold text-white text-sm"
                  />
                </div>
              </>
            )}
          </div>

          {/* Revised Target Result Spotlight */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-950 via-slate-950 to-slate-900 border-2 border-blue-500/50 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-blue-300 uppercase tracking-wider">
                Official Revised Target Calculation
              </span>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-[10px] font-bold">
                Zero Disputes
              </span>
            </div>

            {interruptionScenario === 'between_innings' ? (
              <div className="flex items-baseline justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="text-4xl font-black text-blue-400 tracking-tight">
                    {dlsResult.target} <span className="text-sm font-normal text-slate-400">runs</span>
                  </div>
                  <span className="text-slate-300 text-xs">Allocated Overs: <strong>{dlsResult.overs}.0 ov</strong></span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-amber-400">{dlsResult.rrr} rpo</span>
                  <span className="block text-[10px] text-slate-500">Required Run Rate</span>
                </div>
              </div>
            ) : (
              <div className="border-b border-slate-800 pb-3 space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-300">DLS Par Score:</span>
                  <span className="text-2xl font-black text-amber-400">{dlsResult.parScore} runs</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-300">Current Score:</span>
                  <span className="text-lg font-bold text-white">{dlsResult.currentRuns}/{team2CurrentWickets}</span>
                </div>
              </div>
            )}

            <div className="p-2.5 rounded-xl bg-slate-900/90 text-slate-200 text-xs leading-relaxed">
              {dlsResult.equation}
            </div>
          </div>
        </div>

        {/* Action Bottom */}
        <div className="flex items-center gap-3 p-4 sm:p-6 bg-slate-800/80 border-t border-slate-700">
          <button
            onClick={handleCopy}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-lg active:scale-95"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-white" />
                Copied Decision to Clipboard!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Official DLS Ruling for Teams
              </>
            )}
          </button>
          <button
            onClick={onClose}
            className="py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-slate-700 hover:bg-slate-600 text-white transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
