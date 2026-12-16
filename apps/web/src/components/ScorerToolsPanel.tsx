'use client';

import React, { useState, useEffect } from 'react';
import { CloudRain, Clock, Download, History, KeyRound, QrCode, ShieldCheck, Sun, Zap, Video } from 'lucide-react';
import { calculateDlsTarget, createSuperOverConfig } from '@cricketmitra/shared';

async function postScoring(payload: Record<string, unknown>): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch('/api/scoring', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success === false) {
      return { ok: false, error: json?.error || `Request failed (${res.status})` };
    }
    return { ok: true, data: json?.data };
  } catch {
    return { ok: false, error: 'Network request failed' };
  }
}
import { updateMatchStreamUrl } from '../lib/supabaseClient';

interface ScorerToolsPanelProps {
  matchId: string;
  teamAName: string;
  teamBName: string;
  tournamentRules?: {
    overs?: number;
    ballType?: string;
    lbwRule?: string;
    freeHitRule?: string;
  };
}

export default function ScorerToolsPanel({
  matchId,
  teamAName,
  teamBName,
  tournamentRules,
}: ScorerToolsPanelProps) {
  const [openTool, setOpenTool] = useState<'none' | 'dls' | 'handoff' | 'xi' | 'undo_log' | 'qr_checkin' | 'timer' | 'backup' | 'toss' | 'stream' | 'walkover'>('none');
  const [walkoverReason, setWalkoverReason] = useState('Team Walked Off Midway');
  const [walkoverStatus, setWalkoverStatus] = useState<string | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [streamSaveMsg, setStreamSaveMsg] = useState<string | null>(null);
  const [tossWinner, setTossWinner] = useState<string>('');
  const [tossDecisionChoice, setTossDecisionChoice] = useState<'bat' | 'bowl'>('bat');
  const [tossReason, setTossReason] = useState('');
  const [tossSaveMsg, setTossSaveMsg] = useState<string | null>(null);
  const [backupImportText, setBackupImportText] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [fairPlayScore, setFairPlayScore] = useState('10');
  const [qrCodeInput, setQrCodeInput] = useState('');
  const [qrCheckResult, setQrCheckResult] = useState<string | null>(null);
  const [recentBallLog] = useState<string[]>([]);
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
  const [sunlightMode, setSunlightMode] = useState(false);

  // Playing XI should be supplied from the assigned squad; no localStorage trust.
  useEffect(() => {
    setLockedXI(null);
  }, []);

  useEffect(() => {
    if (timerSeconds <= 0) return;
    const id = setInterval(() => setTimerSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timerSeconds]);

  const dlsResult = calculateDlsTarget({
    firstInningsRuns: parseInt(firstRuns, 10) || 0,
    scheduledOvers: parseInt(schedOvers, 10) || 10,
    revisedOvers: parseInt(revOvers, 10) || 10,
    wicketsLost: parseInt(wicketsLost, 10) || 0,
  });

  const superOver = createSuperOverConfig(teamAName, teamBName);

  return (
    <div className="max-w-5xl mx-auto px-4 pt-3 space-y-2">
      {tournamentRules && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-[11px] font-bold text-[#102D24] flex flex-wrap items-center justify-between gap-2">
          <span>
            Active Tournament Rules: {tournamentRules.overs || 20} Overs •{' '}
            {(tournamentRules.ballType || 'tennis').replace('_', ' ').toUpperCase()} • Max{' '}
            {Math.max(1, Math.floor((tournamentRules.overs || 20) / 5))} Ov/Bowler
          </span>
          <span className="text-emerald-700">
            {tournamentRules.lbwRule || 'No LBW'} • {tournamentRules.freeHitRule || 'Free Hit Active'}
          </span>
        </div>
      )}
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
          onClick={() => setOpenTool(openTool === 'undo_log' ? 'none' : 'undo_log')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
        >
          <History size={14} className="text-blue-600" />
          <span>Last 10 Balls Log</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'qr_checkin' ? 'none' : 'qr_checkin')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-emerald-50 flex items-center gap-1.5 cursor-pointer"
        >
          <QrCode size={14} className="text-[#16A36A]" />
          <span>QR Pass Check-In</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'timer' ? 'none' : 'timer')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-amber-50 flex items-center gap-1.5 cursor-pointer"
        >
          <Clock size={14} className="text-amber-600" />
          <span>
            {timerSeconds > 0
              ? `Break ${Math.floor(timerSeconds / 60)}:${String(timerSeconds % 60).padStart(2, '0')}`
              : 'Break Timer & Fair Play'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'backup' ? 'none' : 'backup')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
        >
          <Download size={14} className="text-blue-600" />
          <span>Match Backup JSON</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'toss' ? 'none' : 'toss')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[#102D24] hover:bg-amber-50 flex items-center gap-1.5 cursor-pointer"
        >
          <Zap size={14} className="text-amber-500" />
          <span>Digital Toss</span>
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
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'stream' ? 'none' : 'stream')}
          className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-red-50 text-[#102D24] flex items-center gap-1.5 cursor-pointer"
        >
          <Video size={14} className="text-red-600" />
          <span>YouTube Live Link</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTool(openTool === 'walkover' ? 'none' : 'walkover')}
          className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 text-red-800 flex items-center gap-1.5 cursor-pointer"
        >
          <Clock size={14} className="text-red-600" />
          <span>Walkover / Dispute</span>
        </button>
      </div>
      {openTool === 'walkover' && (
        <div className="bg-white rounded-2xl border-2 border-red-200 p-4 space-y-3 shadow-xs text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-black text-red-900">Dispute Cool-Down &amp; Walkover Resolution</div>
              <p className="text-[11px] text-slate-500">
                Start a 10-minute cool-down timer if play stops due to a dispute. If the team abandons play, award a Walkover to the opponent.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTimerSeconds(600)}
              className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black cursor-pointer"
            >
              {timerSeconds > 0
                ? `Cool-Down: ${Math.floor(timerSeconds / 60)}:${String(timerSeconds % 60).padStart(2, '0')}`
                : 'Start 10:00 Dispute Timer'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={walkoverReason}
              onChange={(e) => setWalkoverReason(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800"
            >
              <option value="Team Walked Off Midway">Reason: Team Walked Off Midway</option>
              <option value="Umpire Decision Dispute">Reason: Umpire Decision Dispute</option>
              <option value="Late Arrival / No-Show">Reason: Late Arrival / No-Show</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                const margin = `Walkover — ${teamBName} awarded win (${teamAName}: ${walkoverReason})`;
                const res = await postScoring({
                  action: 'record_walkover',
                  matchId,
                  winnerTeamName: teamBName,
                  reason: walkoverReason,
                });
                setWalkoverStatus(res.ok ? margin : `Failed: ${res.error || 'could not record walkover'}`);
              }}
              className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black cursor-pointer"
            >
              {teamAName} Walked Off → Award {teamBName}
            </button>
            <button
              type="button"
              onClick={async () => {
                const margin = `Walkover — ${teamAName} awarded win (${teamBName}: ${walkoverReason})`;
                const res = await postScoring({
                  action: 'record_walkover',
                  matchId,
                  winnerTeamName: teamAName,
                  reason: walkoverReason,
                });
                setWalkoverStatus(res.ok ? margin : `Failed: ${res.error || 'could not record walkover'}`);
              }}
              className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black cursor-pointer"
            >
              {teamBName} Walked Off → Award {teamAName}
            </button>
          </div>
          {walkoverStatus && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
              ✓ Recorded: {walkoverStatus}
            </div>
          )}
        </div>
      )}
      {openTool === 'stream' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-xs text-xs">
          <div className="font-black text-[#102D24]">
            Attach YouTube Live Stream (Auto-embeds on Public Match Page)
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/live/... or https://youtu.be/..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            />
            <button
              type="button"
              onClick={async () => {
                if (!youtubeUrl.trim()) return;
                const ok = await updateMatchStreamUrl(matchId, youtubeUrl.trim());
                setStreamSaveMsg(ok ? 'YouTube Live Stream linked to match page.' : 'Failed to save stream link to server.');
                setTimeout(() => setStreamSaveMsg(null), 3500);
              }}
              className="bg-red-600 hover:bg-red-700 text-white font-black px-4 py-2 rounded-xl cursor-pointer"
            >
              Save Stream Link
            </button>
          </div>
          {streamSaveMsg && (
            <div className="text-emerald-700 font-bold">{streamSaveMsg}</div>
          )}
        </div>
      )}
      {sunlightMode && (
        <style>{`
          body { background: #000000 !important; color: #FFFFFF !important; }
          main, section, .bg-white { filter: contrast(1.18); }
        `}</style>
      )}

      {openTool === 'toss' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-xs text-xs">
          <div className="font-black text-[#102D24]">
            Physical Toss Record ({teamAName} vs {teamBName})
          </div>
          <p className="text-slate-500 font-semibold">
            Toss is strictly manual on the ground. Select the actual winner and decision; corrections require a reason and are audited.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[teamAName, teamBName].map((team) => (
              <button
                key={team}
                type="button"
                onClick={() => setTossWinner(team)}
                className={`px-3 py-2 rounded-xl border font-bold ${
                  tossWinner === team ? 'bg-emerald-50 border-emerald-600 text-emerald-950' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {team}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['bat', 'bowl'] as const).map((dec) => (
              <button
                key={dec}
                type="button"
                onClick={() => setTossDecisionChoice(dec)}
                className={`px-3 py-2 rounded-xl border font-bold uppercase ${
                  tossDecisionChoice === dec ? 'bg-[#102D24] text-white border-[#102D24]' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                Elected to {dec}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={tossReason}
            onChange={(e) => setTossReason(e.target.value)}
            placeholder="Correction reason (only when changing a saved toss)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
          />
          <button
            type="button"
            onClick={async () => {
              if (!tossWinner) {
                setTossSaveMsg('Select the physical toss winner.');
                return;
              }
              const res = await postScoring({
                action: 'record_toss',
                matchId,
                winnerTeamName: tossWinner,
                decision: tossDecisionChoice,
                reason: tossReason.trim(),
              });
              setTossSaveMsg(res.ok ? `Toss saved: ${tossWinner} elected to ${tossDecisionChoice}.` : `Toss not saved: ${res.error || 'request failed'}`);
            }}
            className="px-4 py-2 rounded-lg bg-[#102D24] text-[#F4B942] font-black cursor-pointer"
          >
            Save Physical Toss
          </button>
          {tossSaveMsg && <div className="font-bold text-emerald-700">{tossSaveMsg}</div>}
        </div>
      )}

      {openTool === 'backup' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-xs text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-[#102D24]">Offline Match JSON Backup &amp; Restore</span>
            <button
              type="button"
              onClick={() => {
                const payload = JSON.stringify(
                  {
                    matchId,
                    teamAName,
                    teamBName,
                    recentBallLog,
                    fairPlayScore,
                    exportedAt: new Date().toISOString(),
                  },
                  null,
                  2
                );
                const blob = new Blob([payload], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `cricketmitra-match-${matchId}-backup.json`;
                a.click();
                URL.revokeObjectURL(url);
                setBackupStatus('Backup JSON downloaded locally on this device.');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#16A36A] text-white font-black cursor-pointer"
            >
              Download Match Backup
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={backupImportText}
              onChange={(e) => setBackupImportText(e.target.value)}
              placeholder="Paste backup JSON to restore ball timeline..."
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-[11px]"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  JSON.parse(backupImportText);
                  setBackupStatus('Backup JSON parsed. Server-side score restoration is not available from this panel.');
                } catch {
                  setBackupStatus('Could not parse JSON backup.');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-[#102D24] text-[#F4B942] font-black cursor-pointer"
            >
              Restore JSON
            </button>
          </div>
          {backupStatus && <div className="font-bold text-emerald-700">{backupStatus}</div>}
        </div>
      )}

      {openTool === 'timer' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-[#102D24]">
              Match Break Timer, Bowler Spell Limit &amp; Umpire Fair Play
            </span>
            <span className="font-mono font-black text-base text-[#16A36A]">
              {Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTimerSeconds(150)}
              className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold cursor-pointer"
            >
              Start Timeout (2:30)
            </button>
            <button
              type="button"
              onClick={() => setTimerSeconds(600)}
              className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 font-bold cursor-pointer"
            >
              Innings Break (10:00)
            </button>
            <button
              type="button"
              onClick={() => setTimerSeconds(0)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer"
            >
              Reset
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <span className="text-slate-600 font-semibold">
              Bowler Spell Rule: Max 2 ov (T10) / 4 ov (T20) per bowler
            </span>
            <label className="flex items-center gap-1.5 font-bold text-[#102D24]">
              <span>Fair Play (1-10):</span>
              <input
                type="number"
                min={1}
                max={10}
                value={fairPlayScore}
                onChange={(e) => setFairPlayScore(e.target.value)}
                className="w-14 px-2 py-1 rounded border border-slate-300 font-black text-center"
              />
            </label>
          </div>
        </div>
      )}

      {openTool === 'undo_log' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-xs text-xs">
          <div className="font-black text-[#102D24]">Ball Undo</div>
          <p className="text-slate-600 font-semibold">
            Use the Undo Ball action in the live scoring console. Local-only undo is disabled so scorecard state stays server-authoritative.
          </p>
        </div>
      )}

      {openTool === 'qr_checkin' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-xs text-xs">
          <div className="font-black text-[#102D24]">QR Pass Check-In</div>
          <p className="text-slate-600 font-semibold">
            Server-side pass verification is not configured in this build. No client-side pass check is performed.
          </p>
        </div>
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
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-xs text-xs">
          <div className="font-black text-[#102D24]">Scorer Handoff</div>
          <p className="text-slate-600 font-semibold">
            There is no shared PIN in this build. The incoming scorer must sign in with their individually assigned scorer or admin account. Existing scorer sessions can be ended from account settings.
          </p>
        </div>
      )}
    </div>
  );
}
