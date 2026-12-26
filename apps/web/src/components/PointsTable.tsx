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
      <div className="bg-[#102D24] text-white px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
        <h3 className="font-bold text-xs sm:text-sm tracking-wide flex items-center gap-2">
          <Trophy size={15} className="text-amber-400 shrink-0" />
          <span className="leading-snug">{tournamentName}</span>
        </h3>
        <span className="text-[11px] text-amber-300 font-semibold shrink-0">
          Top 2 Qualify for Semifinals
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <table className="w-full table-fixed text-left text-[11px] sm:text-sm">
          <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px] sm:text-[11px]">
            <tr>
              <th className="py-2.5 pl-1.5 pr-0.5 text-center w-6 sm:w-9">#</th>
              <th className="py-2.5 px-1.5 sm:px-3">Team</th>
              <th className="py-2.5 px-0.5 text-center w-6 sm:w-9">P</th>
              <th className="py-2.5 px-0.5 text-center w-6 sm:w-9">W</th>
              <th className="py-2.5 px-0.5 text-center w-6 sm:w-9">L</th>
              <th className="py-2.5 px-0.5 text-center font-black text-slate-900 w-8 sm:w-11">PTS</th>
              <th className="py-2.5 pl-0.5 pr-2 sm:pr-3 text-right w-[56px] sm:w-[78px] whitespace-nowrap">NRR</th>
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
              const isQualified = isTopTwo && Number(row.played || 0) > 0;
              const isEliminated =
                !isTopTwo &&
                Number(row.played || 0) >= 3 &&
                standings[1] &&
                Number(row.points || 0) + 2 < Number(standings[1].points || 0);
              const nrr = Number(row.net_run_rate || 0);
              const isPositiveNRR = nrr >= 0;
              return (
                <tr
                  key={row.team_id}
                  className={`hover:bg-emerald-50/50 transition-colors ${
                    isTopTwo ? 'bg-emerald-50/30' : ''
                  }`}
                >
                  <td className="py-2.5 pl-1.5 pr-0.5 text-center font-black text-slate-500 tabular-nums">
                    {index + 1}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-3 font-bold text-[#102D24] min-w-0">
                    <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                      {isTopTwo && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A36A] shrink-0"></span>
                      )}
                      <span className="truncate leading-tight">{row.team_name}</span>
                      {row.team_short_name && (
                        <span className="hidden sm:inline text-[11px] text-slate-400 font-normal shrink-0">
                          ({row.team_short_name})
                        </span>
                      )}
                      {isQualified && (
                        <span
                          title="Qualified for Knockouts"
                          className="text-[8.5px] sm:text-[9px] font-black bg-emerald-600 text-white px-1 py-0.5 rounded shrink-0 leading-none"
                        >
                          Q
                        </span>
                      )}
                      {isEliminated && (
                        <span
                          title="Eliminated from Knockout Race"
                          className="text-[8.5px] sm:text-[9px] font-black bg-red-100 text-red-700 border border-red-200 px-1 py-0.5 rounded shrink-0 leading-none"
                        >
                          E
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-0.5 text-center text-slate-700 tabular-nums">{row.played}</td>
                  <td className="py-2.5 px-0.5 text-center text-emerald-700 font-bold tabular-nums">{row.won}</td>
                  <td className="py-2.5 px-0.5 text-center text-red-600 tabular-nums">{row.lost}</td>
                  <td className="py-2.5 px-0.5 text-center font-black text-xs sm:text-base text-[#102D24] tabular-nums">
                    {row.points}
                  </td>
                  <td
                    className={`py-2.5 pl-0.5 pr-2 sm:pr-3 text-right font-mono text-[10px] sm:text-sm font-bold tabular-nums whitespace-nowrap ${
                      isPositiveNRR ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {isPositiveNRR ? `+${nrr.toFixed(3)}` : nrr.toFixed(3)}
                  </td>
                </tr>
              );
            })
            )}
          </tbody>
        </table>
      </div>
      <div className="bg-slate-50 px-3 sm:px-4 py-2 border-t border-slate-100 text-[10px] sm:text-[11px] text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <span>NRR = (Runs/Overs Faced) − (Runs/Overs Bowled)</span>
        <span className="text-emerald-700 font-semibold shrink-0">Live sync</span>
      </div>
    </div>
  );
}
