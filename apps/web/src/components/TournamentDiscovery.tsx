'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Trophy, ArrowRight } from 'lucide-react';

export interface DiscoveryTournament {
  id: string;
  name: string;
  slug: string;
  status?: string;
  venue_name?: string | null;
  start_date?: string | null;
  format?: string | null;
  match_type?: string | null;
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All Events' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'registration_open', label: 'Registration Open' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

export default function TournamentDiscovery({ tournaments }: { tournaments: DiscoveryTournament[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tournaments.filter((t) => {
      const statusOk = status === 'all' || String(t.status || '').toLowerCase() === status;
      if (!statusOk) return false;
      if (!q) return true;
      return [t.name, t.venue_name || '', t.format || '', t.match_type || '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [tournaments, query, status]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <label className="relative flex-1">
          <span className="sr-only">Search tournaments</span>
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tournament, venue or format..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-action)]"
          />
        </label>
        <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Filter tournaments by status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatus(f.value)}
              aria-pressed={status === f.value}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-action)] ${
                status === f.value
                  ? 'bg-[var(--brand-action)] text-white border-transparent'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--brand-action)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-xs text-[var(--text-secondary)]">
          No tournaments match this discovery filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filtered.map((t) => (
            <Link
              key={t.id}
              href={`/tournament/${t.slug || t.id}`}
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--brand-action)] transition-colors space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-action)]"
            >
              <div className="flex items-center justify-between gap-2">
                <Trophy className="w-4 h-4 text-[var(--brand-gold)]" aria-hidden="true" />
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--brand-action)]">
                  {String(t.status || 'upcoming').replace(/_/g, ' ')}
                </span>
              </div>
              <div className="font-black text-sm text-[var(--text-primary)] line-clamp-2">{t.name}</div>
              <div className="text-[11px] text-[var(--text-muted)] line-clamp-1">
                {t.venue_name || 'Venue TBC'} • {t.start_date || 'Dates TBC'}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--brand-action)]">
                View event <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
