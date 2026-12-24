import React from 'react';
import { CloudSun, Sunset, ExternalLink } from 'lucide-react';

interface MatchWeatherNoteProps {
  venue?: string | null;
  matchDate?: string | null;
}

export default function MatchWeatherNote({ venue, matchDate }: MatchWeatherNoteProps) {
  const venueLabel = (venue || 'Cricket Ground').trim();
  const weatherSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`${venueLabel} weather today`)}`;

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5 text-sky-950 min-w-0">
        <CloudSun size={18} className="text-sky-600 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <div className="font-black text-[#102D24] truncate">
            Match Day Ground Weather • {venueLabel}
          </div>
          <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {matchDate && <span>Date: {matchDate}</span>}
            <span className="inline-flex items-center gap-1">
              <Sunset size={12} className="text-amber-600" aria-hidden="true" />
              <span>IST Sunset ~5:15–5:45 PM (plan overs accordingly)</span>
            </span>
          </div>
        </div>
      </div>
      <a
        href={weatherSearchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sky-200 text-sky-800 font-bold hover:bg-sky-100 transition-colors shrink-0"
      >
        <span>Check Live Rain Forecast</span>
        <ExternalLink size={12} aria-hidden="true" />
      </a>
    </div>
  );
}
