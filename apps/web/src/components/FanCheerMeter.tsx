'use client';

import React, { useState } from 'react';
import { Flame, Heart, Volume2, Sparkles, ThumbsUp } from 'lucide-react';

export interface FanCheerMeterProps {
  teamAName?: string;
  teamBName?: string;
}

export function FanCheerMeter({
  teamAName = 'Team A',
  teamBName = 'Team B',
}: FanCheerMeterProps) {
  // Session-local reactions only. No fake global counts are displayed.
  const [claps, setClaps] = useState(0);
  const [fires, setFires] = useState(0);
  const [horns, setHorns] = useState(0);
  const [hearts, setHearts] = useState(0);

  const [votesTeamA, setVotesTeamA] = useState(0);
  const [votesTeamB, setVotesTeamB] = useState(0);
  const [userVoted, setUserVoted] = useState<string | null>(null);

  const [lastCheerMessage, setLastCheerMessage] = useState<string | null>(null);

  const totalVotes = votesTeamA + votesTeamB;
  const percentA = totalVotes > 0 ? Math.round((votesTeamA / totalVotes) * 100) : 0;
  const percentB = totalVotes > 0 ? 100 - percentA : 0;
  const totalStadiumCheers = claps + fires + horns + hearts;

  const triggerCheer = (type: string) => {
    if (type === 'clap') {
      setClaps(c => c + 1);
      setLastCheerMessage('👏 +1 Stadium Clap added!');
    } else if (type === 'fire') {
      setFires(f => f + 1);
      setLastCheerMessage('🔥 +1 Sixer Fire ignited!');
    } else if (type === 'horn') {
      setHorns(h => h + 1);
      setLastCheerMessage('🎺 +1 Stadium Bhopu Blown!');
    } else if (type === 'heart') {
      setHearts(h => h + 1);
      setLastCheerMessage('❤️ +1 Village Love sent!');
    }
    setTimeout(() => setLastCheerMessage(null), 2000);
  };

  const handleVote = (team: 'A' | 'B') => {
    if (userVoted) return;
    if (team === 'A') {
      setVotesTeamA(v => v + 1);
      setUserVoted(teamAName);
    } else {
      setVotesTeamB(v => v + 1);
      setUserVoted(teamBName);
    }
  };

  return (
    <div className="bg-slate-950 text-white rounded-2xl p-4 sm:p-5 border border-emerald-500/30 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
          <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
            <span>Session Cheers (this device)</span>
          </h4>
        </div>
        <div className="text-[11px] text-emerald-400 font-bold bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
          🎉 {totalStadiumCheers.toLocaleString()} Local Cheers
        </div>
      </div>

      {/* Interactive Cheer Action Buttons */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <button
          onClick={() => triggerCheer('clap')}
          className="p-2 sm:p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 transition-all active:scale-95 group"
        >
          <span className="text-xl sm:text-2xl block group-hover:scale-110 transition-transform">👏</span>
          <span className="text-[10px] font-bold text-slate-400 block mt-1">Clap</span>
          <span className="text-xs font-black text-emerald-400">{claps.toLocaleString()}</span>
        </button>

        <button
          onClick={() => triggerCheer('fire')}
          className="p-2 sm:p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 transition-all active:scale-95 group"
        >
          <span className="text-xl sm:text-2xl block group-hover:scale-110 transition-transform">🔥</span>
          <span className="text-[10px] font-bold text-slate-400 block mt-1">Sixer</span>
          <span className="text-xs font-black text-amber-400">{fires.toLocaleString()}</span>
        </button>

        <button
          onClick={() => triggerCheer('horn')}
          className="p-2 sm:p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-blue-500/50 transition-all active:scale-95 group"
        >
          <span className="text-xl sm:text-2xl block group-hover:scale-110 transition-transform">🎺</span>
          <span className="text-[10px] font-bold text-slate-400 block mt-1">Bhopu</span>
          <span className="text-xs font-black text-blue-400">{horns.toLocaleString()}</span>
        </button>

        <button
          onClick={() => triggerCheer('heart')}
          className="p-2 sm:p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-rose-500/50 transition-all active:scale-95 group"
        >
          <span className="text-xl sm:text-2xl block group-hover:scale-110 transition-transform">❤️</span>
          <span className="text-[10px] font-bold text-slate-400 block mt-1">Love</span>
          <span className="text-xs font-black text-rose-400">{hearts.toLocaleString()}</span>
        </button>
      </div>

      {lastCheerMessage && (
        <div className="text-center text-xs font-bold text-emerald-300 animate-bounce">
          {lastCheerMessage}
        </div>
      )}

      {/* Fan Support Poll & Team Gauge */}
      <div className="pt-2 border-t border-slate-800 space-y-2">
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400 font-semibold">Session Support Poll (local, not saved):</span>
          {userVoted ? (
            <span className="text-[11px] text-emerald-400 font-bold">You backed {userVoted} ✓</span>
          ) : (
            <span className="text-[11px] text-amber-400 font-bold">Tap team to vote!</span>
          )}
        </div>

        {/* Gauge Bar */}
        <div className="h-3 rounded-full bg-slate-800 flex overflow-hidden">
          <div
            style={{ width: `${percentA}%` }}
            className="bg-emerald-500 transition-all duration-500 flex items-center justify-center text-[9px] font-black text-slate-950"
          >
            {percentA > 15 ? `${percentA}%` : ''}
          </div>
          <div
            style={{ width: `${percentB}%` }}
            className="bg-blue-500 transition-all duration-500 flex items-center justify-center text-[9px] font-black text-white"
          >
            {percentB > 15 ? `${percentB}%` : ''}
          </div>
        </div>

        {/* Team Vote Buttons */}
        <div className="flex items-center justify-between gap-2 pt-1 text-xs font-bold">
          <button
            onClick={() => handleVote('A')}
            disabled={!!userVoted}
            className={`flex-1 py-1.5 px-2 rounded-lg border text-center transition-all ${
              userVoted === teamAName
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                : 'bg-slate-900 border-slate-800 hover:border-emerald-500/50 text-slate-300'
            }`}
          >
            {teamAName} ({percentA}%)
          </button>
          <button
            onClick={() => handleVote('B')}
            disabled={!!userVoted}
            className={`flex-1 py-1.5 px-2 rounded-lg border text-center transition-all ${
              userVoted === teamBName
                ? 'bg-blue-500/20 border-blue-500 text-blue-300'
                : 'bg-slate-900 border-slate-800 hover:border-blue-500/50 text-slate-300'
            }`}
          >
            {teamBName} ({percentB}%)
          </button>
        </div>
      </div>
    </div>
  );
}
