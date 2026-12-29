import React from 'react';
import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { getTournaments, getStandings } from '../../lib/supabaseClient';
import PointsTable from '../../components/PointsTable';
import { EmptyStateCard } from '../../components/UiStates';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Points Tables',
  description: 'Live grassroots cricket tournament standings, points and net run rate.',
  alternates: { canonical: '/points' },
};

export default async function PointsPage() {
  const tournaments = await getTournaments();
  const standingsByTournament = await Promise.all(
    tournaments.slice(0, 12).map(async (t) => ({ tournament: t, standings: await getStandings(t.id) }))
  );
  const withStandings = standingsByTournament.filter((item) => item.standings.length > 0);

  return (
    <div className="max-w-7xl mx-auto px-2.5 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
      <header className="space-y-1.5 px-1 sm:px-0">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-action)]">
          <Trophy className="w-4 h-4" aria-hidden="true" /> Official Standings
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)]">Points Tables</h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
          Standings calculated only from completed, recorded match results.
        </p>
      </header>

      {withStandings.length === 0 ? (
        <EmptyStateCard
          title="No points tables yet"
          subtitle="Standings appear here as soon as completed matches have recorded results."
          actionLabel="Browse Tournaments"
          actionHref="/tournaments"
        />
      ) : (
        <div className="space-y-6">
          {withStandings.map(({ tournament, standings }) => (
            <section
              key={tournament.id}
              className="cm-card p-2.5 sm:p-5 space-y-3 sm:space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 sm:px-0">
                <h2 className="font-black text-sm sm:text-base text-[var(--text-primary)]">{tournament.name}</h2>
                <Link
                  href={`/tournament/${tournament.slug || tournament.id}`}
                  className="text-xs font-bold text-[var(--brand-action)] hover:underline"
                >
                  View Tournament →
                </Link>
              </div>
              <PointsTable standings={standings} tournamentName={tournament.name} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
