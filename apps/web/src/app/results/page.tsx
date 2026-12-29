import React from 'react';
import Link from 'next/link';
import { ListChecks, MapPin, CalendarDays } from 'lucide-react';
import { getAllMatches } from '../../lib/supabaseClient';
import { formatDateDMY } from '../../lib/dateUtils';
import { EmptyStateCard } from '../../components/UiStates';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Recent Results',
  description: 'Completed grassroots cricket match results and scorecard links.',
  alternates: { canonical: '/results' },
};

export default async function ResultsPage() {
  const matches = await getAllMatches();
  const completed = matches
    .filter((m) => m.status === 'completed')
    .sort((a, b) => String(b.match_date || '').localeCompare(String(a.match_date || '')));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <header className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-action)]">
          <ListChecks className="w-4 h-4" aria-hidden="true" /> Match Results
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)]">Recent Results</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Completed matches with recorded winners. Open a match for the full scorecard.
        </p>
      </header>

      {completed.length === 0 ? (
        <EmptyStateCard
          title="No completed matches yet"
          subtitle="Results published by scorers and organizers will appear here."
          actionLabel="View Upcoming Matches"
          actionHref="/matches"
        />
      ) : (
        <div className="space-y-3">
          {completed.slice(0, 60).map((m) => {
            const teamA = (m as any).team_a_name || 'Team A';
            const teamB = (m as any).team_b_name || 'Team B';
            const marginText = String(m.win_margin || '').trim();
            const marginLower = marginText.toLowerCase();
            const resultType = String((m as any).result_type || '').toLowerCase();
            const isTie = resultType === 'tie' || marginLower.includes('tied');
            const isNoResult =
              resultType === 'no_result' ||
              marginLower.includes('no result') ||
              marginLower.includes('abandoned') ||
              marginLower.includes('cancelled');
            const winner = !isTie && !isNoResult
              ? (m.winner_team_id === m.team_a_id
                  ? teamA
                  : m.winner_team_id === m.team_b_id
                  ? teamB
                  : null)
              : null;
            const badgeText = isTie
              ? 'Match Tied'
              : isNoResult
              ? (marginText || 'No Result')
              : winner
              ? `Winner: ${winner}`
              : 'Result Recorded';
            const marginClean =
              winner && marginLower.startsWith(winner.toLowerCase())
                ? marginText.slice(winner.length).trim()
                : marginText;
            const dateLabel = m.match_date ? formatDateDMY(m.match_date) : '';
            return (
              <Link
                key={m.id}
                href={`/match/${m.id}`}
                className="cm-card-interactive block p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-action)]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    {m.round_name && !m.round_name.toLowerCase().includes(' vs ') && (
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-0.5">
                        {m.round_name}
                      </div>
                    )}
                    <div className="font-black text-sm sm:text-base text-[var(--text-primary)] flex flex-wrap items-center gap-1.5">
                      <span className={winner === teamA ? 'text-[var(--brand-action)]' : 'text-[var(--text-primary)]'}>
                        {teamA}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-muted)]">vs</span>
                      <span className={winner === teamB ? 'text-[var(--brand-action)]' : 'text-[var(--text-primary)]'}>
                        {teamB}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {m.venue || 'Cricket Ground'}
                      </span>
                      {dateLabel && dateLabel !== 'TBD' && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                          <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {dateLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                        winner
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : isTie
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {badgeText}
                    </div>
                    {marginClean && (
                      <div className="text-[11px] text-[var(--text-muted)] mt-1">{marginClean}</div>
                    )}
                    {(m as any).player_of_the_match_name && (
                      <div className="text-[11px] font-bold text-amber-700 mt-1">
                        🏅 MOTM: {(m as any).player_of_the_match_name}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
