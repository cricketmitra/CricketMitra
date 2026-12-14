'use client';

import React, { useState } from 'react';
import { Award, Calendar, MapPin, Printer, Share2, Trophy, X } from 'lucide-react';
import { formatDateDMY } from '../lib/dateUtils';

interface TournamentPosterModalProps {
  name: string;
  slug: string;
  venue: string;
  startDate: string;
  endDate: string;
  overs: number;
  entryFee: number;
  prizeFirst: number;
  prizeSecond: number;
  trophyText?: string;
  logoUrl?: string | null;
}

export default function TournamentPosterModal({
  name,
  slug,
  venue,
  startDate,
  endDate,
  overs,
  entryFee,
  prizeFirst,
  prizeSecond,
  trophyText,
  logoUrl,
}: TournamentPosterModalProps) {
  const [open, setOpen] = useState(false);

  const registerUrl = `https://cricketmitra.vercel.app/tournament/${slug}/register`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(registerUrl)}`;
  const waMsg =
    `🏆 *${name}* — CricketMitra\n` +
    `📍 ${venue}\n` +
    `📅 ${formatDateDMY(startDate)} – ${formatDateDMY(endDate)} (${overs} Overs)\n` +
    `🥇 1st Prize: ₹${prizeFirst.toLocaleString('en-IN')}\n` +
    `🥈 2nd Prize: ${prizeSecond > 0 ? `₹${prizeSecond.toLocaleString('en-IN')}` : 'Trophy'}\n` +
    `💳 Entry Fee: ${entryFee > 0 ? `₹${entryFee.toLocaleString('en-IN')}` : 'FREE'}\n\n` +
    `Join Team Now: ${registerUrl}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full text-center bg-[#F4B942] hover:bg-amber-400 text-[#102D24] font-black py-2 px-3 rounded-xl text-[11px] transition-colors flex items-center justify-center gap-1.5"
      >
        <Share2 size={13} />
        <span>Share Tournament Poster</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-2 border-[#102D24] max-w-md w-full overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 bg-[#102D24] text-white">
              <span className="text-xs font-black uppercase tracking-wider text-[#F4B942]">
                CricketMitra Official Poster
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 bg-gradient-to-br from-[#091E16] via-[#102D24] to-[#163F33] text-white space-y-4 text-center">
              <div className="flex flex-col items-center gap-2">
                {logoUrl && (logoUrl.startsWith('http') || logoUrl.startsWith('data:image')) ? (
                  <img
                    src={logoUrl}
                    alt={name}
                    className="w-16 h-16 rounded-xl object-cover border-2 border-[#F4B942] bg-white"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#F4B942] text-[#102D24] flex items-center justify-center font-black text-xl">
                    <Trophy size={26} />
                  </div>
                )}
                <h3 className="text-xl font-black tracking-tight text-white">{name}</h3>
                <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-emerald-200 font-semibold">
                  <span className="flex items-center gap-1">
                    <MapPin size={12} className="text-[#F4B942]" />
                    {venue}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar size={12} className="text-[#F4B942]" />
                    {formatDateDMY(startDate)} – {formatDateDMY(endDate)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-white/10 rounded-xl p-3 border border-white/15">
                <div>
                  <div className="text-[10px] font-bold text-amber-300 uppercase">1st Prize</div>
                  <div className="text-base font-black text-white">
                    ₹{prizeFirst.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="border-x border-white/15 px-1">
                  <div className="text-[10px] font-bold text-emerald-200 uppercase">2nd Prize</div>
                  <div className="text-base font-black text-white">
                    {prizeSecond > 0 ? `₹${prizeSecond.toLocaleString('en-IN')}` : 'Trophy'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-emerald-200 uppercase">Entry Fee</div>
                  <div className="text-base font-black text-[#F4B942]">
                    {entryFee > 0 ? `₹${entryFee.toLocaleString('en-IN')}` : 'FREE'}
                  </div>
                </div>
              </div>

              {trophyText && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4B942]/20 border border-[#F4B942]/40 text-[#F4B942] text-xs font-extrabold">
                  <Award size={13} />
                  <span>{trophyText}</span>
                </div>
              )}

              <div className="bg-white rounded-xl p-3 inline-flex flex-col items-center gap-1.5">
                <img src={qrUrl} alt="Registration QR" className="w-28 h-28" />
                <span className="text-[10px] font-black text-[#102D24] uppercase tracking-wider">
                  Scan to Register Team ({overs} Overs)
                </span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(waMsg)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-center py-2.5 px-3 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white font-black text-xs"
              >
                Share on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs flex items-center gap-1"
              >
                <Printer size={14} />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
