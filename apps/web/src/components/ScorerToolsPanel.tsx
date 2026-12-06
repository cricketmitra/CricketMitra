'use client';

import React, { useState, useEffect } from 'react';
import { CloudRain, KeyRound, ShieldCheck, Sun, Zap } from 'lucide-react';
import { calculateDlsTarget, createSuperOverConfig } from '@cricketmitra/shared';

interface ScorerToolsPanelProps {
  matchId: string;
  teamAName: string;
  teamBName: string;
}

export default function ScorerToolsPanel({
  matchId,
  teamAName,
  teamBName,
}: ScorerToolsPanelProps) {
  const [openTool, setOpenTool] = useState<'none' | 'dls' | 'handoff' | 'xi'>('none');
  const [lockedXI, setLockedXI] = useState<{
    teamName: string;
    players: string[];
    impactPlayer: string;
    tossPreference: string;
  } | null>(null);
  const [firstRuns, setFirstRuns] = useState('120');
  const [schedOvers, setSchedOvers] = useState('10');
  const [revOvers, setRevOvers] = useState('7');
  const [wicketsLost, setWicketsLost] = useState('2');
  const [handoffPin, setHandoffPin] = useState('----');
  const [sunlightMode, setSunlightMode] = useState(false);

  useEffect(() => {
    setHandoffPin(String(Math.floor(1000 + Math.random() * 9000)));
    try {
      const raw = localStorage.getItem('cricketmitra_locked_xi');
      if (raw) setLockedXI(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, []);

  const dlsResult = calculateDlsTarget({
    firstInningsRuns: parseInt(firstRuns, 10) || 0,
    scheduledOvers: parseInt(schedOvers, 10) || 10,
    revisedOvers: parseInt(revOvers, 10) || 10,
    wicketsLost: parseInt(wicketsLost, 10) || 0,
  });

  const superOver = createSuperOverConfig(teamAName, teamBName);

  return (
    <div className="max-w-5xl mx-auto px-4 pt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'dls' ? 'none' : 'dls')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-emerald-50 flex items-center gap-1.5 cursor-pointer"
        >
          <CloudRain size={14} className="text-[#16A36A]" />
          <span>DLS / Super Over</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'handoff' ? 'none' : 'handoff')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-amber-50 flex items-center gap-1.5 cursor-pointer"
        >
          <KeyRound size={14} className="text-amber-600" />
          <span>Scorer Handoff PIN</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'xi' ? 'none' : 'xi')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-emerald-50 flex items-center gap-1.5 cursor-pointer"
        >
          <ShieldCheck size={14} className="text-[#16A36A]" />
          <span>Locked Playing XI</span>
        </button>
        <button
          type="button"
          onClick={() => setSunlightMode((prev) => !prev)}
          className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors ${
            sunlightMode
              ? 'bg-[#FDE047] border-black text-black shadow-xs'
              : 'bg-white border-slate-200 text-[#102D24] hover:bg-yellow-50'
          }`}
        >
          <Sun size={14} className={sunlightMode ? 'text-black' : 'text-amber-500'} />
          <span>{sunlightMode ? 'Sunlight Mode: ON' : 'Sunlight Mode'}</span>
        </button>
      </div>
      {sunlightMode && (
        <style>{`
          body { background: #000000 !important; color: #FFFFFF !important; }
          main, section, .bg-white { filter: contrast(1.18); }
        `}</style>
      )}

      {openTool === 'xi' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-xs text-xs">
          <div className="flex items-center justify-between">
            <span className="font-black text-[#102D24]">
              Captain Locked Playing XI {lockedXI ? `(${lockedXI.teamName})` : ''}
            </span>
            {lockedXI && (
              <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                Toss: {lockedXI.tossPreference} • Impact: {lockedXI.impactPlayer}
              </span>
            )}
          </div>
          {lockedXI && lockedXI.players.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {lockedXI.players.map((p, i) => (
                <span key={i} className="bg-[#F4F7F5] border border-slate-200 px-2.5 py-1 rounded-lg font-bold text-[#102D24]">
                  {i + 1}. {p}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-slate-500">
              No Playing XI locked by Captain yet. Captain can lock their 11 players + Impact Player from Team Dashboard before toss.
            </p>
          )}
        </div>
      )}

      {openTool === 'dls' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-slate-600">1st Inn Runs</span>
              <input
                type="number"
                value={firstRuns}
                onChange={(e) => setFirstRuns(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">Scheduled Overs</span>
              <input
                type="number"
                value={schedOvers}
                onChange={(e) => setSchedOvers(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">Revised Overs</span>
              <input
                type="number"
                value={revOvers}
                onChange={(e) => setRevOvers(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">Wickets Lost</span>
              <input
                type="number"
                value={wicketsLost}
                onChange={(e) => setWicketsLost(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
              />
            </label>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-900">
            {dlsResult.summary}
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <Zap size={14} />
            <span>{superOver.label}</span>
          </div>
        </div>
      )}

      {openTool === 'handoff' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div>
            <div className="text-xs font-black text-[#102D24]">
              Ground Scorer Handoff PIN (Match {matchId.slice(0, 8)})
            </div>
            <div className="text-[11px] text-slate-500">
              Share this 4-digit PIN with the incoming scorer to continue live scoring seamlessly.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-4 py-1.5 rounded-xl bg-[#102D24] text-[#F4B942] font-mono font-black text-base tracking-widest">
              {handoffPin}
            </span>
            <button
              type="button"
              onClick={() => setHandoffPin(String(Math.floor(1000 + Math.random() * 9000)))}
              className="text-xs font-bold px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Regenerate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
