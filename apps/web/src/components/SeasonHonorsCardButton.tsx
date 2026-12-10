'use client';

import React from 'react';
import { ImageDown } from 'lucide-react';

interface SeasonHonorsCardButtonProps {
  orangeCapName: string;
  orangeCapRuns: number;
  purpleCapName: string;
  purpleCapWickets: number;
  sixesLeaderName: string;
  sixesCount: number;
  localityLabel: string;
}

export default function SeasonHonorsCardButton({
  orangeCapName,
  orangeCapRuns,
  purpleCapName,
  purpleCapWickets,
  sixesLeaderName,
  sixesCount,
  localityLabel,
}: SeasonHonorsCardButtonProps) {
  const handleDownload = () => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 0, 1350);
    grad.addColorStop(0, '#0B1F19');
    grad.addColorStop(0.55, '#102D24');
    grad.addColorStop(1, '#071410');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = '#F4B942';
    ctx.lineWidth = 10;
    ctx.strokeRect(42, 42, 996, 1266);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4B942';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('CRICKETMITRA • SEASON HONORS', 540, 145);

    ctx.fillStyle = '#86EFAC';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(localityLabel.toUpperCase(), 540, 205);

    const drawBox = (y: number, badge: string, color: string, name: string, stat: string) => {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(100, y, 880, 240);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.strokeRect(100, y, 880, 240);

      ctx.fillStyle = color;
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(badge, 540, y + 60);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText(name || 'TBD', 540, y + 135);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(stat, 540, y + 195);
    };

    drawBox(280, '🧢 ORANGE CAP (MOST RUNS)', '#FB923C', orangeCapName, `${orangeCapRuns} Runs`);
    drawBox(570, '🧢 PURPLE CAP (MOST WICKETS)', '#C084FC', purpleCapName, `${purpleCapWickets} Wickets`);
    drawBox(860, '💥 SIXES KING (SEASON MVP)', '#F4B942', sixesLeaderName, `${sixesCount} Sixes`);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '26px sans-serif';
    ctx.fillText('cricketmitra.vercel.app', 540, 1230);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `cricketmitra-season-honors.png`;
    a.click();
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      className="flex items-center gap-1.5 bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black px-3.5 py-2 rounded-xl shadow-xs transition-colors cursor-pointer"
      title="Download Season Honors PNG (Orange Cap, Purple Cap, MVP)"
    >
      <ImageDown size={14} />
      <span>Season Honors PNG</span>
    </button>
  );
}
