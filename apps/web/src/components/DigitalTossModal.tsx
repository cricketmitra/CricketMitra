'use client';

import React, { useState } from 'react';
import {
  X,
  Share2,
  CheckCircle2,
  RefreshCw,
  Coins,
  ShieldAlert,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface DigitalTossModalProps {
  isOpen: boolean;
  onClose: () => void;
  team1Name?: string;
  team2Name?: string;
  matchTitle?: string;
  onTossComplete?: (result: {
    winnerTeam: string;
    decision: 'bat' | 'bowl';
    announcement: string;
  }) => void;
}

export function DigitalTossModal({
  isOpen,
  onClose,
  team1Name = 'Sarotiya Super Kings',
  team2Name = 'Godda Warriors',
  matchTitle = 'SPL 2026 • Match 7',
  onTossComplete,
}: DigitalTossModalProps) {
  const [callingTeam, setCallingTeam] = useState<string>(team1Name);
  const [callChoice, setCallChoice] = useState<'heads' | 'tails'>('heads');
  const [isFlipping, setIsFlipping] = useState(false);
  const [tossResult, setTossResult] = useState<'heads' | 'tails' | null>(null);
  const [winnerTeam, setWinnerTeam] = useState<string | null>(null);
  const [decision, setDecision] = useState<'bat' | 'bowl' | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleFlipCoin = () => {
    setIsFlipping(true);
    setTossResult(null);
    setWinnerTeam(null);
    setDecision(null);

    setTimeout(() => {
      const outcome: 'heads' | 'tails' = Math.random() < 0.5 ? 'heads' : 'tails';
      setTossResult(outcome);
      setIsFlipping(false);

      const otherTeam = callingTeam === team1Name ? team2Name : team1Name;
      const won = callChoice === outcome ? callingTeam : otherTeam;
      setWinnerTeam(won);
    }, 1800);
  };

  const handleSelectDecision = (dec: 'bat' | 'bowl') => {
    setDecision(dec);
    if (winnerTeam && onTossComplete) {
      onTossComplete({
        winnerTeam,
        decision: dec,
        announcement: getWhatsAppAnnouncement(dec),
      });
    }
  };

  const getWhatsAppAnnouncement = (dec = decision) => {
    if (!winnerTeam || !dec) return '';
    return (
      `🪙 *OFFICIAL TOSS UPDATE - ${matchTitle}* 🪙\n` +
      `📍 Venue: Sarotiya High School Ground, Mahagama\n` +
      `-----------------------------------------\n` +
      `👑 *${winnerTeam}* won the toss and elected to *${dec.toUpperCase()} FIRST*!\n` +
      `⚔️ Matchup: ${team1Name} vs ${team2Name}\n` +
      `📲 Live Ball-by-Ball Scorecard: http://cricketmitra.in/live\n` +
      `#CricketMitra #SPL2026`
    );
  };

  const copyAnnouncement = () => {
    navigator.clipboard.writeText(getWhatsAppAnnouncement());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#102D24] to-[#166534] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-amber-400/20 text-amber-300 rounded-xl">
              <Coins size={22} />
            </span>
            <div>
              <h3 className="font-black text-base sm:text-lg">Ground Digital Coin Toss Room</h3>
              <p className="text-xs text-emerald-200">{matchTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-emerald-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Captain Calling Configuration */}
          {!winnerTeam && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Calling Captain / Team at the Pitch
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCallingTeam(team1Name)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold truncate transition-all ${
                      callingTeam === team1Name
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {team1Name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCallingTeam(team2Name)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold truncate transition-all ${
                      callingTeam === team2Name
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {team2Name}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Captain&#39;s Coin Call
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCallChoice('heads')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-black transition-all ${
                      callChoice === 'heads'
                        ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    HEADS (हेड)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCallChoice('tails')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-black transition-all ${
                      callChoice === 'tails'
                        ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    TAILS (टेल)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3D Animated Coin Arena */}
          <div className="bg-gradient-to-b from-slate-900 to-[#102D24] rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center justify-center relative overflow-hidden shadow-inner min-h-[220px]">
            <div className="absolute top-2 right-3 text-[10px] font-mono text-emerald-400/80">
              Umpire Verified RNG
            </div>

            {/* The Coin */}
            <div
              className={`w-28 h-28 rounded-full border-4 border-amber-300 bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-slate-950 shadow-2xl flex flex-col items-center justify-center transition-all ${
                isFlipping
                  ? 'animate-spin scale-110 duration-300'
                  : 'hover:scale-105'
              }`}
            >
              <div className="w-24 h-24 rounded-full border-2 border-dashed border-amber-600 flex flex-col items-center justify-center">
                <span className="text-2xl font-black">
                  {isFlipping ? '🪙' : tossResult ? (tossResult === 'heads' ? 'HEAD' : 'TAIL') : 'TOSS'}
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-900">
                  {isFlipping ? 'Spinning...' : tossResult ? (tossResult === 'heads' ? 'हेड' : 'टेल') : 'SPL 2026'}
                </span>
              </div>
            </div>

            {/* Spin CTA */}
            {!winnerTeam && (
              <button
                type="button"
                disabled={isFlipping}
                onClick={handleFlipCoin}
                className="mt-6 flex items-center gap-2 bg-[#16A36A] hover:bg-emerald-600 disabled:bg-slate-700 text-white font-black text-xs sm:text-sm px-6 py-2.5 rounded-2xl shadow-lg active:scale-95 transition-all"
              >
                <RefreshCw size={16} className={isFlipping ? 'animate-spin' : ''} />
                <span>{isFlipping ? 'Spinning Coin in Air...' : 'SPIN COIN (टॉस उछालें)'}</span>
              </button>
            )}

            {/* Winner Announcement inside Arena */}
            {winnerTeam && (
              <div className="mt-4 animate-fadeIn space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                  🪙 Toss Winner Declared!
                </span>
                <h4 className="text-lg sm:text-xl font-black text-white">{winnerTeam}</h4>
                <p className="text-xs text-emerald-300">
                  Call was {callChoice.toUpperCase()} • Result was {tossResult?.toUpperCase()}
                </p>
              </div>
            )}
          </div>

          {/* Toss Winner Decision Phase */}
          {winnerTeam && (
            <div className="space-y-4 animate-fadeIn">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Captain&#39;s Decision: What will {winnerTeam} do first?
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelectDecision('bat')}
                    className={`p-3.5 rounded-2xl border-2 text-center transition-all ${
                      decision === 'bat'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-black shadow-md scale-102'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold'
                    }`}
                  >
                    <span className="text-xl block mb-1">🏏</span>
                    <span className="text-xs sm:text-sm block">BAT FIRST</span>
                    <span className="text-[10px] text-slate-500 font-normal">पहले बल्लेबाजी</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectDecision('bowl')}
                    className={`p-3.5 rounded-2xl border-2 text-center transition-all ${
                      decision === 'bowl'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-black shadow-md scale-102'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold'
                    }`}
                  >
                    <span className="text-xl block mb-1">⚾</span>
                    <span className="text-xs sm:text-sm block">BOWL FIRST</span>
                    <span className="text-[10px] text-slate-500 font-normal">पहले गेंदबाजी</span>
                  </button>
                </div>
              </div>

              {/* Ready Announcement Copy */}
              {decision && (
                <div className="p-3.5 bg-slate-900 text-emerald-300 rounded-2xl text-xs font-mono space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800 pb-1.5">
                    <span>📢 WhatsApp Match Day Announcement</span>
                    <span className="text-amber-400 font-bold">Ready</span>
                  </div>
                  <p className="line-clamp-2">{getWhatsAppAnnouncement()}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2">
                {decision && (
                  <button
                    type="button"
                    onClick={copyAnnouncement}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 rounded-xl shadow active:scale-95 transition-all"
                  >
                    <Share2 size={14} />
                    <span>{copied ? 'Copied Announcement!' : 'Share WhatsApp'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFlipCoin}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-100 flex items-center gap-1"
                  title="Re-Toss"
                >
                  <RefreshCw size={13} />
                  <span>Re-Toss</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 bg-[#102D24] hover:bg-emerald-900 text-white font-black text-xs py-2.5 rounded-xl transition-all"
                >
                  Confirm & Go to Match
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
