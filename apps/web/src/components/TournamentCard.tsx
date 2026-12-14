'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Tournament } from '@cricketmitra/shared';
import { Calendar, MapPin, Users, ArrowRight, Award, Maximize2, X } from 'lucide-react';
import { formatDateDMY } from '../lib/dateUtils';

interface TournamentCardProps {
  tournament: Tournament;
}

export default function TournamentCard({ tournament }: TournamentCardProps) {
  const [posterOpen, setPosterOpen] = useState(false);
  const getStatusBadge = (status: Tournament['status']) => {
    switch (status) {
      case 'ongoing':
        return (
          <span className="bg-red-600 text-white text-[10px] font-black px-2.5 py-1 rounded flex items-center gap-1.5 uppercase tracking-wider shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
            LIVE
          </span>
        );
      case 'registration_open':
        return (
          <span className="bg-[#F4B942] text-[#102D24] text-[10px] font-black px-2.5 py-1 rounded uppercase tracking-wider shadow-xs">
            ENTRIES OPEN
          </span>
        );
      case 'completed':
        return (
          <span className="bg-slate-800 text-white text-[10px] font-black px-2.5 py-1 rounded uppercase tracking-wider">
            COMPLETED
          </span>
        );
      default:
        return (
          <span className="bg-[#16A36A] text-white text-[10px] font-black px-2.5 py-1 rounded uppercase tracking-wider">
            APPROVED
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
    <div className="bg-white rounded-xl border-2 border-slate-200 shadow-sm hover:shadow-lg hover:border-[#16A36A] transition-all duration-200 overflow-hidden flex flex-col justify-between group">
      <div>
        {/* Responsive Full Poster Container (object-contain, no text overlap) */}
        <div className="relative aspect-[16/9] w-full bg-[#091E16] overflow-hidden border-b border-slate-200">
          {hasBanner ? (
            <button
              type="button"
              onClick={() => setPosterOpen(true)}
              aria-label={`Preview ${tournament.name} poster`}
              className="w-full h-full block cursor-zoom-in focus:outline-none"
            >
              <img
                src={tournament.banner_url!}
                alt={`${tournament.name} poster`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain"
              />
            </button>
          ) : (
            <Link
              href={`/tournament/${tournament.slug}`}
              className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#091E16] via-[#102D24] to-[#163F33]"
            >
              <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-200/70">
                CricketMitra Tournament
              </span>
            </Link>
          )}
          <div className="absolute top-2.5 left-2.5 pointer-events-none">{getStatusBadge(tournament.status)}</div>
          <div className="absolute top-2.5 right-2.5 bg-black/75 backdrop-blur-xs text-white text-[10px] font-extrabold px-2.5 py-1 rounded border border-white/15 pointer-events-none">
            {tournament.overs || 10} Ov • {ballLabel}
          </div>
          {hasBanner && (
            <button
              type="button"
              onClick={() => setPosterOpen(true)}
              aria-label="Expand poster"
              className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/65 hover:bg-black/85 text-white border border-white/20 transition-colors"
            >
              <Maximize2 size={13} />
            </button>
          )}
        </div>

        {/* Tournament Heading Immediately Below Poster */}
        <Link
          href={`/tournament/${tournament.slug}`}
          className="px-4 py-3 border-b border-slate-200 flex items-center gap-2.5 hover:bg-slate-50 transition-colors"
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
          <h3 className="text-base font-black text-[#102D24] leading-snug line-clamp-2">
            {tournament.name}
          </h3>
        </Link>

        {posterOpen && hasBanner && (
          <div
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
            onClick={() => setPosterOpen(false)}
          >
            <button
              type="button"
              onClick={() => setPosterOpen(false)}
              aria-label="Close poster preview"
              className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
            >
              <X size={20} />
            </button>
            <img
              src={tournament.banner_url!}
              alt={`${tournament.name} full poster`}
              className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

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
        {tournament.status === 'registration_open' ? (
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/tournament/${tournament.slug}/register`}
              className="bg-[#16A36A] hover:bg-emerald-600 text-white font-extrabold py-2.5 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all min-h-[42px]"
            >
              <span>Join Team</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              href={`/tournament/${tournament.slug}`}
              className="bg-[#102D24] hover:bg-slate-800 text-white font-bold py-2.5 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all min-h-[42px]"
            >
              <span>View Details</span>
            </Link>
          </div>
        ) : (
          <Link
            href={`/tournament/${tournament.slug}`}
            className="w-full bg-[#102D24] hover:bg-[#16A36A] text-white font-bold py-2.5 px-4 rounded-lg text-xs flex items-center justify-center gap-2 transition-all min-h-[42px]"
          >
            <span>View Fixtures &amp; Rules</span>
            <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </div>
  );
}
