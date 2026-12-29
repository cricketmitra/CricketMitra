'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';

interface MatchCountdownBadgeProps {
  matchDate?: string | null;
  status?: string | null;
}

export default function MatchCountdownBadge({ matchDate, status }: MatchCountdownBadgeProps) {
  const [countdown, setCountdown] = useState<string>('');
  const [formattedDate, setFormattedDate] = useState<string>('');

  useEffect(() => {
    if (!matchDate) return;
    const target = new Date(matchDate);
    if (isNaN(target.getTime())) return;

    const fmt = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const parts = Object.fromEntries(fmt.formatToParts(target).map((p) => [p.type, p.value]));
    setFormattedDate(`${parts.day}/${parts.month}/${parts.year} • ${parts.hour}:${parts.minute} ${(parts.dayPeriod || '').toUpperCase()}`);

    const st = (status || '').toLowerCase();
    if (['live', 'in_progress', 'innings_break', 'super_over', 'toss', 'completed', 'abandoned', 'cancelled', 'no_result'].includes(st)) {
      setCountdown('');
      return;
    }

    const updateTimer = () => {
      const diffMs = target.getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdown('Starting Soon');
        return false;
      }
      const totalSec = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSec / 86400);
      const hrs = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, '0');
      const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
      const secs = String(totalSec % 60).padStart(2, '0');
      setCountdown(days > 0 ? `Starts in ${days}d ${hrs}h ${mins}m` : `Starts in ${hrs}h ${mins}m ${secs}s`);
      return days === 0;
    };

    const needsSecondTick = updateTimer();
    const id = setInterval(updateTimer, needsSecondTick ? 1000 : 60000);
    return () => clearInterval(id);
  }, [matchDate, status]);

  if (!formattedDate && !countdown) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 text-[11px]">
      {formattedDate && (
        <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
          <Calendar className="w-3.5 h-3.5 text-[#16A36A]" />
          <span>{formattedDate}</span>
        </span>
      )}
      {countdown && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 font-extrabold text-[10px]">
          <Clock className="w-3 h-3" />
          <span>{countdown}</span>
        </span>
      )}
    </div>
  );
}
