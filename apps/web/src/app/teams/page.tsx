import React from 'react';
import Link from 'next/link';
import { getTeams } from '../../lib/supabaseClient';
import { Users, MapPin, ArrowRight, Search } from 'lucide-react';
import { EmptyStateCard } from '../../components/UiStates';

export const revalidate = 0;

export const metadata = {
  title: 'Cricket Teams & Squads Directory',
  description:
    'Explore registered cricket teams, captains, win-loss records, and squad lists across tournaments on CricketMitra.',
  alternates: { canonical: '/teams' },
};

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = (params?.q || '').trim().toLowerCase();
  const allTeams = await getTeams();
  const teams = query
    ? allTeams.filter(
        (t) =>
          String(t.name || '').toLowerCase().includes(query) ||
          String(t.city || '').toLowerCase().includes(query) ||
          String(t.district || '').toLowerCase().includes(query) ||
          String(t.captain_name || '').toLowerCase().includes(query)
      )
    : allTeams;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
            Registered Cricket Clubs
          </div>
          <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
            Teams
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Explore local cricket teams and clubs from Godda, Sarotiya, Mahagama, and nearby areas.
          </p>
        </div>

        <form action="/teams" method="get" className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              name="q"
              defaultValue={params?.q || ''}
              placeholder="Search team, village, captain..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white focus:border-[var(--brand-action)] focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          <button
            type="submit"
            className="cm-btn-secondary !py-2 !text-xs"
          >
            Search
          </button>
        </form>
      </div>

      {teams.length === 0 ? (
        <EmptyStateCard
          title={query ? `No teams matching "${params?.q}"` : 'No teams registered yet'}
          subtitle={
            query
              ? 'Try clearing your search or checking a different village or captain name.'
              : 'Teams added by organizers and captains will appear here.'
          }
          actionLabel={query ? 'Clear Search' : 'Browse Tournaments'}
          actionHref={query ? '/teams' : '/tournaments'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team) => (
            <div
              key={team.id}
              className="cm-card-interactive p-6 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black bg-emerald-100 text-[#102D24] px-2.5 py-1 rounded-lg">
                    {team.short_name}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {team.matches_played} Matches Played
                  </span>
                </div>

                <h3 className="text-xl font-black text-[#102D24] hover:text-[#16A36A] transition-colors">
                  {team.name}
                </h3>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-2">
                  <MapPin size={14} className="text-[#16A36A]" />
                  <span>{team.city}, {team.district}</span>
                </div>

                {team.captain_name && (
                  <div className="text-xs text-slate-600 mt-1">
                    Captain: <strong>{team.captain_name}</strong>
                  </div>
                )}
              </div>

              {/* Win/Loss metrics */}
              <div className="grid grid-cols-3 gap-2 bg-[#F4F7F5] p-3 rounded-2xl text-center text-xs">
                <div>
                  <div className="font-black text-slate-700">{team.matches_played}</div>
                  <div className="text-[10px] text-slate-400">Played</div>
                </div>
                <div>
                  <div className="font-black text-emerald-700">{team.matches_won}</div>
                  <div className="text-[10px] text-slate-400">Won</div>
                </div>
                <div>
                  <div className="font-black text-red-600">{team.matches_lost}</div>
                  <div className="text-[10px] text-slate-400">Lost</div>
                </div>
              </div>

              <Link
                href={`/team/${team.slug}`}
                className="cm-btn-secondary w-full !text-xs"
              >
                <span>View Team Roster</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
