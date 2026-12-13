'use client';

import React, { useState } from 'react';
import { FileText, Image as ImageIcon, Share2, QrCode, X, Copy, Check } from 'lucide-react';
import type { Tournament, Match } from '../shared/types/index';

interface TournamentExportActionsProps {
  tournament: Tournament;
  matches: Match[];
}

export default function TournamentExportActions({
  tournament,
  matches,
}: TournamentExportActionsProps) {
  const [showQrModal, setShowQrModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const registerUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/tournament/${tournament.slug}/register`
      : `https://cricketmitra.vercel.app/tournament/${tournament.slug}/register`;
  const handleDownloadPoster = () => {
    const matchLines = matches
      .slice(0, 4)
      .map(
        (m, i) =>
          `<text x="60" y="${250 + i * 38}" fill="#E2E8F0" font-size="16" font-weight="bold" font-family="sans-serif">${
            i + 1
          }. ${m.team_a_name} vs ${m.team_b_name} (${m.round_name || 'Match'})</text>`
      )
      .join('');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
      <rect width="800" height="460" rx="24" fill="#102D24"/>
      <rect x="16" y="16" width="768" height="428" rx="18" fill="none" stroke="#F4B942" stroke-width="3"/>
      <text x="60" y="70" fill="#16A36A" font-size="16" font-weight="900" font-family="sans-serif">CRICKETMITRA OFFICIAL TOURNAMENT</text>
      <text x="60" y="115" fill="#FFFFFF" font-size="32" font-weight="900" font-family="sans-serif">${tournament.name.replace(/&/g, '&amp;')}</text>
      <text x="60" y="150" fill="#F4B942" font-size="18" font-weight="bold" font-family="sans-serif">1st Prize: Rs. ${tournament.prize_first.toLocaleString('en-IN')} | 2nd Prize: Rs. ${(tournament.prize_second || 0).toLocaleString('en-IN')} | Entry: Rs. ${tournament.entry_fee.toLocaleString('en-IN')}</text>
      <text x="60" y="185" fill="#A7F3D0" font-size="14" font-family="sans-serif">${tournament.start_date} to ${tournament.end_date} • ${tournament.overs} Overs</text>
      <line x1="60" y1="210" x2="740" y2="210" stroke="#16A36A" stroke-width="2"/>
      ${matchLines || '<text x="60" y="255" fill="#E2E8F0" font-size="16" font-family="sans-serif">Registrations Open Now!</text>'}
      <text x="60" y="415" fill="#F4B942" font-size="14" font-weight="bold" font-family="sans-serif">Contact Organizer: ${tournament.contact_number}</text>
    </svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tournament.slug}-poster.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#102D24] border border-slate-200 text-xs font-black shadow-sm transition-colors"
      >
        <FileText className="w-3.5 h-3.5 text-[#16A36A]" />
        <span>Print / Save PDF</span>
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(
          `🏆 *${tournament.name}*\n📍 ${tournament.venue_name}\n🥇 1st Prize: ₹${tournament.prize_first} | 🥈 2nd Prize: ₹${tournament.prize_second || 0}\n💰 Entry Fee: ₹${tournament.entry_fee} • ${tournament.overs} Overs\n\nRegister Your Team: ${registerUrl}`
        )}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#16A36A] hover:bg-[#128254] text-white text-xs font-black shadow-sm transition-colors"
      >
        <Share2 className="w-3.5 h-3.5" />
        <span>WhatsApp Share</span>
      </a>

      <button
        type="button"
        onClick={handleDownloadPoster}
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black shadow-sm transition-colors"
      >
        <ImageIcon size={15} />
        <span>Download Match Poster</span>
      </button>

      <a
        href={`https://wa.me/?text=${encodeURIComponent(
          `🏆 *${tournament.name}*\n📍 ${tournament.venue_name}\n📅 ${tournament.start_date} - ${tournament.end_date}\n🥇 1st Prize: ₹${tournament.prize_first.toLocaleString('en-IN')}\nRegister / View Fixtures: ${typeof window !== 'undefined' ? window.location.href : ''}`
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black shadow-sm transition-colors"
      >
        <Share2 size={15} />
        <span>Share on WhatsApp</span>
      </a>

      <button
        type="button"
        onClick={() => setShowQrModal(true)}
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#102D24] hover:bg-emerald-950 text-white text-xs font-black shadow-sm transition-colors cursor-pointer"
      >
        <QrCode size={15} className="text-[#F4B942]" />
        <span>QR Join Invite</span>
      </button>

      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 text-center shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-[#102D24]">Team Join QR &amp; Invite</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Share this invite with Team Captains to join <strong>{tournament.name}</strong>:
            </p>
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-mono break-all text-[#102D24]">
              {registerUrl}
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(registerUrl).catch(() => {});
                setCopiedInvite(true);
                setTimeout(() => setCopiedInvite(false), 2000);
              }}
              className="w-full bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedInvite ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedInvite ? 'Invite Link Copied!' : 'Copy Team Join Link'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
