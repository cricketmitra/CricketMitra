import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMatchById, getScoreSnapshot, supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import MatchHeaderScorerButton from '../../../components/MatchHeaderScorerButton';
import { LiveMatchAutoRefresh } from '../../../components/LiveMatchAutoRefresh';
import { getYouTubeEmbedUrl } from '../../../shared/scoring/youtubeHelper';
import MatchShareButton from '../../../components/MatchShareButton';
import MatchPrintButton from '../../../components/MatchPrintButton';
import AwardCertificateModal from '../../../components/AwardCertificateModal';
import MatchCenterTabs from '../../../components/MatchCenterTabs';
import MatchTossAndSponsorBar from '../../../components/MatchTossAndSponsorBar';
import FanMatchPoll from '../../../components/FanMatchPoll';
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

export const revalidate = 10; // Rapid revalidation for live match updates

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const match = await getMatchById(slug);
  if (!match) return { title: 'Live Match | CricketMitra' };
  const snapshot = await getScoreSnapshot(match.id);
  let streamUrl =
    (match as any)?.youtube_live_url || (match as any)?.live_stream_url || '';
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
  const title = `${match.team_a_name} vs ${match.team_b_name} — ${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)`;
  const description = `${match.match_type} (${match.overs} Overs) at ${match.venue} • Live Scorecard on CricketMitra`;
  return {
    title,
    description,
    openGraph: { title, description, type: 'article' },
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

  const snapshot = await getScoreSnapshot(match.id);
  let streamUrl =
    (match as any)?.youtube_live_url || (match as any)?.live_stream_url || '';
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
            <LiveMatchAutoRefresh isLive={snapshot.status === 'in_progress'} />
            {snapshot.status === 'completed' && (
              <Link
                href="/dashboard"
                className="bg-[#16A36A] hover:bg-emerald-500 text-white text-xs font-black px-3 py-1.5 rounded-xl transition-colors"
              >
                Schedule Next Round
              </Link>
            )}
            <AwardCertificateModal
              matchTitle={`${match.team_a_name} vs ${match.team_b_name}`}
              venue={match.venue}
            />
            <MatchPrintButton />
            <MatchShareButton
              matchId={match.id}
              teamA={match.team_a_name}
              teamB={match.team_b_name}
              scoreSummary={`${snapshot.total_runs}/${snapshot.total_wickets} (${snapshot.overs_formatted} ov)`}
              statusLabel={snapshot.status === 'in_progress' ? 'LIVE' : snapshot.status.toUpperCase()}
              venue={match.venue}
            />
            <MatchHeaderScorerButton matchId={match.id} />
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
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white bg-red-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                {snapshot.status === 'in_progress' ? 'LIVE' : snapshot.status.toUpperCase()}
              </span>
              <span className="text-xs text-slate-500 font-semibold">
                {match.round_name || 'Match 3'} • {match.match_type} ({match.overs} Overs)
              </span>
            </div>
            <div className="text-xs text-slate-600 flex items-center gap-1">
              <MapPin size={14} className="text-[#16A36A]" />
              <span>{match.venue}</span>
            </div>
          </div>

          {/* Teams and Score Breakdown */}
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
                <div className="text-2xl font-black text-[#16A36A]">
                  {snapshot.total_runs}/{snapshot.total_wickets}
                </div>
                <div className="text-xs font-bold text-slate-500">
                  ({snapshot.overs_formatted} ov)
                </div>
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
                <div className="text-2xl font-black text-slate-700">
                  {snapshot.target_runs ? `${snapshot.target_runs - 1}/7` : '164/7'}
                </div>
                <div className="text-xs font-bold text-slate-500">(20.0 ov)</div>
              </div>
            </div>
          </div>

          {/* Target Equation */}
          {snapshot.target_runs && snapshot.runs_needed !== undefined && (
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
              {snapshot.recent_balls.map((b, i) => (
                <span
                  key={i}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                    b.includes('W')
                      ? 'bg-red-600 text-white'
                      : b === '6'
                      ? 'bg-purple-600 text-white'
                      : b === '4'
                      ? 'bg-blue-600 text-white'
                      : b.includes('wd') || b.includes('nb')
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Digital Toss & Sponsor Banner */}
        <MatchTossAndSponsorBar match={match} />

        {/* Fan Match Prediction Poll */}
        <FanMatchPoll matchId={match.id} teamA={match.team_a_name} teamB={match.team_b_name} />

        {/* CricHeroes-Style Tabbed Match Center */}
        <MatchCenterTabs match={match} snapshot={snapshot} />
      </div>
    </div>
  );
}
