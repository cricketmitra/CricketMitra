'use client';

import React, { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { Player } from '@cricketmitra/shared';

interface PlayerHeadToHeadProps {
  players: Player[];
}

export default function PlayerHeadToHead({ players }: PlayerHeadToHeadProps) {
  const [playerAId, setPlayerAId] = useState<string>(players[0]?.id || '');
  const [playerBId, setPlayerBId] = useState<string>(players[1]?.id || players[0]?.id || '');

  if (players.length < 2) return null;

  const pA = players.find((p) => p.id === playerAId) || players[0];
  const pB = players.find((p) => p.id === playerBId) || players[1];

  const rows: Array<{ label: string; a: string | number; b: string | number; higherBetter?: boolean; numA: number; numB: number }> = [
    { label: 'Matches', a: pA.matches, b: pB.matches, higherBetter: true, numA: pA.matches, numB: pB.matches },
    { label: 'Total Runs', a: pA.runs, b: pB.runs, higherBetter: true, numA: pA.runs, numB: pB.runs },
    { label: 'Batting Avg', a: pA.batting_average, b: pB.batting_average, higherBetter: true, numA: Number(pA.batting_average), numB: Number(pB.batting_average) },
    { label: 'Strike Rate', a: pA.batting_strike_rate, b: pB.batting_strike_rate, higherBetter: true, numA: Number(pA.batting_strike_rate), numB: Number(pB.batting_strike_rate) },
    { label: 'Sixes (6s)', a: pA.sixes, b: pB.sixes, higherBetter: true, numA: pA.sixes, numB: pB.sixes },
    { label: 'Wickets', a: pA.wickets, b: pB.wickets, higherBetter: true, numA: pA.wickets, numB: pB.wickets },
    {
      label: 'Economy',
      a: Number(pA.overs_bowled || 0) > 0 ? pA.bowling_economy : '—',
      b: Number(pB.overs_bowled || 0) > 0 ? pB.bowling_economy : '—',
      higherBetter: false,
      numA: Number(pA.overs_bowled || 0) > 0 ? Number(pA.bowling_economy || 0) : 999,
      numB: Number(pB.overs_bowled || 0) > 0 ? Number(pB.bowling_economy || 0) : 999,
    },
  ];

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="text-lg font-black text-[#102D24] flex items-center gap-2">
          <ArrowLeftRight size={18} className="text-[#16A36A]" />
          <span>Player Head-to-Head Comparison</span>
        </h2>
        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
          Tournament Stats
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <select
          value={pA.id}
          onChange={(e) => setPlayerAId(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 font-black text-[#102D24] bg-[#F4F7F5]"
        >
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>
        <select
          value={pB.id}
          onChange={(e) => setPlayerBId(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 font-black text-[#102D24] bg-[#F4F7F5]"
        >
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>
      </div>

      <div className="divide-y divide-slate-100 text-xs sm:text-sm">
        {rows.map((r) => {
          const aWins = r.higherBetter ? r.numA > r.numB : r.numA < r.numB;
          const bWins = r.higherBetter ? r.numB > r.numA : r.numB < r.numA;
          return (
            <div key={r.label} className="grid grid-cols-3 py-2.5 items-center text-center">
              <span className={`font-black ${aWins ? 'text-[#16A36A]' : 'text-[#102D24]'}`}>{r.a}</span>
              <span className="text-[11px] font-bold uppercase text-slate-500">{r.label}</span>
              <span className={`font-black ${bWins ? 'text-[#16A36A]' : 'text-[#102D24]'}`}>{r.b}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
