'use client';

import React, { useState } from 'react';
import { ShieldCheck, QrCode, Download, X, User, Phone, MapPin, Award, CheckCircle2 } from 'lucide-react';

export interface PlayerIdCardProps {
  isOpen: boolean;
  onClose: () => void;
  player?: {
    id: string;
    fullName: string;
    jerseyNumber: number;
    teamName: string;
    role: string;
    battingStyle: string;
    bowlingStyle: string;
    locality: string;
    aadhaarVerified: boolean;
    registrationDate: string;
    statsSummary: {
      matches: number;
      runs: number;
      wickets: number;
      highestScore: number;
    };
  };
}

export function PlayerIdCardModal({
  isOpen,
  onClose,
  player = {
    id: 'PL-GODDA-2026-084',
    fullName: 'Md. Faisal',
    jerseyNumber: 18,
    teamName: 'Sarotiya Super Kings',
    role: 'All-Rounder',
    battingStyle: 'Right-Hand Bat',
    bowlingStyle: 'Right-Arm Fast Medium',
    locality: 'Sarotiya, Mahagama (Godda, Jharkhand - 814165)',
    aadhaarVerified: true,
    registrationDate: 'January 2026',
    statsSummary: {
      matches: 24,
      runs: 684,
      wickets: 19,
      highestScore: 84,
    },
  },
}: PlayerIdCardProps) {
  const [downloading, setDownloading] = useState(false);

  if (!isOpen) return null;

  const handlePrint = () => {
    setDownloading(true);
    setTimeout(() => {
      window.print();
      setDownloading(false);
    }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-md bg-slate-900 border border-emerald-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-white text-sm sm:text-base">Official Digital Player ID Card</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Card Body */}
        <div className="p-4 sm:p-6">
          <div 
            id="player-id-card-render"
            className="relative rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 border-2 border-emerald-500/50 shadow-2xl p-5 text-white overflow-hidden"
          >
            {/* Top decorative stripes */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-400" />
            
            {/* Organization Crest & ID Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-sm">
                  CM
                </div>
                <div>
                  <h4 className="text-xs font-black tracking-wider text-emerald-400 uppercase">CricketMitra Verified</h4>
                  <p className="text-[9px] text-slate-400">Bihar & Jharkhand Grassroots League</p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Verified Pass
                </span>
              </div>
            </div>

            {/* Player Info Row */}
            <div className="flex items-center gap-4 py-4">
              {/* Photo & Jersey Number */}
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-0.5 shadow-lg">
                  <div className="w-full h-full rounded-[14px] bg-slate-800 flex items-center justify-center text-slate-300">
                    <User className="w-10 h-10 text-emerald-400" />
                  </div>
                </div>
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center border-2 border-slate-900 shadow">
                  #{player.jerseyNumber}
                </span>
              </div>

              {/* Bio & Details */}
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-black text-white truncate">{player.fullName}</h3>
                <p className="text-xs font-semibold text-emerald-400 truncate">{player.teamName}</p>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                    {player.role}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                    {player.battingStyle}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-4 gap-1.5 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-center mb-3">
              <div>
                <span className="text-[9px] text-slate-400 uppercase block">Matches</span>
                <span className="text-sm font-black text-white">{player.statsSummary.matches}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase block">Runs</span>
                <span className="text-sm font-black text-emerald-400">{player.statsSummary.runs}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase block">Wickets</span>
                <span className="text-sm font-black text-amber-400">{player.statsSummary.wickets}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase block">HS</span>
                <span className="text-sm font-black text-white">{player.statsSummary.highestScore}</span>
              </div>
            </div>

            {/* Career Milestone Badges */}
            {(player.statsSummary.runs >= 500 || player.statsSummary.wickets >= 25) && (
              <div className="flex flex-wrap gap-1.5 pb-3 border-b border-slate-800">
                {player.statsSummary.runs >= 1000 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[9px] font-black uppercase">
                    👑 1,000+ Runs Club
                  </span>
                )}
                {player.statsSummary.runs >= 500 && player.statsSummary.runs < 1000 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[9px] font-black uppercase">
                    🏏 500+ Runs Milestone
                  </span>
                )}
                {player.statsSummary.wickets >= 50 && (
                  <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/50 text-purple-300 text-[9px] font-black uppercase">
                    🎯 50+ Wickets Elite
                  </span>
                )}
                {player.statsSummary.wickets >= 25 && player.statsSummary.wickets < 50 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/50 text-blue-300 text-[9px] font-black uppercase">
                    🎳 25+ Wickets Star
                  </span>
                )}
              </div>
            )}

            {/* Locality & Verification Hash */}
            <div className="space-y-1 text-[11px] text-slate-300 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{player.locality}</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Player Reg ID:</span>
                <span className="font-mono text-emerald-300 font-bold">{player.id}</span>
              </div>
            </div>

            {/* Anti-Fraud QR Code & Umpire Pass */}
            <div className="flex items-center justify-between pt-3">
              <div className="flex-1 pr-3">
                <span className="text-[10px] font-bold text-slate-200 block">Digital Player QR Pass</span>
                <p className="text-[9px] text-slate-400 mt-0.5">
                  Scan at match toss to verify player profile and confirm Playing XI team eligibility.
                </p>
              </div>

              {/* Styled SVG QR Code Simulation */}
              <div className="w-16 h-16 p-1.5 rounded-xl bg-white flex items-center justify-center shrink-0 shadow">
                <svg viewBox="0 0 24 24" className="w-full h-full text-slate-950" fill="currentColor">
                  <path d="M2 2h8v8H2V2zm2 2v4h4V4H4zm10-2h8v8h-8V2zm2 2v4h4V4h-4zM2 14h8v8H2v-8zm2 2v4h4v-4H4zm14 2h2v2h-2v-2zm-4-4h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm-2 4h4v2h-4v-2zM5 5h2v2H5V5zm12 0h2v2h-2V5zM5 17h2v2H5v-2z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center gap-3 p-4 sm:p-6 bg-slate-800/80 border-t border-slate-700">
          <button
            onClick={handlePrint}
            disabled={downloading}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-lg active:scale-95"
          >
            <Download className="w-4 h-4 text-slate-950" />
            {downloading ? 'Preparing ID Card...' : 'Print / Download ID Card'}
          </button>
          <button
            onClick={onClose}
            className="py-3 px-4 rounded-xl font-semibold text-sm bg-slate-700 hover:bg-slate-600 text-white transition-all active:scale-95"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
