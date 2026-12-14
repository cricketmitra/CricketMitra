'use client';

import React from 'react';
import { StandingsRow } from '@cricketmitra/shared';
import { Trophy } from 'lucide-react';

interface PointsTableProps {
  standings: StandingsRow[];
  tournamentName?: string;
}

export default function PointsTable({
  standings,
  tournamentName = 'Sarotiya Premier League 2026',
}: PointsTableProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#102D24] text-white px-5 py-3.5 flex items-center justify-between">
        <h3 className="font-bold text-sm tracking-wide flex items-center gap-2">
          <Trophy size={16} className="text-amber-400" />
          <span>Tournament Standings & Points Table – {tournamentName}</span>
        </h3>
        <span className="text-xs text-amber-300 font-medium">Top 2 Teams Qualify for Semifinals</span>
      </div>

      <div className="overflow-x-auto no-scrollbar">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[11px]">
            <tr>
              <th className="py-3 px-3 text-center w-10">#</th>
              <th className="py-3 px-4">Team</th>
              <th className="py-3 px-2 text-center">P</th>
              <th className="py-3 px-2 text-center">W</th>
              <th className="py-3 px-2 text-center">L</th>
              <th className="py-3 px-3 text-center font-black text-slate-900">PTS</th>
              <th className="py-3 px-4 text-right">NRR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {standings.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 px-4 text-center text-xs text-slate-500 font-semibold">
                  Points table will update automatically as soon as tournament matches are completed.
                </td>
              </tr>
            ) : (
            standings.map((row, index) => {
              const isTopTwo = index < 2;
              const isQualified = isTopTwo && row.played > 0;
              const isEliminated =
                !isTopTwo &&
                row.played >= 3 &&
                standings[1] &&
                row.points + 2 < standings[1].points;
              const isPositiveNRR = row.net_run_rate >= 0;
              return (
                <tr
                  key={row.team_id}
                  className={`hover:bg-emerald-50/50 transition-colors ${
                    isTopTwo ? 'bg-emerald-50/20 font-medium' : ''
                  }`}
                >
                  <td className="py-3 px-3 text-center font-bold text-slate-500">
                    {row.rank}
                  </td>
                  <td className="py-3 px-4 font-bold text-[#102D24] flex items-center gap-2">
                    {isTopTwo && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#16A36A]"></span>
                    )}
                    <span>{row.team_name}</span>
                    <span className="text-xs text-slate-400 font-normal">({row.team_short_name})</span>
                    {isQualified && (
                      <span
                        title="Qualified for Knockouts"
                        className="text-[10px] font-black bg-emerald-600 text-white px-1.5 py-0.5 rounded"
                      >
                        Q
                      </span>
                    )}
                    {isEliminated && (
                      <span
                        title="Eliminated from Knockout Race"
                        className="text-[10px] font-black bg-red-100 text-red-700 border border-red-200 px-1.5 py-0.5 rounded"
                      >
                        E
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-2 text-center text-slate-700">{row.played}</td>
                  <td className="py-3 px-2 text-center text-emerald-700 font-bold">{row.won}</td>
                  <td className="py-3 px-2 text-center text-red-600">{row.lost}</td>
                  <td className="py-3 px-3 text-center font-black text-base text-[#102D24]">
                    {row.points}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono font-bold ${
                      isPositiveNRR ? 'text-emerald-700' : 'text-slate-600'
                    }`}
                  >
                    {isPositiveNRR ? `+${row.net_run_rate.toFixed(3)}` : row.net_run_rate.toFixed(3)}
                  </td>
                </tr>
              );
            })
            )}
          </tbody>
        </table>
      </div>
      <div className="bg-slate-50 px-4 py-2 border-t border-slate-100 text-[11px] text-slate-500 flex justify-between">
        <span>NRR = (Runs Scored / Overs Faced) - (Runs Conceded / Overs Bowled)</span>
        <span>Updated: Real-time sync</span>
      </div>
    </div>
  );
}
