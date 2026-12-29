import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getTournamentBySlug,
  getStandings,
  getTeams,
  getAllMatches,
  getPlayers,
  getConfirmedTournamentAwards,
} from '../../../lib/supabaseClient';
import { getPublicApprovedRegistrations } from '../../../lib/serverPublicData';
import type { Metadata } from 'next';
import PointsTable from '../../../components/PointsTable';
import { TournamentRulesTabs } from '../../../components/TournamentRulesTabs';
import TournamentLeaderboardSection from '../../../components/TournamentLeaderboardSection';
import ParticipatingTeamsGrid from '../../../components/ParticipatingTeamsGrid';
import TournamentPosterModal from '../../../components/TournamentPosterModal';
import TournamentQrButton from '../../../components/TournamentQrButton';
import TournamentSponsorStrip from '../../../components/TournamentSponsorStrip';
import TournamentCapsTracker from '../../../components/TournamentCapsTracker';
import MatchCountdownBadge from '../../../components/MatchCountdownBadge';
import { formatDateDMY } from '../../../lib/dateUtils';
import {
  Trophy,
  Calendar,
  MapPin,
  Users,
  Award,
  Shield,
  Phone,
  FileText,
  Clock,
  ArrowRight,
} from 'lucide-react';

export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tournament = await getTournamentBySlug(slug);
  if (!tournament) return { title: 'Tournament' };
  const title = tournament.name;
  const description = `${String(tournament.format || 'tournament').toUpperCase()} (${tournament.overs || 10} Overs) at ${tournament.venue_name || 'Cricket Ground'} • 1st Prize ₹${Number(tournament.prize_first || 0).toLocaleString('en-IN')}`;
  const posterImg = tournament.banner_url || tournament.logo_url || '';
  const images = posterImg ? [{ url: posterImg, width: 1200, height: 630, alt: tournament.name }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/tournament/${slug}` },
    openGraph: { title, description, type: 'website', ...(images ? { images } : {}) },
    twitter: { card: 'summary_large_image', title, description, ...(posterImg ? { images: [posterImg] } : {}) },
  };
}

export default async function TournamentDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tournament = await getTournamentBySlug(slug);

  if (!tournament) {
    notFound();
  }

  const [standings, teams, matches, players, registrations, tournamentAwards] = await Promise.all([
    getStandings(tournament.id),
    getTeams(),
    getAllMatches(),
    getPlayers(tournament.id),
    getPublicApprovedRegistrations().catch(() => []),
    getConfirmedTournamentAwards(tournament.id),
  ]);

  const approvedTeams = registrations.filter(
    (r) => r.tournament_id === tournament.id && r.status === 'approved'
  );
  const joinedCount = approvedTeams.length;
  const teamLimit = tournament.team_limit || 16;
  const slotsLeft = Math.max(0, teamLimit - joinedCount);
  const joinedPct = Math.min(100, Math.round((joinedCount / Math.max(1, teamLimit)) * 100));

  const tournamentMatches = matches.filter((m) => m.tournament_id === tournament.id);
  const tournamentRules = Array.isArray(tournament.rules) ? tournament.rules.map(String) : [];
  const prizeFirst = Number(tournament.prize_first || 0);

  const hasValidMedia = (u?: string | null) =>
    Boolean(u && (u.startsWith('http') || u.startsWith('data:image')) && !u.includes('/favicon.svg'));
  const hasBanner = hasValidMedia(tournament.banner_url);
  const hasLogo = hasValidMedia(tournament.logo_url);
  const ballLabel =
    tournament.ball_type === 'green_tennis'
      ? 'Green Tennis Ball'
      : tournament.ball_type === 'red_tennis'
      ? 'Red Tennis Ball'
      : tournament.ball_type === 'leather_ball' || (tournament.ball_type as string) === 'leather'
      ? 'Leather Ball'
      : 'Tennis Ball';

  return (
    <div className="space-y-8 pb-16">
      {/* Tournament Hero Banner (clean 16:9 without text overlay) */}
      <div className="bg-[#102D24] text-white pt-6 pb-10 px-4 sm:px-6 lg:px-8 border-b border-emerald-900">
        <div className="max-w-7xl mx-auto space-y-6">
          {hasBanner && (
            <div className="w-full max-w-5xl mx-auto aspect-video rounded-3xl overflow-hidden border border-emerald-800/80 shadow-2xl bg-emerald-950">
              <img
                src={tournament.banner_url!}
                alt={tournament.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-[#16A36A] text-white text-xs font-black px-2.5 py-0.5 rounded-full uppercase">
              {String(tournament.status || 'upcoming').replace('_', ' ')}
            </span>
            <span className="bg-emerald-900 text-emerald-200 text-xs font-semibold px-2.5 py-0.5 rounded-full">
              {String(tournament.format || 'tournament').toUpperCase()} • {tournament.overs || 10} Overs
            </span>
            <span className="bg-[#F4B942] text-[#102D24] text-xs font-bold px-2.5 py-0.5 rounded-full">
              {ballLabel}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {hasLogo && (
              <img
                src={tournament.logo_url!}
                alt={`${tournament.name} logo`}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-[#F4B942] bg-emerald-950 shrink-0 shadow-lg"
              />
            )}
            <div className="space-y-1.5 min-w-0">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                {tournament.name}
              </h1>
              <p className="text-emerald-200 text-sm sm:text-base max-w-3xl leading-relaxed">
                {tournament.description}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-emerald-800/80 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-[#16A36A] shrink-0" />
              <span>{tournament.venue_name}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar size={18} className="text-[#16A36A] shrink-0" />
              <span>Start: {formatDateDMY(tournament.start_date)} • End: {formatDateDMY(tournament.end_date)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users size={18} className="text-[#16A36A] shrink-0" />
              <span>{joinedCount} / {tournament.team_limit} Teams Joined</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone size={18} className="text-[#F4B942] shrink-0" />
              <span>Organizer: {tournament.contact_number}</span>
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Prize Pool Spotlight Card */}
        <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 p-0.5 rounded-3xl shadow-lg">
          <div className="bg-[#102D24] rounded-[22px] p-6 text-white grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
            <div className="md:col-span-1 space-y-1">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-xs uppercase">
                <Trophy size={16} />
                <span>Prizes & Awards</span>
              </div>
              <div className="text-3xl font-black text-[#F4B942]">
                ₹{prizeFirst.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-emerald-200">
                {tournament.prize_details?.winner_trophy || 'First Prize + Grand Trophy'}
              </div>
            </div>

            <div className="border-l border-emerald-800 md:pl-6 space-y-1">
              <div className="text-xs text-slate-300 font-bold uppercase">Runner-Up Prize</div>
              <div className="text-2xl font-black text-white">
                {Number(tournament.prize_second || 0) > 0
                  ? `₹${Number(tournament.prize_second).toLocaleString('en-IN')}`
                  : 'Declared on Ground'}
              </div>
              <div className="text-xs text-emerald-300">Second Place Trophy</div>
            </div>

            <div className="border-l border-emerald-800 md:pl-6 space-y-1">
              <div className="text-xs text-slate-300 font-bold uppercase">Trophy &amp; Special Awards</div>
              <div className="text-base font-black text-amber-300">
                {tournament.prize_details?.man_of_the_series ||
                  (tournament.prize_details as any)?.trophy_details ||
                  tournament.prize_details?.winner_trophy ||
                  'Winner & Runner Trophies'}
              </div>
              <div className="text-[11px] text-emerald-200">
                Best Batter &amp; Bowler Honors • Verified Event
              </div>
            </div>

            <div className="md:col-span-1 flex flex-col items-end gap-2">
              {(!['completed', 'cancelled', 'suspended', 'draft'].includes(String(tournament.status || '').toLowerCase()) &&
                ((tournament.prize_details as Record<string, unknown> | undefined)?.allow_team_entry === true ||
                  ((tournament.prize_details as Record<string, unknown> | undefined)?.allow_team_entry !== false &&
                    tournament.status === 'registration_open'))) ? (
                <Link
                  href={`/tournament/${tournament.slug}/register`}
                  className="w-full text-center bg-[#16A36A] hover:bg-emerald-500 text-white font-black py-3 px-4 rounded-xl text-xs sm:text-sm shadow-md transition-all active:scale-95"
                >
                  Register Your Team
                </Link>
              ) : (
                <div className="w-full text-center bg-emerald-950/90 text-emerald-200 border border-emerald-700 font-bold py-2.5 px-4 rounded-xl text-xs">
                  Team Entries Closed
                </div>
              )}
              <TournamentPosterModal
                name={tournament.name}
                slug={tournament.slug}
                venue={tournament.venue_name}
                startDate={tournament.start_date}
                endDate={tournament.end_date}
                overs={tournament.overs || 10}
                entryFee={Number(tournament.entry_fee || 0)}
                prizeFirst={Number(tournament.prize_first || 0)}
                prizeSecond={Number(tournament.prize_second || 0)}
                trophyText={
                  tournament.prize_details?.winner_trophy ||
                  (tournament.prize_details as any)?.trophy_details ||
                  tournament.prize_details?.man_of_the_series
                }
                logoUrl={tournament.logo_url}
              />
              <TournamentQrButton
                tournamentName={tournament.name}
                slug={tournament.slug}
              />
            </div>
          </div>
        </div>

        {/* Official Sponsor Banner Slot */}
        <TournamentSponsorStrip
          tournamentName={tournament.name}
          sponsors={Array.isArray((tournament as any).sponsors) ? (tournament as any).sponsors : []}
        />

        {/* Live Orange Cap, Purple Cap, Most Sixes & MVP Tracker */}
        <TournamentCapsTracker players={players as any} />

        {/* Tournament Winner Trophy & Official Man of the Series Banner */}
        {(tournament.status === 'completed' || tournamentAwards.manOfTheSeries) && (
          <div className="bg-gradient-to-r from-[#102D24] to-[#163D31] text-white rounded-3xl p-6 border-2 border-[#F4B942] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-black uppercase tracking-widest text-[#F4B942]">
                {tournament.status === 'completed'
                  ? 'Tournament Champions • Official Awards'
                  : 'Official Tournament Award'}
              </div>
              {tournament.status === 'completed' && standings.length > 0 && (
                <>
                  <div className="text-2xl font-black flex items-center gap-2">
                    <Trophy size={22} className="text-[#F4B942]" />
                    <span>Champion: {standings[0].team_name}</span>
                  </div>
                  {standings[1] && (
                    <div className="text-xs text-emerald-200 font-semibold">
                      Runner-Up: {standings[1].team_name} • {standings[0].points} Points (NRR {standings[0].net_run_rate})
                    </div>
                  )}
                </>
              )}
              {(() => {
                if (tournamentAwards.manOfTheSeries) {
                  return (
                    <div className="text-sm sm:text-base text-[#F4B942] font-black pt-1">
                      🌟 Man of the Series: {tournamentAwards.manOfTheSeries.playerName}
                      {tournamentAwards.manOfTheSeries.summary
                        ? ` • ${tournamentAwards.manOfTheSeries.summary}`
                        : ''}
                    </div>
                  );
                }
                const topSeries = [...players].sort(
                  (a, b) =>
                    b.runs + b.wickets * 25 + (b.catches || 0) * 10 -
                    (a.runs + a.wickets * 25 + (a.catches || 0) * 10)
                )[0];
                if (!topSeries) return null;
                const pts = topSeries.runs + topSeries.wickets * 25 + (topSeries.catches || 0) * 10;
                if (pts <= 0) return null;
                return (
                  <div className="text-xs text-[#F4B942] font-bold pt-1">
                    🌟 Man of the Series (MVP): {(topSeries as any).full_name || (topSeries as any).name}{((topSeries as any).team_name ? ` (${(topSeries as any).team_name})` : '')} • {pts} pts
                  </div>
                );
              })()}
            </div>
            <span className="bg-[#F4B942] text-[#102D24] text-xs font-black px-4 py-2 rounded-xl self-start sm:self-auto">
              1st Prize ₹{prizeFirst.toLocaleString('en-IN')}
            </span>
          </div>
        )}

        {/* Section: Live Slots Counter & Participating Teams Directory */}
        <div className="cm-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-[#102D24]">
                Participating Teams ({joinedCount} / {teamLimit} Joined)
              </h2>
              <p className="text-xs text-slate-500">
                {slotsLeft > 0
                  ? `${slotsLeft} team slot${slotsLeft > 1 ? 's' : ''} remaining for registration`
                  : 'Tournament slots are full'}
              </p>
            </div>
            <span className="text-xs font-black px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              {joinedPct}% Filled
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-[#16A36A] transition-all" style={{ width: `${joinedPct}%` }} />
          </div>
          {approvedTeams.length > 0 ? (
            <ParticipatingTeamsGrid teams={approvedTeams as any} />
          ) : (
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
              Approved teams will appear here as soon as the Tournament Host approves incoming applications.
            </div>
          )}
        </div>

        {/* Section: Official Tournament Rules (English Default / Hindi Tabs) */}
        <TournamentRulesTabs
          englishRules={tournamentRules}
          hindiRules={Array.isArray((tournament.prize_details as any)?.rules_hindi) ? (tournament.prize_details as any).rules_hindi.map(String) : []}
          governance={tournament.prize_details as any}
        />

        {/* Section: Points Table (League / Group formats only — hidden for pure Knockout tournaments) */}
        {tournament.format !== 'knockout' && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-[#102D24]">
              Tournament Standings
            </h2>
            <PointsTable standings={standings} tournamentName={tournament.name} />
          </div>
        )}

        {/* Section: Free Orange Cap, Purple Cap & MVP Leaderboard */}
        <TournamentLeaderboardSection players={players} tournamentName={tournament.name} />

        {/* Section: Read-Only Knockout Bracket Tree (for Knockout Tournaments) */}
        {tournament.format === 'knockout' && tournamentMatches.length > 0 && (
          <div className="cm-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
                <Trophy size={20} className="text-[#F4B942]" />
                <span>Knockout Bracket Tree</span>
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                Single Elimination • No Points Table
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {tournamentMatches.map((km, idx) => {
                const winnerName =
                  km.winner_team_id === km.team_a_id
                    ? km.team_a_name
                    : km.winner_team_id === km.team_b_id
                    ? km.team_b_name
                    : null;
                return (
                  <Link
                    key={km.id}
                    href={`/match/${km.id}`}
                    className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 hover:border-[#16A36A] transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase text-slate-500">
                      <span className="truncate">{km.round_name || `Match #${km.match_number || idx + 1}`}</span>
                      <span className={`shrink-0 ${
                        km.status === 'completed'
                          ? 'text-emerald-700'
                          : km.status === 'in_progress'
                          ? 'text-red-600'
                          : 'text-amber-600'
                      }`}>
                        {km.status === 'in_progress' ? '● LIVE' : km.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-sm font-black text-[#102D24] flex flex-wrap items-center gap-1">
                      <span className={winnerName === km.team_a_name ? 'text-[#16A36A]' : ''}>
                        {km.team_a_name}
                      </span>
                      <span className="text-slate-400 font-normal text-xs">vs</span>
                      <span className={winnerName === km.team_b_name ? 'text-[#16A36A]' : ''}>
                        {km.team_b_name}
                      </span>
                    </div>
                    {winnerName && (
                      <div className="text-xs font-extrabold text-[#16A36A]">
                        Winner: {winnerName}{km.win_margin ? ` • ${km.win_margin}` : ''}
                      </div>
                    )}
                    {!winnerName && km.win_margin && (
                      <div className="text-xs font-bold text-slate-600">{km.win_margin}</div>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Section: Matches / Fixtures */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-black text-[#102D24]">
              Matches &amp; Fixtures
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tournamentMatches.map((m) => (
              <div
                key={m.id}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-2">
                  <span className="font-bold text-[#102D24]">{m.round_name}</span>
                  <span className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                    m.status === 'in_progress'
                      ? 'bg-red-100 text-red-700 font-bold'
                      : m.status === 'completed'
                      ? 'bg-slate-100 text-slate-700'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {m.status === 'in_progress' ? '● LIVE' : m.status.toUpperCase()}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-6 h-6 rounded-full bg-[#16A36A] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {(m.team_a_name || 'A')[0].toUpperCase()}
                      </span>
                      <span className="font-black text-xs sm:text-sm text-[#102D24] truncate">
                        {m.team_a_name || 'Team A'}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-[#F4B942] text-[#102D24] text-[9px] font-black shrink-0">
                      VS
                    </span>
                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                      <span className="font-black text-xs sm:text-sm text-[#102D24] truncate text-right">
                        {m.team_b_name || 'Team B'}
                      </span>
                      <span className="w-6 h-6 rounded-full bg-blue-900 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {(m.team_b_name || 'B')[0].toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <MatchCountdownBadge matchDate={m.match_date} status={m.status} />
                  {m.toss_winner_team_id && (
                    <div className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                      TOSS: {m.toss_winner_team_id === m.team_a_id ? m.team_a_name : m.team_b_name} won &amp; elected to{' '}
                      {m.toss_decision === 'bowl' ? 'bowl' : 'bat'}.
                    </div>
                  )}
                  {m.win_margin && (
                    <div className="text-xs font-semibold text-[#16A36A] mt-1">
                      ✓ {m.win_margin}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 text-xs">
                  <span className="text-slate-500">{m.venue}</span>
                  <Link
                    href={`/match/${m.id}`}
                    className="text-[#16A36A] font-bold hover:underline flex items-center gap-1"
                  >
                    <span>View Scorecard</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section: Tournament Rules */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
            <FileText size={20} className="text-[#16A36A]" />
            <span>Tournament Rules & Regulations</span>
          </h2>
          <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
            {tournamentRules.length === 0 ? (
              <li className="text-slate-500">Tournament rules have not been published yet.</li>
            ) : (
              tournamentRules.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#16A36A] font-black shrink-0">{idx + 1}.</span>
                  <span>{rule}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Mobile Sticky Bottom Register CTA */}
      {(!['completed', 'cancelled', 'suspended', 'draft'].includes(String(tournament.status || '').toLowerCase()) &&
        ((tournament.prize_details as Record<string, unknown> | undefined)?.allow_team_entry === true ||
          ((tournament.prize_details as Record<string, unknown> | undefined)?.allow_team_entry !== false &&
            tournament.status === 'registration_open'))) && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-[#102D24] border-t border-emerald-800 px-4 py-3 flex items-center justify-between gap-3 shadow-2xl">
          <div className="min-w-0">
            <div className="text-xs font-black text-white truncate">
              {Number(tournament.entry_fee || 0) > 0 ? `Entry ₹${tournament.entry_fee}` : 'FREE Entry'} • 1st ₹{prizeFirst.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] font-bold text-[#F4B942]">
              {slotsLeft > 0 ? `${slotsLeft} Slots Left (${joinedCount}/${teamLimit})` : 'Slots Full'}
            </div>
          </div>
          <Link
            href={`/tournament/${tournament.slug}/register`}
            className="shrink-0 bg-[#16A36A] hover:bg-emerald-500 text-white font-black px-4 py-2.5 rounded-xl text-xs shadow"
          >
            Join Now →
          </Link>
        </div>
      )}
    </div>
  );
}
