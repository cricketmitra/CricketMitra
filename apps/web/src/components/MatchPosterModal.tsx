'use client';

import React, { useState } from 'react';
import { Share2, Download, Copy, Check, X, Trophy, Sparkles, MapPin, Calendar, Award } from 'lucide-react';

export interface MatchPosterProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName?: string;
  matchTitle?: string;
  locality?: string;
  date?: string;
  teamA?: {
    name: string;
    score: string;
    overs: string;
    logoColor?: string;
  };
  teamB?: {
    name: string;
    score: string;
    overs: string;
    logoColor?: string;
  };
  resultSummary?: string;
  manOfTheMatch?: {
    name: string;
    team: string;
    performance: string;
    points?: number;
  };
  sponsorName?: string;
}

export function MatchPosterModal({
  isOpen,
  onClose,
  tournamentName = 'Sarotiya Premier League 2026',
  matchTitle = 'Match 7 • Group A League',
  locality = 'Gandhi Maidan, Sarotiya, Mahagama (Godda)',
  date = 'Sunday, 15 March 2026',
  teamA = {
    name: 'Sarotiya Super Kings',
    score: '168/4',
    overs: '16.0 ov',
    logoColor: 'from-amber-500 to-yellow-600',
  },
  teamB = {
    name: 'Mahagama Stars',
    score: '150/7',
    overs: '16.0 ov',
    logoColor: 'from-blue-600 to-cyan-700',
  },
  resultSummary = 'Sarotiya Super Kings won by 18 runs',
  manOfTheMatch = {
    name: 'Md. Faisal',
    team: 'Sarotiya Super Kings',
    performance: '68 runs (28b, 4x6, 5x4) & 1 catch',
    points: 113,
  },
  sponsorName = 'Mahagama Auto & Sarotiya Traders',
}: MatchPosterProps) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getShortCode = (name: string) =>
    name
      .trim()
      .split(/\s+/)
      .map((w) => w[0] || '')
      .join('')
      .slice(0, 3)
      .toUpperCase() || 'TM';

  const whatsappMessage = `🏏 *CRICKETMITRA MATCH RESULT* 🏏
🏆 *${tournamentName}*
📍 ${locality}
🗓️ ${date}

⚔️ *${teamA.name}*: ${teamA.score} (${teamA.overs})
⚔️ *${teamB.name}*: ${teamB.score} (${teamB.overs})

🔥 *RESULT*: ${resultSummary}!

🌟 *MAN OF THE MATCH*:
🏅 *${manOfTheMatch.name}* (${manOfTheMatch.team})
📊 Performance: ${manOfTheMatch.performance} (MVP Points: ${manOfTheMatch.points})

Powered by: ${sponsorName}
🔗 View full scorecard & ball-by-ball replay:
https://cricketmitra.in/live`;

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const handlePrintDownload = () => {
    setDownloading(true);
    setTimeout(() => {
      window.print();
      setDownloading(false);
    }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-xl bg-slate-900 border border-emerald-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-white text-sm sm:text-base">Match Day Social Graphic & WhatsApp Ticker</h3>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Poster Canvas Preview */}
        <div className="p-4 sm:p-6">
          <div 
            id="cricketmitra-match-poster"
            className="relative p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 border-2 border-emerald-500/40 shadow-2xl text-white overflow-hidden"
          >
            {/* Background Texture & Watermark */}
            <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            
            {/* Poster Header */}
            <div className="flex items-start justify-between border-b border-emerald-500/20 pb-4 mb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  Official Match Result
                </div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">{tournamentName}</h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 mt-1">
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-emerald-400" /> {locality}</span>
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3 text-emerald-400" /> {date}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest block">CricketMitra</span>
                <span className="text-[9px] text-slate-400">Grassroots Cricket Hub</span>
              </div>
            </div>

            {/* Teams Duel Card */}
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-900/80 border border-slate-700/60 mb-5">
              {/* Team A */}
              <div className="text-center p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <span className="inline-block w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-600 text-white font-bold text-xs leading-8 shadow mb-1">
                  {getShortCode(teamA.name)}
                </span>
                <h4 className="font-bold text-sm text-white line-clamp-1">{teamA.name}</h4>
                <div className="text-2xl font-black text-emerald-300 mt-1">{teamA.score}</div>
                <div className="text-xs text-slate-400">{teamA.overs}</div>
              </div>

              {/* Team B */}
              <div className="text-center p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <span className="inline-block w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-600 text-white font-bold text-xs leading-8 shadow mb-1">
                  {getShortCode(teamB.name)}
                </span>
                <h4 className="font-bold text-sm text-white line-clamp-1">{teamB.name}</h4>
                <div className="text-2xl font-black text-slate-200 mt-1">{teamB.score}</div>
                <div className="text-xs text-slate-400">{teamB.overs}</div>
              </div>
            </div>

            {/* Victory Ribbon */}
            <div className="text-center py-2 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 text-white font-bold text-sm shadow-lg mb-5">
              🎉 {resultSummary}
            </div>

            {/* Man of the Match Spotlight */}
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400 shrink-0">
                  <Award className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Man of the Match</span>
                    <span className="px-1.5 py-0.2 text-[9px] font-semibold bg-amber-500/30 text-amber-200 rounded">
                      MVP {manOfTheMatch.points} pts
                    </span>
                  </div>
                  <div className="font-bold text-white text-sm sm:text-base">{manOfTheMatch.name}</div>
                  <div className="text-xs text-slate-300">{manOfTheMatch.performance}</div>
                </div>
              </div>
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            </div>

            {/* Footer / Sponsor Attribution */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-[11px] text-slate-400">
              <div>
                <span>Official Tournament Sponsor: </span>
                <span className="font-semibold text-slate-200">{sponsorName}</span>
              </div>
              <span className="text-emerald-400 font-mono text-[10px]">cricketmitra.in</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 p-4 sm:p-6 bg-slate-800/80 border-t border-slate-700">
          <button
            onClick={handleCopyWhatsApp}
            className="w-full sm:flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-lg active:scale-95"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-950" />
                Copied to WhatsApp!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy WhatsApp Score Ticker
              </>
            )}
          </button>

          <button
            onClick={handlePrintDownload}
            disabled={downloading}
            className="w-full sm:w-auto flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm bg-slate-700 hover:bg-slate-600 text-white transition-all active:scale-95 border border-slate-600"
          >
            <Download className="w-4 h-4" />
            {downloading ? 'Preparing...' : 'Print / Save Poster'}
          </button>
        </div>
      </div>
    </div>
  );
}
