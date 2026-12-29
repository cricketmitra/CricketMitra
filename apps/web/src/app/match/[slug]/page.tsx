import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMatchById, getScoreSnapshot, getConfirmedTournamentAwards, supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import { getYouTubeEmbedUrl } from '../../../shared/scoring/youtubeHelper';
import { LiveMatchAutoRefresh } from '../../../components/LiveMatchAutoRefresh';
import MatchShareButton from '../../../components/MatchShareButton';
import MatchCenterTabs from '../../../components/MatchCenterTabs';
import MatchWeatherNote from '../../../components/MatchWeatherNote';
import {
  Trophy,
  Activity,
  ArrowLeft,
  PenTool,
  Zap,
  MapPin,
  Calendar,
  Clock,
  Shield,
} from 'lucide-react';

export const revalidate = 0; // Always fresh live match updates

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const match = await getMatchById(slug);
  if (!match) return { title: 'Match Scorecard' };
  const snapshot = await getScoreSnapshot(match.id);
  let streamUrl =
    (match as any)?.youtube_live_url ||
    (match as any)?.youtube_stream_url ||
    (match as any)?.live_stream_url ||
    '';
  if (!streamUrl && isSupabaseConfigured && supabase) {
    const { data: streamRow } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', `match_stream_${match.id}`)
      .limit(1)
      .single();
    if ((streamRow as any)?.value?.url) {
      streamUrl = (streamRow as any).value.url;
    }
  }
  const hasScore = Number(snapshot.total_runs || 0) > 0 || Number(snapshot.total_wickets || 0) > 0 || Number(snapshot.legal_balls || 0) > 0;
  const isDone = String(match.status || snapshot.status || '').toLowerCase() === 'completed';
  const titleSuffix = isDone
    ? (match.win_margin ? String(match.win_margin) : 'Final Result')
    : (hasScore ? `${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)` : `${match.round_name || 'Match'} Scorecard`);
  const title = `${match.team_a_name} vs ${match.team_b_name} — ${titleSuffix}`;
  const description = `${match.match_type} (${match.overs} Overs) at ${match.venue} • Live Scorecard on CricketMitra`;
  let posterImg = '';
  if (match.tournament_id && isSupabaseConfigured && supabase) {
    const { data: tRow } = await supabase
      .from('tournaments')
      .select('banner_url, logo_url')
      .is('archived_at', null)
      .eq('id', match.tournament_id)
      .limit(1)
      .single();
    posterImg = (tRow as any)?.banner_url || (tRow as any)?.logo_url || '';
  }
  const images = posterImg ? [{ url: posterImg, width: 1200, height: 630, alt: title }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/match/${slug}` },
    openGraph: { title, description, type: 'article', ...(images ? { images } : {}) },
    twitter: { card: 'summary_large_image', title, description, ...(posterImg ? { images: [posterImg] } : {}) },
  };
}

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = await getMatchById(slug);

  if (!match) {
    notFound();
  }

  const [snapshot, tournamentAwards] = await Promise.all([
    getScoreSnapshot(match.id),
    getConfirmedTournamentAwards(match.tournament_id),
  ]);
  const roundLower = String(match.round_name || '').toLowerCase().trim();
  const isFinalMatch = /(grand\s*final|^final$|^final\s*match$|^finale$)/i.test(roundLower) && !roundLower.includes('semi') && !roundLower.includes('quarter');
  const rawStatus = String(match.status || snapshot.status || 'scheduled').toLowerCase();
  const isMatchLive = ['in_progress', 'live', 'innings_break', 'super_over', 'toss'].includes(rawStatus);
  const statusBadgeText =
    rawStatus === 'in_progress' || rawStatus === 'live'
      ? 'LIVE'
      : rawStatus.replace(/_/g, ' ').toUpperCase();
  const statusBadgeClass = isMatchLive
    ? 'bg-red-600 text-white'
    : rawStatus === 'completed'
    ? 'bg-emerald-700 text-white'
    : 'bg-slate-600 text-white';
  const confirmedMotm = tournamentAwards.motmByMatchId[match.id];
  const officialMotmName = String(
    confirmedMotm?.playerName || (match as any)?.player_of_the_match_name || ''
  ).trim();
  const officialMots = isFinalMatch ? tournamentAwards.manOfTheSeries : undefined;
  let streamUrl =
    (match as any)?.youtube_live_url ||
    (match as any)?.youtube_stream_url ||
    (match as any)?.live_stream_url ||
    '';
  if (!streamUrl && isSupabaseConfigured && supabase) {
    const { data: streamRow } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', `match_stream_${match.id}`)
      .limit(1)
      .single();
    if ((streamRow as any)?.value?.url) {
      streamUrl = (streamRow as any).value.url;
    }
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Top Banner Navigation */}
      <div className="bg-[#102D24] text-white py-4 px-4 sm:px-6 lg:px-8 border-b border-emerald-900 print:hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link
            href="/matches"
            className="flex items-center gap-1.5 text-xs text-emerald-200 hover:text-white"
          >
            <ArrowLeft size={16} />
            <span>All Matches</span>
          </Link>

          <div className="flex items-center gap-2">
            <LiveMatchAutoRefresh isLive={isMatchLive} matchId={match.id} />
            <MatchShareButton
              matchId={match.id}
              teamA={match.team_a_name}
              teamB={match.team_b_name}
              scoreSummary={`${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)`}
              statusLabel={statusBadgeText}
              venue={match.venue}
            />
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* YouTube Live Stream Embed (when configured) */}
        {(() => {
          const ytEmbed = getYouTubeEmbedUrl(streamUrl);
          if (!ytEmbed) return null;
          return (
            <div className="bg-black rounded-3xl overflow-hidden border border-slate-800 shadow-lg">
              <div className="aspect-video w-full">
                <iframe
                  src={ytEmbed}
                  title={`${match.team_a_name} vs ${match.team_b_name} Live Stream`}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          );
        })()}

        {/* Match Header Information */}
        <div className="cm-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-black px-2 py-0.5 rounded-full flex items-center gap-1 ${statusBadgeClass}`}>
                {isMatchLive && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>}
                {statusBadgeText}
              </span>
              <span className="text-xs text-slate-500 font-semibold">
                {match.round_name || 'Match'} • {match.match_type} ({match.overs} Overs)
              </span>
            </div>
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(match.venue || 'Cricket Ground')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-slate-600 hover:text-[#16A36A] flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
              title="Open ground directions in Google Maps"
            >
              <MapPin size={14} className="text-[#16A36A]" />
              <span>{match.venue} ↗</span>
            </a>
          </div>

          <MatchWeatherNote venue={match.venue} matchDate={match.match_date} />

          {/* Toss Result Banner */}
          {match.toss_winner_team_id && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded">
                TOSS RESULT
              </span>
              <span className="text-xs sm:text-sm font-extrabold">
                {match.toss_winner_team_id === match.team_a_id ? match.team_a_name : match.team_b_name} won the toss and elected to{' '}
                {(match as any).toss_decision === 'bowl' ? 'bowl' : 'bat'}.
              </span>
            </div>
          )}

          {(snapshot.status === 'completed' || match.status === 'completed') && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#102D24] to-[#163F33] border-2 border-[#F4B942] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#F4B942]">
                  🏆 Match Result
                </div>
                <div className="text-base sm:text-lg font-black mt-0.5">
                  {match.win_margin || `${snapshot.batting_team_name} • ${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)`}
                </div>
                {(() => {
                  const snapAny = snapshot as any;
                  const inn1Card = snapAny.innings_1_card || {};
                  const batCard = [
                    ...(Array.isArray(snapAny.batting_card) ? snapAny.batting_card : []),
                    ...(Array.isArray(inn1Card.batters) ? inn1Card.batters : []),
                    ...(Array.isArray(snapAny.batters) ? snapAny.batters : []),
                  ];
                  const bowlCard = [
                    ...(Array.isArray(snapAny.bowling_card) ? snapAny.bowling_card : []),
                    ...(Array.isArray(inn1Card.bowlers) ? inn1Card.bowlers : []),
                    ...(Array.isArray(snapAny.bowlers) ? snapAny.bowlers : []),
                  ];
                  const batTop = [...batCard].sort((a: any, b: any) => Number(b.runs || 0) - Number(a.runs || 0))[0];
                  const bowlTop = [...bowlCard].sort((a: any, b: any) => Number(b.wickets || 0) - Number(a.wickets || 0))[0];
                  const batPts = batTop ? Number(batTop.runs || 0) : Number(snapAny.striker_runs || 0);
                  const bowlPts = bowlTop ? Number(bowlTop.wickets || 0) * 25 : 0;
                  const fallbackName =
                    batPts >= bowlPts
                      ? (batTop?.name || snapAny.striker_name)
                      : bowlTop?.name;
                  const mvpName = officialMotmName || fallbackName;
                  const mvpStat = officialMotmName
                    ? confirmedMotm?.summary || null
                    : (batPts >= bowlPts && (batTop || snapAny.striker_name)
                        ? `${batTop?.runs ?? snapAny.striker_runs ?? 0} runs (${batTop?.balls ?? snapAny.striker_balls ?? 0}b)`
                        : bowlTop
                        ? `${bowlTop.wickets} wkts (${bowlTop.runs} runs)`
                        : null);
                  if (!mvpName && !officialMots) return null;
                  return (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {mvpName && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-black bg-[#F4B942]/15 border border-[#F4B942]/60 text-[#F4B942] px-2.5 py-1 rounded-lg">
                          <span>🏅 Man of the Match: {mvpName}</span>
                          {mvpStat && <span className="text-emerald-200 font-semibold">• {mvpStat}</span>}
                        </div>
                      )}
                      {officialMots && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-black bg-sky-400/15 border border-sky-300/60 text-sky-200 px-2.5 py-1 rounded-lg">
                          <span>🌟 Man of the Series: {officialMots.playerName}</span>
                          {officialMots.summary && <span className="text-white/80 font-semibold">• {officialMots.summary}</span>}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `🏆 *Match Result — CricketMitra*\n${match.team_a_name} vs ${match.team_b_name}\n${match.win_margin || `Score: ${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)`}\n${officialMotmName ? `🏅 Man of the Match: ${officialMotmName}\n` : ''}${officialMots ? `🌟 Man of the Series: ${officialMots.playerName}\n` : ''}View Scorecard: https://cricketmitra.in/match/${match.id}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 bg-[#16A36A] hover:bg-emerald-500 text-white font-black text-xs px-4 py-2 rounded-xl text-center"
              >
                Share Result on WhatsApp
              </a>
            </div>
          )}

          {(() => {
            const snapAny = snapshot as any;
            const inn1 = snapAny.innings_1_card || null;
            const teamALow = String(match.team_a_name || '').trim().toLowerCase();
            const teamBLow = String(match.team_b_name || '').trim().toLowerCase();
            const batNowLow = String(snapshot.batting_team_name || '').trim().toLowerCase();
            const inn1TeamLow = String(inn1?.batting_team || inn1?.team_name || '').trim().toLowerCase();

            const teamAIsBattingNow = batNowLow && teamALow && (batNowLow === teamALow || batNowLow.includes(teamALow) || teamALow.includes(batNowLow));
            const teamBIsBattingNow = batNowLow && teamBLow && (batNowLow === teamBLow || batNowLow.includes(teamBLow) || teamBLow.includes(batNowLow));
            const teamAIsInn1 = inn1TeamLow && teamALow && (inn1TeamLow === teamALow || inn1TeamLow.includes(teamALow) || teamALow.includes(inn1TeamLow));
            const teamBIsInn1 = inn1TeamLow && teamBLow && (inn1TeamLow === teamBLow || inn1TeamLow.includes(teamBLow) || teamBLow.includes(inn1TeamLow));

            const curScore = `${snapshot.total_runs}/${snapshot.total_wickets}`;
            const curOv = `(${snapshot.overs_formatted} ov)`;
            const inn1Score = inn1 ? `${inn1.runs ?? inn1.total_runs ?? 0}/${inn1.wickets ?? inn1.total_wickets ?? 0}` : null;
            const inn1Ov = inn1 ? `(${inn1.overs ?? inn1.overs_formatted ?? '0.0'} ov)` : null;

            const aScore = teamAIsBattingNow && !teamAIsInn1 ? curScore : (teamAIsInn1 && inn1Score ? inn1Score : (Number(snapshot.current_innings || 1) === 1 ? curScore : (snapshot.target_runs ? `Target ${snapshot.target_runs}` : 'Yet to bat')));
            const aOv = teamAIsBattingNow && !teamAIsInn1 ? curOv : (teamAIsInn1 && inn1Ov ? inn1Ov : (Number(snapshot.current_innings || 1) === 1 ? curOv : `${match.overs} Ov Match`));
            const bScore = teamBIsBattingNow && !teamBIsInn1 ? curScore : (teamBIsInn1 && inn1Score ? inn1Score : (Number(snapshot.current_innings || 1) >= 2 ? curScore : (snapshot.target_runs ? `Target ${snapshot.target_runs}` : 'Yet to bat')));
            const bOv = teamBIsBattingNow && !teamBIsInn1 ? curOv : (teamBIsInn1 && inn1Ov ? inn1Ov : (Number(snapshot.current_innings || 1) >= 2 ? curOv : `${match.overs} Ov Match`));

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* Team A */}
                <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 flex justify-between items-center">
                  <div>
                    <h2 className="text-lg font-black text-[#102D24]">{match.team_a_name}</h2>
                    <span className="text-xs text-slate-500">
                      {match.toss_winner_team_id === match.team_a_id ? 'Toss Winner' : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black text-[#16A36A]">{aScore}</div>
                    <div className="text-xs font-bold text-slate-500">{aOv}</div>
                  </div>
                </div>

                {/* Team B */}
                <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 flex justify-between items-center">
                  <div>
                    <h2 className="text-lg font-black text-[#102D24]">{match.team_b_name}</h2>
                    <span className="text-xs text-slate-500">
                      {match.toss_winner_team_id === match.team_b_id ? 'Toss Winner' : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black text-slate-700">{bScore}</div>
                    <div className="text-xs font-bold text-slate-500">{bOv}</div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Boxy Match Insights & Top Performer Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-black uppercase text-slate-500">Run Rate &amp; Projection</div>
              <div className="text-sm font-black text-[#102D24] mt-0.5">
                CRR: {Number(snapshot.current_run_rate || 0).toFixed(2)}
                {!snapshot.target_runs && isMatchLive && (
                  <span className="text-xs font-bold text-[#16A36A] ml-2">
                    • Proj: {Math.round(Number(snapshot.current_run_rate || 0) * (match.overs || 10))}
                  </span>
                )}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <div className="text-[10px] font-black uppercase text-emerald-700">Striker Spotlight</div>
              <div className="text-sm font-black text-[#102D24] mt-0.5 truncate">
                {snapshot.current_striker?.player_name || '—'} — {snapshot.current_striker?.runs ?? 0} ({snapshot.current_striker?.balls ?? 0}b)
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
              <div className="text-[10px] font-black uppercase text-amber-800">Bowler Spotlight</div>
              <div className="text-sm font-black text-[#102D24] mt-0.5 truncate">
                {snapshot.current_bowler?.player_name || '—'} — {snapshot.current_bowler?.wickets ?? 0}/{snapshot.current_bowler?.runs_conceded ?? 0} ({snapshot.current_bowler?.overs_formatted || '0.0'})
              </div>
            </div>
          </div>

          {/* Target Equation */}
          {rawStatus !== 'completed' && snapshot.target_runs && snapshot.runs_needed !== undefined && Number(snapshot.runs_needed) > 0 && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2 font-black text-[#102D24]">
                <Zap size={18} className="text-[#16A36A]" />
                <span>
                  {snapshot.batting_team_name} need{' '}
                  <strong className="text-[#16A36A] text-lg">{snapshot.runs_needed}</strong> runs to win ({snapshot.balls_remaining} balls remaining)
                </span>
              </div>
              <div className="flex items-center gap-3 font-semibold text-slate-700">
                <span>CRR: <strong>{snapshot.current_run_rate}</strong></span>
                {snapshot.required_run_rate !== undefined && (
                  <span>RRR: <strong className="text-amber-600">{snapshot.required_run_rate}</strong></span>
                )}
              </div>
            </div>
          )}

          {/* Recent Balls Reel */}
          <div className="pt-2 flex items-center justify-between text-xs text-slate-600 border-t border-slate-100">
            <span className="font-bold">Ball-by-Ball Reel:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(Array.isArray(snapshot.recent_balls) ? snapshot.recent_balls : []).map((rawBall, i) => {
                const b = String(rawBall ?? '');
                const bLow = b.toLowerCase();
                return (
                <span
                  key={i}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                    b.includes('W')
                      ? 'bg-red-600 text-white'
                      : b === '6'
                      ? 'bg-purple-600 text-white'
                      : b === '4'
                      ? 'bg-blue-600 text-white'
                      : bLow.includes('wd') || bLow.includes('nb')
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {b}
                </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* CricHeroes-Style Tabbed Match Center */}
        <MatchCenterTabs match={match} snapshot={snapshot} />
      </div>
    </div>
  );
}
