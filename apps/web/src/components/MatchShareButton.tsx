'use client';
import { APP_BASE_URL } from '../lib/appUrl';

import React, { useState } from 'react';
import { Share2, Check, ImageDown } from 'lucide-react';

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
        : `${APP_BASE_URL}/match/${matchId}`;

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

  const handleDownloadStoryCard = () => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 0, 1920);
    grad.addColorStop(0, '#0B1F19');
    grad.addColorStop(0.55, '#102D24');
    grad.addColorStop(1, '#071410');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = '#F4B942';
    ctx.lineWidth = 10;
    ctx.strokeRect(48, 48, 984, 1824);

    ctx.fillStyle = '#F4B942';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CRICKETMITRA • MATCH STORY', 540, 200);

    ctx.fillStyle = '#16A36A';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText((statusLabel || 'LIVE MATCH').toUpperCase(), 540, 290);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 68px sans-serif';
    ctx.fillText(teamA, 540, 560);
    ctx.fillStyle = '#F4B942';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('VS', 540, 660);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 68px sans-serif';
    ctx.fillText(teamB, 540, 760);

    if (scoreSummary) {
      ctx.fillStyle = '#F4B942';
      ctx.font = 'bold 88px sans-serif';
      ctx.fillText(scoreSummary, 540, 1020);
    }

    if (venue) {
      ctx.fillStyle = '#A7F3D0';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText(venue, 540, 1220);
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = '30px sans-serif';
    ctx.fillText('cricketmitra.vercel.app', 540, 1740);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `cricketmitra-story-${matchId}.png`;
    a.click();
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleShare}
        className="flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
      >
        {copied ? <Check size={14} /> : <Share2 size={14} />}
        <span>{copied ? 'Copied & Shared' : 'Share on WhatsApp'}</span>
      </button>
      <button
        type="button"
        onClick={handleDownloadStoryCard}
        className="flex items-center gap-1.5 bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
        title="Download 1080x1920 WhatsApp / Instagram Story PNG"
      >
        <ImageDown size={14} />
        <span>Story PNG</span>
      </button>
    </div>
  );
}
