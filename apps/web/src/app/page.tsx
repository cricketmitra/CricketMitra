import React from 'react';
import Link from 'next/link';
import LiveMatchCard from '../components/LiveMatchCard';
import LiveMatchTicker from '../components/LiveMatchTicker';
import { LiveMatchAutoRefresh } from '../components/LiveMatchAutoRefresh';
import TournamentCard from '../components/TournamentCard';
import MatchCountdownBadge from '../components/MatchCountdownBadge';
import PointsTable from '../components/PointsTable';
import HomeHeroRoleActions from '../components/HomeHeroRoleActions';
import TournamentDiscovery from '../components/TournamentDiscovery';
import {
  getTournaments,
  getAllMatches,
  getScoreSnapshot,
  getStandings,
  getPlayers,
  getTeams,
} from '../lib/supabaseClient';
import {
  Trophy,
  Activity,
  ArrowRight,
  BarChart2,
  Smartphone,
  ShieldCheck,
  Users,
  ListChecks,
  MapPin,
  CalendarDays,
} from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function SectionHeading({
  icon,
  title,
  href,
  linkLabel = 'View All',
}: {
  icon: React.ReactNode;
  title: string;
  href: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        {icon}
        <h2 className="text-lg sm:text-xl font-black text-[var(--text-primary)] truncate">{title}</h2>
      </div>
      <Link
        href={href}
        className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[var(--brand-action)] hover:underline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-action)] rounded"
      >
        <span>{linkLabel}</span>
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

