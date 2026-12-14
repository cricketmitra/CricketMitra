'use client';

import React, { useState } from 'react';
import { Users, X, ShieldCheck } from 'lucide-react';

interface SquadPlayerItem {
  name?: string;
  full_name?: string;
  role?: string;
  playing_role?: string;
  batting_style?: string;
  bowling_style?: string;
  profile_photo_url?: string;
  is_playing_xi?: boolean;
  is_captain?: boolean;
  is_vice_captain?: boolean;
}

export interface ApprovedTeamReg {
  id: string;
  team_name: string;
  captain_name: string;
  city_village?: string;
  logo_url?: string | null;
  squad?: SquadPlayerItem[];
}

export default function ParticipatingTeamsGrid({ teams }: { teams: ApprovedTeamReg[] }) {
  const [selectedTeam, setSelectedTeam] = useState<ApprovedTeamReg | null>(null);

  const hasValidMedia = (u?: string | null) =>
    Boolean(u && (u.startsWith('http') || u.startsWith('data:image')) && !u.includes('/favicon.svg'));

  const squadList = selectedTeam?.squad || [];
  const playingXi = squadList.filter((p) => p.is_playing_xi !== false).slice(0, 11);
  const bench = squadList.filter((p) => !playingXi.includes(p));

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs pt-1">
        {teams.map((reg) => (
          <button
            key={reg.id}
            type="button"
            onClick={() => setSelectedTeam(reg)}
            className="text-left p-3.5 rounded-xl bg-[#F4F7F5] border-2 border-slate-200 hover:border-[#16A36A] transition-all flex items-center justify-between gap-2.5 group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {hasValidMedia(reg.logo_url) ? (
                <img
                  src={reg.logo_url!}
                  alt={reg.team_name}
                  className="w-10 h-10 rounded-lg object-cover border border-emerald-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[#102D24] text-[#F4B942] font-black text-xs flex items-center justify-center shrink-0">
                  {(reg.team_name || 'TM').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-black text-[#102D24] group-hover:text-[#16A36A] truncate">
                  {reg.team_name}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Capt: {reg.captain_name}
                  {reg.city_village ? ` • ${reg.city_village}` : ''}
                </div>
              </div>
            </div>
            <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black text-[10px] shrink-0">
              {reg.squad?.length || 0} Players →
            </span>
          </button>
        ))}
      </div>

      {selectedTeam && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-2 border-[#102D24] max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#102D24] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <ShieldCheck size={20} className="text-[#F4B942] shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-black text-base truncate">{selectedTeam.team_name}</h3>
                  <p className="text-[11px] text-emerald-200 truncate">
                    Captain: {selectedTeam.captain_name} • {squadList.length} Squad Members
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTeam(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Playing XI */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-md">
                    Playing XI ({playingXi.length})
                  </span>
                </div>
                {playingXi.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    Playing XI not finalized yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {playingXi.map((p, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-[#102D24] truncate flex items-center gap-1.5">
                            <span>{p.name || p.full_name || `Player ${idx + 1}`}</span>
                            {p.is_captain && (
                              <span className="px-1.5 py-0.5 rounded bg-[#102D24] text-[#F4B942] text-[9px] font-black">
                                C
                              </span>
                            )}
                            {p.is_vice_captain && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[9px] font-black">
                                VC
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {p.role || p.playing_role || 'Player'}
                            {p.batting_style ? ` • ${p.batting_style}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bench / Substitutes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
                    Bench / Substitutes ({bench.length})
                  </span>
                </div>
                {bench.length === 0 ? (
                  <p className="text-xs text-slate-400">No bench players listed.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {bench.map((p, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-slate-700 truncate">
                            {p.name || p.full_name || `Sub ${idx + 1}`}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {p.role || p.playing_role || 'Substitute'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
