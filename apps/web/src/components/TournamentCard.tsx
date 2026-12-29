'use client';

import React from 'react';
import Link from 'next/link';
import { Tournament } from '@cricketmitra/shared';
import { Calendar, MapPin, Users, ArrowRight, Award } from 'lucide-react';
import { formatDateDMY } from '../lib/dateUtils';

interface TournamentCardProps {
  tournament: Tournament;
}

export default function TournamentCard({ tournament }: TournamentCardProps) {
  const getStatusBadge = (status: Tournament['status']) => {
    switch (status) {
      case 'ongoing':
        return (
          <span className="bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded flex items-center gap-1 uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
            LIVE
          </span>
        );
      case 'registration_open':
        return (
          <span className="bg-[#F4B942] text-[#102D24] text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
            ENTRIES OPEN
          </span>
        );
      case 'completed':
        return (
          <span className="bg-slate-800 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
            COMPLETED
          </span>
        );
      case 'registration_closed':
        return (
          <span className="bg-amber-700 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
            CLOSED
          </span>
        );
      case 'cancelled':
      case 'suspended':
        return (
          <span className="bg-red-700 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
            {String(tournament.status).toUpperCase()}
          </span>
        );
      case 'postponed':
      case 'draft':
        return (
          <span className="bg-slate-600 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
            {String(tournament.status).toUpperCase()}
          </span>
        );
      default:
        return (
          <span className="bg-[#16A36A] text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider">
            {String(tournament.status || 'UPCOMING').replace(/_/g, ' ').toUpperCase()}
          </span>
        );
    }
  };

  const percentFull = Math.min(
    100,
    Math.round(((tournament.registered_teams_count || 0) / (tournament.team_limit || 16)) * 100)
  );
  const hasValidMedia = (u?: string | null) =>
    Boolean(u && (u.startsWith('http') || u.startsWith('data:image')) && !u.includes('/favicon.svg'));
  const hasBanner = hasValidMedia(tournament.banner_url);
  const hasLogo = hasValidMedia(tournament.logo_url);
  const ballLabel =
    tournament.ball_type === 'green_tennis'
      ? 'Green Tennis'
      : tournament.ball_type === 'red_tennis'
      ? 'Red Tennis'
      : tournament.ball_type === 'leather_ball' || (tournament.ball_type as string) === 'leather'
      ? 'Leather Ball'
      : 'Tennis Ball';
  const trophyText =
    tournament.prize_details?.winner_trophy ||
    (tournament.prize_details as any)?.trophy_details ||
    tournament.prize_details?.man_of_the_series ||
    '';

  return (
    <div className="cm-card-interactive overflow-hidden flex flex-col justify-between group">
      <div>
        {/* Clean 16:9 YouTube-Thumbnail Poster (Zero text/badges/logos on poster; click opens Tournament) */}
        <Link
          href={`/tournament/${tournament.slug}`}
          className="block relative aspect-[16/9] w-full bg-[#091E16] overflow-hidden border-b border-slate-200"
        >
          {hasBanner ? (
            <img
              src={tournament.banner_url!}
              alt={tournament.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#091E16] via-[#102D24] to-[#163F33]">
              <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-200/75">
                CricketMitra Tournament
              </span>
            </div>
          )}
        </Link>

        {/* Tournament Heading & Badges Immediately Below Poster */}
        <Link
          href={`/tournament/${tournament.slug}`}
          className="px-4 py-3 border-b border-slate-200 flex items-start gap-2.5 hover:bg-slate-50 transition-colors"
        >
          {hasLogo ? (
            <img
              src={tournament.logo_url!}
              alt={`${tournament.name} logo`}
              loading="lazy"
              decoding="async"
              className="w-10 h-10 rounded-lg object-cover border-2 border-[#F4B942] bg-white shrink-0 shadow-xs"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[#F4B942] text-[#102D24] font-black text-sm flex items-center justify-center shrink-0 border-2 border-emerald-900/10 shadow-xs">
              {(tournament.name || 'T')[0]}
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="text-base font-black text-[#102D24] leading-snug line-clamp-2">
              {tournament.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {getStatusBadge(tournament.status)}
              <span className="bg-slate-100 text-slate-700 text-[10px] font-extrabold px-2 py-0.5 rounded border border-slate-200">
                {tournament.overs || 10} Ov • {ballLabel}
              </span>
            </div>
          </div>
        </Link>

        {/* Boxy 3-Cell Prize & Entry Grid */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/80 text-center">
          <div className="p-3 border-r border-slate-200">
            <div className="text-[10px] font-black uppercase text-amber-700">🥇 1st Prize</div>
            <div className="text-sm font-black text-[#102D24] mt-0.5">
              ₹{Number(tournament.prize_first || 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-3 border-r border-slate-200">
            <div className="text-[10px] font-black uppercase text-slate-500">🥈 2nd Prize</div>
            <div className="text-sm font-black text-slate-800 mt-0.5">
              {Number(tournament.prize_second || 0) > 0
                ? `₹${Number(tournament.prize_second).toLocaleString('en-IN')}`
                : 'Trophy'}
            </div>
          </div>
          <div className="p-3">
            <div className="text-[10px] font-black uppercase text-emerald-700">Entry Fee</div>
            <div className="text-sm font-black text-[#16A36A] mt-0.5">
              {tournament.entry_fee > 0 ? `₹${tournament.entry_fee}` : 'FREE'}
            </div>
          </div>
        </div>

        {/* Trophy & Special Awards Strip */}
        <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2 text-[11px] font-extrabold text-amber-900">
          <Award size={14} className="text-amber-600 shrink-0" />
          <span className="truncate">{trophyText || 'Champion Trophy & Awards'}</span>
        </div>

        {/* Boxy Details */}
        <div className="p-4 space-y-2 text-xs text-slate-600">
          <div className="grid grid-cols-1 gap-1.5">
            <div className="flex items-center gap-2 font-semibold bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
              <MapPin size={14} className="text-[#16A36A] shrink-0" />
              <span className="truncate text-slate-800">{tournament.venue_name}</span>
            </div>
            <div className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Calendar size={14} className="text-[#16A36A] shrink-0" />
                <span>Start: {formatDateDMY(tournament.start_date)}</span>
              </span>
              <span className="text-[11px] font-bold text-slate-500">
                End: {formatDateDMY(tournament.end_date)}
              </span>
            </div>
          </div>

          {/* Registration Progress */}
          <div className="space-y-1 pt-1">
            <div className="flex justify-between items-center text-[11px] font-bold">
              <span className="flex items-center gap-1.5 text-slate-600">
                <Users size={13} className="text-[#16A36A]" />
                <span>Teams Joined</span>
              </span>
              <span className="text-[#102D24]">
                {tournament.registered_teams_count || 0} / {tournament.team_limit} ({percentFull}%)
              </span>
            </div>
            <div className="w-full bg-slate-100 rounded h-2 overflow-hidden border border-slate-200">
              <div
                className="h-full bg-[#16A36A] transition-all duration-500"
                style={{ width: `${percentFull}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Boxy Footer CTA */}
      <div className="p-4 pt-0">
        {(() => {
          const override = (tournament.prize_details as Record<string, unknown> | undefined)?.allow_team_entry;
          const st = String(tournament.status || '').toLowerCase();
          const entriesOpen =
            !['completed', 'cancelled', 'suspended', 'draft'].includes(st) &&
            (override === true || (override !== false && st === 'registration_open'));
          return entriesOpen;
        })() ? (
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/tournament/${tournament.slug}/register`}
              className="cm-btn-primary !text-xs !px-3 min-h-[42px]"
            >
              <span>Join Team</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              href={`/tournament/${tournament.slug}`}
              className="cm-btn-secondary !text-xs !px-3 min-h-[42px]"
            >
              View Details
            </Link>
          </div>
        ) : (
          <Link
            href={`/tournament/${tournament.slug}`}
            className="cm-btn-secondary w-full !text-xs min-h-[42px]"
          >
            <span>View Tournament</span>
            <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </div>
  );
}
