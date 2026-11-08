'use client';

import React, { useState } from 'react';
import { Newspaper, Copy, Check, X, Printer, Sparkles, Languages, Share2 } from 'lucide-react';
import { generateNewspaperReport, MatchSummaryData } from '../lib/cricketAiService';

export interface AiMatchReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchData?: Partial<MatchSummaryData>;
}

export function AiMatchReportModal({
  isOpen,
  onClose,
  matchData,
}: AiMatchReportModalProps) {
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const sampleMatch: MatchSummaryData = {
    tournamentName: matchData?.tournamentName || 'Sarotiya Premier League 2026',
    matchNumber: matchData?.matchNumber || 'Match 7 (Group A)',
    venue: matchData?.venue || 'Gandhi Maidan, Sarotiya, Mahagama (Godda)',
    teamA: matchData?.teamA || {
      name: 'Sarotiya Super Kings',
      score: 168,
      wickets: 4,
      overs: '16.0',
      topBatter: { name: 'Md. Faisal', runs: 68, balls: 28, fours: 5, sixes: 4 },
      topBowler: { name: 'Alok Kumar', wickets: 3, runs: 18, overs: '4.0' },
    },
    teamB: matchData?.teamB || {
      name: 'Mahagama Stars',
      score: 150,
      wickets: 7,
      overs: '16.0',
      topBatter: { name: 'Vicky Singh', runs: 42, balls: 26, fours: 4, sixes: 2 },
      topBowler: { name: 'Praveen Das', wickets: 2, runs: 28, overs: '3.0' },
    },
    result: 'Sarotiya Super Kings won by 18 runs',
    winnerTeam: 'Sarotiya Super Kings',
    margin: '18 runs',
    manOfTheMatch: matchData?.manOfTheMatch || {
      name: 'Md. Faisal',
      team: 'Sarotiya Super Kings',
      performance: '68 runs (28b, 4x6, 5x4) & 1 catch',
      points: 113,
    },
    date: 'Sunday, 15 March 2026',
  };

  const report = generateNewspaperReport(sampleMatch, lang);

  const handleCopy = async () => {
    try {
      const fullText = `${report.headline}\n${report.subheading}\n\n${report.articleBody}\n\n${report.socialSnippet}`;
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-emerald-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto text-white">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <span>AI Newspaper & Press Release Generator</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Dainik Jagran / Prabhat Khabar Ready
                </span>
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language Switcher Tabs */}
        <div className="flex items-center justify-between px-6 pt-4 pb-2 border-b border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <Languages className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-400">Select Language Edition:</span>
          </div>
          <div className="inline-flex rounded-xl bg-slate-800 p-1 border border-slate-700">
            <button
              onClick={() => setLang('hi')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-all ${
                lang === 'hi' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              हिन्दी (Hindi Press)
            </button>
            <button
              onClick={() => setLang('en')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-all ${
                lang === 'en' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              English Bulletin
            </button>
          </div>
        </div>

        {/* Newspaper Article Preview */}
        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
          <div className="bg-slate-950/70 p-5 sm:p-6 rounded-2xl border border-slate-800 space-y-3 font-serif">
            {/* Dateline */}
            <div className="text-[11px] text-emerald-400 font-sans font-bold uppercase tracking-wider">
              PRESS RELEASE • {sampleMatch.venue}
            </div>

            {/* Headline */}
            <h2 className="text-xl sm:text-2xl font-black text-white leading-snug">
              {report.headline}
            </h2>

            {/* Subheading */}
            <h4 className="text-xs sm:text-sm text-slate-300 font-sans italic border-l-2 border-emerald-500 pl-3 py-0.5">
              {report.subheading}
            </h4>

            {/* Body */}
            <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-line leading-relaxed pt-2 font-sans">
              {report.articleBody}
            </div>

            {/* Social Snippet */}
            <div className="mt-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/20 font-sans text-xs text-emerald-300">
              <span className="font-bold block text-[10px] uppercase text-emerald-400 mb-1">
                WhatsApp Status & Twitter/X Snippet:
              </span>
              {report.socialSnippet}
            </div>
          </div>
        </div>

        {/* Action Bottom Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 p-4 sm:p-6 bg-slate-800/80 border-t border-slate-700">
          <button
            onClick={handleCopy}
            className="w-full sm:flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-lg active:scale-95"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-slate-950" />
                Copied to Clipboard!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Full Press Release
              </>
            )}
          </button>

          <button
            onClick={handlePrint}
            className="w-full sm:w-auto flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm bg-slate-700 hover:bg-slate-600 text-white transition-all border border-slate-600 active:scale-95"
          >
            <Printer className="w-4 h-4" />
            Print Article
          </button>
        </div>
      </div>
    </div>
  );
}