export default async function HomePage() {
  const [tournaments, allMatches, players, teams] = await Promise.all([
    getTournaments(),
    getAllMatches(),
    getPlayers(),
    getTeams(),
  ]);

  const liveMatches = allMatches.filter((m) =>
    ['in_progress', 'toss', 'innings_break', 'super_over'].includes(m.status)
  );
  const upcomingMatches = allMatches
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => String(a.match_date || '').localeCompare(String(b.match_date || '')));
  const completedMatches = allMatches
    .filter((m) => m.status === 'completed')
    .sort((a, b) => String(b.match_date || '').localeCompare(String(a.match_date || '')));
  const upcomingTournaments = tournaments.filter(
    (t) => !['completed', 'cancelled', 'rejected', 'draft'].includes(String(t.status || ''))
  );
  const ongoingTournament = tournaments.find((t) => t.status === 'ongoing') || tournaments[0];
  const featuredLiveMatch = liveMatches[0] || null;
  const [snapshot, standings] = await Promise.all([
    featuredLiveMatch ? getScoreSnapshot(featuredLiveMatch.id) : Promise.resolve(null),
    ongoingTournament ? getStandings(ongoingTournament.id) : Promise.resolve([]),
  ]);

  const topBatsmen = [...players].sort((a, b) => b.runs - a.runs).slice(0, 3);
  const topBowlers = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 3);

  const renderMatchCard = (m: any) => {
    const isLive = ['in_progress', 'toss', 'innings_break', 'super_over'].includes(m.status);
    const teamA = m.team_a_name || 'Team A';
    const teamB = m.team_b_name || 'Team B';
    const winner = m.winner_team_id === m.team_a_id ? teamA : m.winner_team_id === m.team_b_id ? teamB : null;
    return (
      <Link
        key={m.id}
        href={`/match/${m.id}`}
        className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-4 hover:border-[var(--brand-action)] transition-colors space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-action)]"
      >
        <div className="flex items-center justify-between gap-2">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[var(--danger)] uppercase">
              <span className="w-2 h-2 rounded-full bg-[var(--danger)] animate-pulse" />
              LIVE
            </span>
          ) : m.status === 'completed' ? (
            <span className="text-[10px] font-extrabold uppercase text-[var(--text-muted)]">COMPLETED</span>
          ) : (
            <span className="text-[10px] font-extrabold uppercase text-[var(--brand-action)]">UPCOMING</span>
          )}
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">{m.overs || 10} Overs</span>
        </div>
        <div className="font-black text-sm text-[var(--text-primary)] line-clamp-1">
          {teamA} <span className="text-[var(--brand-gold)]">vs</span> {teamB}
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3 h-3" aria-hidden="true" /> {m.venue || 'Cricket Ground'}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="w-3 h-3" aria-hidden="true" />{' '}
            {m.match_date
              ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(m.match_date))
              : 'Date TBC'}
          </span>
        </div>
        {winner && (
          <div className="text-[11px] font-bold text-[var(--brand-action)]">
            {m.win_margin && String(m.win_margin).toLowerCase().includes(winner.toLowerCase())
              ? `🏆 ${m.win_margin}`
              : `🏆 ${winner} won${m.win_margin ? ` • ${m.win_margin}` : ''}`}
          </div>
        )}
        {!isLive && m.status === 'scheduled' && (
          <MatchCountdownBadge matchDate={m.match_date} status={m.status} />
        )}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <LiveMatchTicker liveMatches={liveMatches} upcomingMatches={upcomingMatches} />
      {/* Hero */}
      <section className="bg-gradient-to-br from-[var(--brand-emerald-dark)] via-[var(--brand-emerald)] to-[#143D30] text-white border-b border-emerald-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/80 border border-emerald-700/60 text-xs font-bold text-[var(--brand-gold)]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Grassroots Cricket Tournaments & Live Scoring</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.1]">
                Your Cricket,{' '}
                <span className="text-[var(--brand-gold)]">Your Community.</span>
              </h1>

              <p className="text-sm sm:text-base text-emerald-100/85 max-w-xl leading-relaxed">
                Discover local tournaments, follow live ball-by-ball scorecards, and manage squads, fixtures and payments securely in the CricketMitra Android app.
              </p>

              <HomeHeroRoleActions />

              <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-emerald-200/85">
                <Link
                  href="/download"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold transition-colors"
                >
                  <Smartphone className="w-4 h-4 text-[var(--brand-gold)]" aria-hidden="true" />
                  <span>Download Android App v2.0</span>
                </Link>
                <Link
                  href="/tournaments"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-emerald-100 font-semibold transition-colors"
                >
                  <Trophy className="w-4 h-4 text-[var(--brand-action)]" aria-hidden="true" />
                  <span>Browse {tournaments.length} Tournaments</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              {featuredLiveMatch && snapshot ? (
                <div className="bg-white/5 backdrop-blur-sm border border-white/15 rounded-3xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-red-400 uppercase tracking-wider">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      Live Match Center
                    </span>
                    <div className="flex items-center gap-2">
                      <LiveMatchAutoRefresh isLive={liveMatches.length > 0} />
                      <Link href="/live" className="text-xs font-bold text-[var(--brand-gold)] hover:underline">
                        All Live →
                      </Link>
                    </div>
                  </div>
                  <LiveMatchCard
                    snapshot={snapshot}
                    tournamentName={ongoingTournament?.name}
                    venueName={featuredLiveMatch.venue}
                  />
                </div>
              ) : (
                <div className="bg-white/5 border border-white/15 rounded-3xl p-6 space-y-4">
                  <div className="flex items-center gap-2 text-[var(--brand-gold)] font-extrabold text-sm">
                    <Activity className="w-4 h-4" aria-hidden="true" />
                    <span>Live Match Center</span>
                  </div>
                  <p className="text-sm text-emerald-100/80 leading-relaxed">
                    No live matches are in progress right now. Follow upcoming fixtures or explore active tournaments.
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="rounded-2xl bg-emerald-950/60 border border-emerald-800/50 p-3 text-center">
                      <div className="text-lg font-black text-white">{tournaments.length}</div>
                      <div className="text-[10px] text-emerald-300 font-semibold uppercase">Events</div>
                    </div>
                    <div className="rounded-2xl bg-emerald-950/60 border border-emerald-800/50 p-3 text-center">
                      <div className="text-lg font-black text-[var(--brand-gold)]">{upcomingMatches.length}</div>
                      <div className="text-[10px] text-emerald-300 font-semibold uppercase">Upcoming</div>
                    </div>
                    <div className="rounded-2xl bg-emerald-950/60 border border-emerald-800/50 p-3 text-center">
                      <div className="text-lg font-black text-[var(--brand-action)]">{teams.length}</div>
                      <div className="text-[10px] text-emerald-300 font-semibold uppercase">Teams</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        {/* 1. Live Matches */}
        <section className="space-y-4" aria-labelledby="home-live-heading">
          <div id="home-live-heading">
            <SectionHeading
              icon={<Activity className="w-5 h-5 text-[var(--danger)]" aria-hidden="true" />}
              title="Live Matches"
              href="/live"
              linkLabel="Live Center"
            />
          </div>
          {liveMatches.length === 0 ? (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-5 text-sm text-[var(--text-secondary)]">
              No matches are live at this moment. Check the upcoming schedule below.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {liveMatches.slice(0, 6).map(renderMatchCard)}
            </div>
          )}
        </section>

        {/* 2. Upcoming Tournaments */}
        <section className="space-y-4">
          <SectionHeading
            icon={<Trophy className="w-5 h-5 text-[var(--brand-gold)]" aria-hidden="true" />}
            title="Upcoming Tournaments"
            href="/tournaments"
            linkLabel="All Events"
          />
          {upcomingTournaments.length === 0 ? (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-5 text-sm text-[var(--text-secondary)]">
              No upcoming tournaments are listed yet. Organizers publish events from the Android app.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {upcomingTournaments.slice(0, 6).map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          )}
        </section>

        {/* 3. Upcoming Matches */}
        <section className="space-y-4">
          <SectionHeading
            icon={<CalendarDays className="w-5 h-5 text-[var(--brand-action)]" aria-hidden="true" />}
            title="Upcoming Matches"
            href="/matches"
            linkLabel="All Fixtures"
          />
          {upcomingMatches.length === 0 ? (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-5 text-sm text-[var(--text-secondary)]">
              No scheduled matches at the moment.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingMatches.slice(0, 6).map(renderMatchCard)}
            </div>
          )}
        </section>

        {/* 4. Recent Results */}
        <section className="space-y-4">
          <SectionHeading
            icon={<ListChecks className="w-5 h-5 text-[var(--text-muted)]" aria-hidden="true" />}
            title="Recent Results"
            href="/results"
            linkLabel="All Results"
          />
          {completedMatches.length === 0 ? (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-5 text-sm text-[var(--text-secondary)]">
              No completed match results yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {completedMatches.slice(0, 6).map(renderMatchCard)}
            </div>
          )}
        </section>

        {/* 5. Points Tables & Top Performers */}
        <section className="space-y-4">
          <SectionHeading
            icon={<BarChart2 className="w-5 h-5 text-[var(--brand-action)]" aria-hidden="true" />}
            title="Points Tables"
            href="/points"
            linkLabel="All Standings"
          />
          {standings.length === 0 && topBatsmen.length === 0 && topBowlers.length === 0 ? (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-5 text-sm text-[var(--text-secondary)]">
              Points tables appear once tournament matches are completed.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {standings.length > 0 && ongoingTournament && (
                <div className="lg:col-span-7 bg-[var(--surface)] rounded-3xl border border-[var(--border)] p-2.5 sm:p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4 px-1 sm:px-0">
                    <h3 className="font-black text-[var(--text-primary)] text-sm sm:text-base">
                      {ongoingTournament.name} — Points Table
                    </h3>
                    <Link
                      href={`/tournament/${ongoingTournament.slug || ongoingTournament.id}`}
                      className="text-xs font-bold text-[var(--brand-action)] hover:underline shrink-0"
                    >
                      Full Table →
                    </Link>
                  </div>
                  <PointsTable standings={standings} tournamentName={ongoingTournament.name} />
                </div>
              )}

              {(topBatsmen.length > 0 || topBowlers.length > 0) && (
                <div className="lg:col-span-5 bg-[var(--surface)] rounded-3xl border border-[var(--border)] p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BarChart2 className="w-4 h-4 text-[var(--brand-action)]" aria-hidden="true" />
                      <h3 className="font-black text-[var(--text-primary)] text-base">Top Performers</h3>
                    </div>
                    <Link href="/rankings" className="text-xs font-bold text-[var(--brand-action)] hover:underline">
                      Rankings →
                    </Link>
                  </div>
                  {topBatsmen.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                        Top Run Scorers
                      </p>
                      {topBatsmen.map((p, idx) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-[var(--brand-emerald)] text-[var(--brand-gold)] text-xs font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="text-sm font-bold text-[var(--text-primary)] truncate">{p.full_name}</span>
                          </div>
                          <span className="text-sm font-black text-[var(--brand-action)] shrink-0">{p.runs} runs</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {topBowlers.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                        Top Wicket Takers
                      </p>
                      {topBowlers.map((p, idx) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-[var(--success-bg)] text-[var(--text-primary)] text-xs font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="text-sm font-bold text-[var(--text-primary)] truncate">{p.full_name}</span>
                          </div>
                          <span className="text-sm font-black text-[var(--text-primary)] shrink-0">{p.wickets} wkts</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 6. Teams */}
        <section className="space-y-4">
          <SectionHeading
            icon={<Users className="w-5 h-5 text-[var(--brand-action)]" aria-hidden="true" />}
            title="Teams"
            href="/teams"
            linkLabel="All Teams"
          />
          {teams.length === 0 ? (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-5 text-sm text-[var(--text-secondary)]">
              Teams appear here after organizers approve tournament registrations.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.slice(0, 6).map((team: any) => (
                <Link
                  key={team.id}
                  href={team.slug ? `/team/${team.slug}` : '/teams'}
                  className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-4 flex items-center justify-between gap-3 hover:border-[var(--brand-action)] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-[var(--brand-emerald)] text-[var(--brand-gold)] font-black flex items-center justify-center shrink-0">
                      {String(team.name || 'T').slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="font-black text-sm text-[var(--text-primary)] truncate">{team.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {team.city || team.district || 'Local Team'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-[var(--brand-action)]">{team.matches_won ?? 0} W</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{team.matches_played ?? 0} Played</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* 7. Tournament Discovery */}
        <section className="space-y-4">
          <SectionHeading
            icon={<Trophy className="w-5 h-5 text-[var(--brand-gold)]" aria-hidden="true" />}
            title="Tournament Discovery"
            href="/tournaments"
            linkLabel="Open Directory"
          />
          <TournamentDiscovery
            tournaments={tournaments.map((t: any) => ({
              id: t.id,
              name: t.name,
              slug: t.slug,
              status: t.status,
              venue_name: t.venue_name,
              start_date: t.start_date,
              format: t.format,
              match_type: t.match_type,
            }))}
          />
        </section>
      </div>
    </div>
  );
}
