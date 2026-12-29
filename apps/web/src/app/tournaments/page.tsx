import React from 'react';
import Link from 'next/link';
import TournamentCard from '../../components/TournamentCard';
import TournamentsHeaderHostButton from '../../components/TournamentsHeaderHostButton';
import { getTournaments } from '../../lib/supabaseClient';
import { Trophy, Filter, Search, PlusCircle } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Cricket Tournaments – Live, Upcoming & Completed',
  description:
    'Browse live, upcoming, and completed local & tennis ball cricket tournaments on CricketMitra. Check fixtures, prizes, rules, points tables, and join teams.',
  alternates: { canonical: '/tournaments' },
};

export default async function TournamentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; ball?: string; city?: string; fee?: string; timing?: string }>;
}) {
  const params = await searchParams;
  const statusFilter = params?.status || 'all';
  const ballFilter = params?.ball || 'all';
  const cityFilter = params?.city || 'all';
  const feeFilter = params?.fee || 'all';
  const timingFilter = params?.timing || 'all';
  const query = params?.q?.toLowerCase() || '';

  const allTournaments = await getTournaments();
  const availableCities = Array.from(
    new Set(
      allTournaments
        .map((t) => String((t as any).city || t.venue_name?.split(',').pop() || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 6);
  const hasActiveFilters =
    ballFilter !== 'all' || cityFilter !== 'all' || feeFilter !== 'all' || timingFilter !== 'all' || Boolean(query);

  const publicTournaments = allTournaments.filter((t) => {
    const isHiddenFromPublic =
      t.status === 'draft' ||
      (t.status as string) === 'pending_approval' ||
      t.status === 'cancelled' ||
      (t.status as string) === 'rejected' ||
      t.status === 'hidden' ||
      t.status === 'suspended';
    return !isHiddenFromPublic;
  });

  const tabCounts = {
    all: publicTournaments.length,
    live: publicTournaments.filter((t) => t.status === 'ongoing').length,
    registration_open: publicTournaments.filter((t) => t.status === 'registration_open').length,
    published: publicTournaments.filter((t) => t.status === 'published').length,
    completed: publicTournaments.filter((t) => t.status === 'completed').length,
  };

  const filteredTournaments = publicTournaments.filter((t) => {
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'live'
        ? t.status === 'ongoing'
        : t.status === statusFilter;
    const matchesBall =
      ballFilter === 'all'
        ? true
        : ballFilter === 'leather_ball'
        ? t.ball_type === 'leather_ball' || (t.ball_type as string) === 'leather'
        : t.ball_type === ballFilter;
    const matchesCity =
      cityFilter === 'all'
        ? true
        : String(t.venue_name || '').toLowerCase().includes(cityFilter.toLowerCase());
    const entryFeeVal = Number((t as any).entry_fee || 0);
    const matchesFee =
      feeFilter === 'all'
        ? true
        : feeFilter === 'free'
        ? entryFeeVal === 0
        : entryFeeVal > 0;
    const timingVal = String((t as any).timing_mode || (t as any).match_timing || 'Day');
    const matchesTiming =
      timingFilter === 'all' ? true : timingVal.toLowerCase() === timingFilter.toLowerCase();
    const matchesQuery = query
      ? String(t.name || '').toLowerCase().includes(query) ||
        String(t.venue_name || '').toLowerCase().includes(query)
      : true;
    return matchesStatus && matchesBall && matchesCity && matchesFee && matchesTiming && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
            Grassroots Tournaments Directory
          </div>
          <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
            Cricket Tournaments
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Browse active, upcoming, and past local tournaments nationwide.
          </p>
        </div>

        <TournamentsHeaderHostButton />
      </div>

      {/* Live Search Bar */}
      <form action="/tournaments" method="GET" className="flex items-center gap-2">
        <input type="hidden" name="status" value={statusFilter} />
        <input type="hidden" name="ball" value={ballFilter} />
        <input type="hidden" name="city" value={cityFilter} />
        <input type="hidden" name="fee" value={feeFilter} />
        <input type="hidden" name="timing" value={timingFilter} />
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            name="q"
            defaultValue={params?.q || ''}
            placeholder="Search by tournament name, ground, or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:border-[#16A36A] shadow-xs"
          />
        </div>
        <button
          type="submit"
          className="cm-btn-secondary !text-xs sm:!text-sm shrink-0"
        >
          Search
        </button>
      </form>

      {/* Compact Status Tabs — wraps cleanly on mobile without clipping */}
      <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-200">
        {[
          { label: `All (${tabCounts.all})`, value: 'all', href: '/tournaments' },
          { label: `Live (${tabCounts.live})`, value: 'live', href: '/tournaments?status=live' },
          { label: `Open (${tabCounts.registration_open})`, value: 'registration_open', href: '/tournaments?status=registration_open' },
          { label: `Upcoming (${tabCounts.published})`, value: 'published', href: '/tournaments?status=published' },
          { label: `Completed (${tabCounts.completed})`, value: 'completed', href: '/tournaments?status=completed' },
        ].map((tab) => {
          const isActive = statusFilter === tab.value;
          return (
            <Link
              key={tab.value}
              href={tab.href}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all active:scale-95 ${
                isActive
                  ? 'bg-[#102D24] text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Sleek Collapsible Filter Bar — unified brand colors, keeps tournaments above the fold */}
      <details
        open={hasActiveFilters || undefined}
        className="group bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden text-xs"
      >
        <summary className="list-none cursor-pointer px-4 py-2.5 flex items-center justify-between gap-2 select-none hover:bg-slate-50 transition-colors">
          <div className="flex items-center gap-2 font-bold text-[#102D24]">
            <Filter size={14} className="text-[#16A36A] shrink-0" />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#102D24] text-[10px] font-black">
                {[ballFilter !== 'all', feeFilter !== 'all', timingFilter !== 'all', cityFilter !== 'all'].filter(Boolean).length} active
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {hasActiveFilters && (
              <Link
                href={statusFilter === 'all' ? '/tournaments' : `/tournaments?status=${statusFilter}`}
                className="text-[11px] font-bold text-red-600 hover:underline"
              >
                Reset
              </Link>
            )}
            <span className="text-[11px] font-semibold text-slate-400 group-open:rotate-180 transition-transform">
              ▾
            </span>
          </div>
        </summary>

        <div className="px-4 pb-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Ball Type */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-500 text-[10.5px] uppercase tracking-wider block">Ball Type</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'All', value: 'all' },
                { label: 'Green Tennis', value: 'green_tennis' },
                { label: 'Red Tennis', value: 'red_tennis' },
                { label: 'Leather', value: 'leather_ball' },
              ].map((b) => (
                <Link
                  key={b.value}
                  href={`/tournaments?status=${statusFilter}&ball=${b.value}&city=${cityFilter}&fee=${feeFilter}&timing=${timingFilter}`}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    ballFilter === b.value
                      ? 'bg-[#102D24] text-white'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {b.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Entry Fee */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-500 text-[10.5px] uppercase tracking-wider block">Entry Fee</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'All', value: 'all' },
                { label: 'Free', value: 'free' },
                { label: 'Paid', value: 'paid' },
              ].map((f) => (
                <Link
                  key={f.value}
                  href={`/tournaments?status=${statusFilter}&ball=${ballFilter}&city=${cityFilter}&fee=${f.value}&timing=${timingFilter}`}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    feeFilter === f.value
                      ? 'bg-[#102D24] text-white'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Timing */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-500 text-[10.5px] uppercase tracking-wider block">Match Timing</span>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'Day', 'Day-Night', 'Night'].map((tm) => (
                <Link
                  key={tm}
                  href={`/tournaments?status=${statusFilter}&ball=${ballFilter}&city=${cityFilter}&fee=${feeFilter}&timing=${tm}`}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    timingFilter === tm
                      ? 'bg-[#102D24] text-white'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tm === 'all' ? 'All' : tm}
                </Link>
              ))}
            </div>
          </div>

          {/* Dynamic Cities from Real Tournaments */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-500 text-[10.5px] uppercase tracking-wider block">City / Location</span>
            <div className="flex flex-wrap gap-1.5">
              {['all', ...availableCities].map((c) => (
                <Link
                  key={c}
                  href={`/tournaments?status=${statusFilter}&ball=${ballFilter}&city=${encodeURIComponent(c)}&fee=${feeFilter}&timing=${timingFilter}`}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    cityFilter === c
                      ? 'bg-[#102D24] text-white'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {c === 'all' ? 'All Cities' : c}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </details>

      {/* Grid of Tournaments */}
      {filteredTournaments.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTournaments.map((tournament) => (
            <TournamentCard key={tournament.id} tournament={tournament} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 space-y-3">
          <Trophy size={40} className="mx-auto text-slate-300" />
          <h3 className="text-base font-bold text-slate-700">No Tournaments Found</h3>
          <p className="text-xs text-slate-500">
            No tournaments found matching the selected filter.
          </p>
        </div>
      )}
    </div>
  );
}
