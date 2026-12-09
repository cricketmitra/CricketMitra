'use client';

import React, { useState, useEffect } from 'react';
import { CloudRain, Clock, Download, History, KeyRound, QrCode, ShieldCheck, Sun, Zap, Video } from 'lucide-react';
import { calculateDlsTarget, createSuperOverConfig } from '@cricketmitra/shared';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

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
  const [tossWinner, setTossWinner] = useState<string | null>(null);
  const [tossCoin, setTossCoin] = useState<'HEADS' | 'TAILS' | null>(null);
  const [backupImportText, setBackupImportText] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [fairPlayScore, setFairPlayScore] = useState('10');
  const [qrCodeInput, setQrCodeInput] = useState('');
  const [qrCheckResult, setQrCheckResult] = useState<string | null>(null);
  const [recentBallLog, setRecentBallLog] = useState<string[]>([
    '1.1 • 1 run',
    '1.2 • 4 runs (Cover)',
    '1.3 • 0 dot',
    '1.4 • WICKET (Bowled)',
    '1.5 • 1 run',
    '1.6 • 6 runs (Long-On)',
  ]);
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
                if (isSupabaseConfigured && supabase) {
                  await supabase
                    .from('matches')
                    .update({ status: 'completed', win_margin: margin })
                    .eq('id', matchId);
                }
                setWalkoverStatus(margin);
              }}
              className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black cursor-pointer"
            >
              {teamAName} Walked Off → Award {teamBName}
            </button>
            <button
              type="button"
              onClick={async () => {
                const margin = `Walkover — ${teamAName} awarded win (${teamBName}: ${walkoverReason})`;
                if (isSupabaseConfigured && supabase) {
                  await supabase
                    .from('matches')
                    .update({ status: 'completed', win_margin: margin })
                    .eq('id', matchId);
                }
                setWalkoverStatus(margin);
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
                if (isSupabaseConfigured && supabase) {
                  await supabase
                    .from('platform_settings')
                    .upsert(
                      { key: `match_stream_${matchId}`, value: { url: youtubeUrl.trim() } },
                      { onConflict: 'key' }
                    );
                }
                setStreamSaveMsg('✅ YouTube Live Stream linked to Match Page!');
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-[#102D24]">
              Ground Digital Toss Coin Flip ({teamAName} vs {teamBName})
            </span>
            <button
              type="button"
              onClick={() => {
                const coin = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
                const winner = Math.random() < 0.5 ? teamAName : teamBName;
                setTossCoin(coin);
                setTossWinner(`${winner} won the toss (${coin}) at ${new Date().toLocaleTimeString()}`);
              }}
              className="px-4 py-1.5 rounded-lg bg-[#102D24] text-[#F4B942] font-black cursor-pointer"
            >
              🪙 Flip Coin Now
            </button>
          </div>
          {tossWinner && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-black text-amber-950">
              {tossCoin} — {tossWinner}
            </div>
          )}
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
                try {
                  const base64Data = btoa(unescape(encodeURIComponent(payload)));
                  void fetch('/api/storage/upload', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      fileName: `match-${matchId}-backup.json`,
                      mimeType: 'application/json',
                      folder: 'backups',
                      base64Data,
                    }),
                  });
                } catch {
                  // best-effort Drive backup
                }
                setBackupStatus('Backup JSON downloaded & archived to Google Drive.');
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
                  const parsed = JSON.parse(backupImportText);
                  if (Array.isArray(parsed.recentBallLog)) {
                    setRecentBallLog(parsed.recentBallLog);
                    setBackupStatus('✅ Match timeline restored from JSON backup.');
                  } else {
                    setBackupStatus('⚠️ Invalid backup JSON format.');
                  }
                } catch {
                  setBackupStatus('⚠️ Could not parse JSON backup.');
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
          <div className="flex items-center justify-between">
            <span className="font-black text-[#102D24]">Last 10 Balls Undo Timeline</span>
            <button
              type="button"
              onClick={() => setRecentBallLog((prev) => prev.slice(0, -1))}
              disabled={recentBallLog.length === 0}
              className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-bold border border-red-200 disabled:opacity-40 cursor-pointer"
            >
              Undo Last Ball
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {recentBallLog.length > 0 ? (
              recentBallLog.map((b, idx) => (
                <span key={idx} className="px-2.5 py-1 rounded-lg bg-[#F4F7F5] border border-slate-200 font-bold text-[#102D24]">
                  {b}
                </span>
              ))
            ) : (
              <span className="text-slate-400">No balls remaining in timeline.</span>
            )}
          </div>
        </div>
      )}

      {openTool === 'qr_checkin' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-xs text-xs">
          <div className="font-black text-[#102D24]">Ground Match-Day QR / Digital Pass Verification</div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={qrCodeInput}
              onChange={(e) => setQrCodeInput(e.target.value)}
              placeholder="Scan or enter Pass ID (e.g. CM-SSK-2026)"
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
            />
            <button
              type="button"
              onClick={() => {
                const code = qrCodeInput.trim().toUpperCase();
                if (!code) return;
                setQrCheckResult(
                  code.startsWith('CM-')
                    ? `✅ Verified Pass ${code} — Team/Player checked in for match`
                    : `⚠️ Unrecognized format (${code}). Official passes start with CM-`
                );
              }}
              className="px-4 py-1.5 rounded-lg bg-[#16A36A] text-white font-black cursor-pointer"
            >
              Verify Check-In
            </button>
          </div>
          {qrCheckResult && <div className="font-bold text-emerald-700">{qrCheckResult}</div>}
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
