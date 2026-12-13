'use client';

import React from 'react';
import Link from 'next/link';
import { Tournament } from '@cricketmitra/shared';
import { Calendar, MapPin, Trophy, Users, ArrowRight, Sparkles } from 'lucide-react';

interface TournamentCardProps {
  tournament: Tournament;
}

export default function TournamentCard({ tournament }: TournamentCardProps) {
  const getStatusBadge = (status: Tournament['status']) => {
    switch (status) {
      case 'ongoing':
        return (
          <span className="bg-emerald-600 text-white text-[11px] font-extrabold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
            LIVE NOW
          </span>
        );
      case 'registration_open':
        return (
          <span className="bg-[#F4B942] text-[#102D24] text-[11px] font-black px-3 py-1 rounded-full shadow-xs">
            ENTRIES OPEN
          </span>
        );
      case 'completed':
        return (
          <span className="bg-slate-700 text-white text-[11px] font-bold px-3 py-1 rounded-full">
            COMPLETED
          </span>
        );
      default:
        return (
          <span className="bg-blue-600 text-white text-[11px] font-bold px-3 py-1 rounded-full">
            UPCOMING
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

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col justify-between hover:border-emerald-300 group">
      <div>
        {hasBanner && (
          <Link href={`/tournament/${tournament.slug}`} className="block relative h-32 bg-[#102D24] overflow-hidden">
            <img
              src={tournament.banner_url!}
              alt={`${tournament.name} banner`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          </Link>
        )}

        {/* Card Header with Logo, Status and Ball Type */}
        <div className="p-5 pb-3">
          <div className="flex items-center justify-between gap-2 mb-3">
            {getStatusBadge(tournament.status)}
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
              {tournament.overs || 10} Ov • {ballLabel}
            </span>
          </div>

          <Link href={`/tournament/${tournament.slug}`} className="flex items-center gap-3">
            {hasLogo && (
              <img
                src={tournament.logo_url!}
                alt={`${tournament.name} logo`}
                className="w-11 h-11 rounded-xl object-cover border border-emerald-200 bg-emerald-50 shrink-0 shadow-xs"
              />
            )}
            <div className="min-w-0">
              <h3 className="text-lg font-black text-[#102D24] group-hover:text-[#16A36A] transition-colors line-clamp-1">
                {tournament.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1 leading-relaxed">
                {tournament.description}
              </p>
            </div>
          </Link>
        </div>

        {/* Prize & Metadata Box */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-50/70 to-amber-50/40 border-y border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-[#F4B942]/25 text-[#102D24] rounded-xl shadow-xs">
              <Trophy size={18} className="text-amber-700" />
            </div>
            <div>
              <div className="text-[10px] uppercase font-black tracking-wider text-slate-500">
                1st Prize
              </div>
              <div className="text-lg font-black text-[#102D24]">
                ₹{tournament.prize_first.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] uppercase font-black tracking-wider text-slate-500">
              Entry Fee
            </div>
            <div className="text-sm font-black text-slate-800">
              {tournament.entry_fee > 0 ? `₹${tournament.entry_fee}` : 'FREE'}
            </div>
          </div>
        </div>

        {/* Details list */}
        <div className="p-5 pt-3.5 space-y-2.5 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-medium">
            <MapPin size={15} className="text-[#16A36A] shrink-0" />
            <span className="truncate text-slate-800">{tournament.venue_name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar size={15} className="text-[#16A36A] shrink-0" />
            <span>
              {tournament.start_date} to {tournament.end_date}
            </span>
          </div>

          {/* Registration Progress Bar */}
          <div className="space-y-1 pt-1">
            <div className="flex justify-between items-center text-[11px] font-bold">
              <span className="flex items-center gap-1.5 text-slate-600">
                <Users size={13} className="text-[#16A36A]" />
                <span>Teams Registered</span>
              </span>
              <span className="text-[#102D24]">
                {tournament.registered_teams_count} / {tournament.team_limit} ({percentFull}%)
              </span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  percentFull >= 90
                    ? 'bg-amber-500'
                    : percentFull >= 50
                    ? 'bg-emerald-500'
                    : 'bg-blue-500'
                }`}
                style={{ width: `${percentFull}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Card Footer CTA (Touch Friendly) */}
      <div className="p-5 pt-0 space-y-2">
        {tournament.status === 'registration_open' ? (
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/tournament/${tournament.slug}/register`}
              className="bg-[#16A36A] hover:bg-emerald-600 active:scale-[0.98] text-white font-extrabold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm min-h-[44px] cursor-pointer"
            >
              <span>Register Team</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              href={`/tournament/${tournament.slug}`}
              className="bg-[#102D24] hover:bg-slate-800 active:scale-[0.98] text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm min-h-[44px] cursor-pointer"
            >
              <span>View Details</span>
            </Link>
          </div>
        ) : (
          <Link
            href={`/tournament/${tournament.slug}`}
            className="w-full bg-[#102D24] hover:bg-[#16A36A] active:scale-[0.98] text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-sm min-h-[44px] cursor-pointer"
          >
            <span>View Tournament Fixtures & Rules</span>
            <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </div>
  );
}
