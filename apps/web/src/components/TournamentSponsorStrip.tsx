import React from 'react';
import Link from 'next/link';
import { Megaphone } from 'lucide-react';

interface SponsorItem {
  name: string;
  tagline?: string;
  logo_url?: string;
}

interface TournamentSponsorStripProps {
  tournamentName: string;
  sponsors?: SponsorItem[];
}

export default function TournamentSponsorStrip({
  tournamentName,
  sponsors = [],
}: TournamentSponsorStripProps) {
  const validSponsors = sponsors.filter((s) => s && s.name && s.name.trim().length > 0);

  return (
    <div className="cm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-50/70 via-white to-emerald-50/60">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#F4B942]/20 border border-[#F4B942]/40 flex items-center justify-center text-amber-800 shrink-0">
          <Megaphone size={18} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-widest text-amber-800">
            Official Tournament Partner Slot
          </div>
          {validSponsors.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 mt-1">
              {validSponsors.map((sp, idx) => (
                <span
                  key={`${sp.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-black text-[#102D24] shadow-xs"
                >
                  {sp.logo_url && (
                    <img
                      src={sp.logo_url}
                      alt={sp.name}
                      className="w-4 h-4 rounded object-cover"
                    />
                  )}
                  <span>{sp.name}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-600 font-medium truncate">
              Sponsor banner available for {tournamentName} — feature your local brand on live scorecards.
            </p>
          )}
        </div>
      </div>

      {validSponsors.length === 0 && (
        <Link
          href="/contact"
          className="cm-btn-outline !text-xs !py-2 shrink-0 self-start sm:self-auto"
        >
          Become a Sponsor
        </Link>
      )}
    </div>
  );
}
