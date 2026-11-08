'use client';

import React from 'react';
import Link from 'next/link';
import { Tournament } from '@cricketmitra/shared';
import { Calendar, MapPin, Trophy, Users, ArrowRight } from 'lucide-react';

interface TournamentCardProps {
  tournament: Tournament;
}

export default function TournamentCard({ tournament }: TournamentCardProps) {
  const getStatusBadge = (status: Tournament['status']) => {
    switch (status) {
      case 'ongoing':
        return (
          <span className="bg-emerald-600 text-white text-[11px] font-extrabold px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
            LIVE / ONGOING
          </span>
        );
      case 'registration_open':
        return (
          <span className="bg-amber-500 text-[#102D24] text-[11px] font-black px-2.5 py-0.5 rounded-full">
            REGISTRATION OPEN
          </span>
        );
      case 'completed':
        return (
          <span className="bg-slate-600 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
            COMPLETED
          </span>
        );
      default:
        return (
          <span className="bg-blue-600 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
            UPCOMING
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition-all overflow-hidden flex flex-col justify-between">
      <div>
        {/* Card Header with Status and Ball Type */}
        <div className="p-5 pb-3">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            {getStatusBadge(tournament.status)}
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
              {tournament.match_type} • {tournament.ball_type === 'green_tennis' ? 'Green Tennis Ball' : 'Red Tennis Ball'}
            </span>
          </div>

          <Link href={`/tournament/${tournament.slug}`}>
            <h3 className="text-lg font-bold text-[#102D24] hover:text-[#16A36A] transition-colors line-clamp-1">
              {tournament.name}
            </h3>
          </Link>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
            {tournament.description}
          </p>
        </div>

        {/* Prize & Metadata Box */}
        <div className="px-5 py-3 bg-[#F4F7F5] border-y border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-[#F4B942]/20 text-[#102D24] rounded-lg">
              <Trophy size={18} className="text-amber-600" />
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-500">
                First Prize
              </div>
              <div className="text-base font-black text-[#102D24]">
                ₹{tournament.prize_first.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] uppercase font-bold text-slate-500">
              Entry Fee
            </div>
            <div className="text-sm font-bold text-slate-700">
              {tournament.entry_fee > 0 ? `₹${tournament.entry_fee}` : 'FREE'}
            </div>
          </div>
        </div>

        {/* Details list */}
        <div className="p-5 pt-3 space-y-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-[#16A36A] shrink-0" />
            <span className="truncate">{tournament.venue_name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-[#16A36A] shrink-0" />
            <span>
              {tournament.start_date} to {tournament.end_date}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Users size={14} className="text-[#16A36A] shrink-0" />
            <span>
              {tournament.registered_teams_count} / {tournament.team_limit} Teams Registered
            </span>
          </div>
        </div>
      </div>

      {/* Card Footer CTA */}
      <div className="p-5 pt-0">
        <Link
          href={`/tournament/${tournament.slug}`}
          className="w-full bg-[#102D24] hover:bg-[#16A36A] text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>View Tournament Details</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
