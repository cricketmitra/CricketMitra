'use client';

import React, { useState } from 'react';
import { Share2, Check } from 'lucide-react';

interface MatchShareButtonProps {
  matchId: string;
  teamA: string;
  teamB: string;
  scoreSummary?: string;
  statusLabel?: string;
  venue?: string;
}

export default function MatchShareButton({
  matchId,
  teamA,
  teamB,
  scoreSummary,
  statusLabel,
  venue,
}: MatchShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = () => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/match/${matchId}`
        : `https://cricketmitra.live/match/${matchId}`;

    const lines = [
      `🏏 *${teamA} vs ${teamB}*`,
      statusLabel ? `Status: ${statusLabel}` : '',
      scoreSummary ? `Score: ${scoreSummary}` : '',
      venue ? `Venue: ${venue}` : '',
      `Live Scorecard: ${url}`,
    ].filter(Boolean);

    const text = lines.join('\n');
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className="flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
    >
      {copied ? <Check size={14} /> : <Share2 size={14} />}
      <span>{copied ? 'Copied & Shared' : 'Share on WhatsApp'}</span>
    </button>
  );
}
