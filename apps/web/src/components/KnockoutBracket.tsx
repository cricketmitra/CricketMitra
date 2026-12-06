import React from 'react';
import { Trophy } from 'lucide-react';
import { generateKnockoutFixtures, StandingEntry } from '@cricketmitra/shared';

interface KnockoutBracketProps {
  standings: StandingEntry[];
}

export default function KnockoutBracket({ standings }: KnockoutBracketProps) {
  const fixtures = generateKnockoutFixtures(standings);
  if (fixtures.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
          <Trophy size={20} className="text-[#F4B942]" />
          <span>Projected Knockout Bracket</span>
        </h2>
        <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-full">
          Auto-seeded by Points &amp; NRR
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {fixtures.map((f) => (
          <div
            key={f.round_name}
            className={`p-4 rounded-2xl border ${
              f.round_name === 'Grand Final'
                ? 'bg-[#102D24] text-white border-[#F4B942]'
                : 'bg-[#F4F7F5] text-[#102D24] border-slate-200'
            } space-y-2`}
          >
            <div
              className={`text-[10px] font-black uppercase tracking-wider ${
                f.round_name === 'Grand Final' ? 'text-[#F4B942]' : 'text-[#16A36A]'
              }`}
            >
              {f.round_name}
            </div>
            <div className="text-sm font-black">{f.team_a_name}</div>
            <div className="text-[11px] opacity-60 font-bold">vs</div>
            <div className="text-sm font-black">{f.team_b_name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
