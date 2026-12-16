import React from 'react';
import Link from 'next/link';
import { ListChecks, MapPin } from 'lucide-react';
import { getAllMatches } from '../../lib/supabaseClient';
import { EmptyStateCard } from '../../components/UiStates';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Recent Results | CricketMitra',
  description: 'Completed grassroots cricket match results and scorecard links.',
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
            const winner =
              m.winner_team_id === m.team_a_id
                ? teamA
                : m.winner_team_id === m.team_b_id
                ? teamB
                : null;
            return (
              <Link
                key={m.id}
                href={`/match/${m.id}`}
                className="block bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-4 hover:border-[var(--brand-action)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-action)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-black text-sm sm:text-base text-[var(--text-primary)]">
                      {teamA} vs {teamB}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {m.venue || 'Cricket Ground'}
                      </span>
                      <span>{m.match_date || ''}</span>
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-xs font-extrabold text-[var(--brand-action)]">
                      {winner ? `${winner} won` : 'Result recorded'}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{m.win_margin || 'Completed'}</div>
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
