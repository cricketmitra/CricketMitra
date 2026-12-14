'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Player } from '@cricketmitra/shared';
import { Search, User } from 'lucide-react';

export default function PlayersSearchGrid({ players }: { players: Player[] }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const filtered = q
    ? players.filter(
        (p) =>
          p.full_name.toLowerCase().includes(q) ||
          (p.playing_role || '').toLowerCase().includes(q) ||
          (p.city || '').toLowerCase().includes(q) ||
          (p.batting_style || '').toLowerCase().includes(q)
      )
    : players;

  return (
    <div className="space-y-6">
      <div className="relative max-w-md">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search player name, role, or city..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:border-[#16A36A] shadow-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-2">
          <User size={28} className="text-slate-400 mx-auto" />
          <h2 className="text-base font-black text-[#102D24]">
            {players.length === 0 ? 'No Players Registered Yet' : 'No Matching Players Found'}
          </h2>
          <p className="text-xs text-slate-500">
            {players.length === 0
              ? 'Players will appear here automatically once teams register squads for tournaments.'
              : 'Try a different player name, role, or city.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((p) => (
            <Link
              key={p.id}
              href={`/player/${p.slug}`}
              className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm hover:shadow-md hover:border-[#16A36A] transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                {p.profile_photo_url &&
                (p.profile_photo_url.startsWith('http') ||
                  p.profile_photo_url.startsWith('data:image')) ? (
                  <img
                    src={p.profile_photo_url}
                    alt={p.full_name}
                    className="w-12 h-12 rounded-xl object-cover border-2 border-[#16A36A] mb-3 shadow"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#102D24] to-[#16A36A] text-white flex items-center justify-center font-black text-lg mb-3 shadow">
                    {p.full_name.charAt(0)}
                  </div>
                )}
                <h3 className="font-bold text-base text-[#102D24]">{p.full_name}</h3>
                <p className="text-xs text-[#16A36A] font-semibold">{p.playing_role}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {p.batting_style || 'Right-Hand'}
                  {p.bowling_style && p.bowling_style !== 'None' ? ` • ${p.bowling_style}` : ''}
                  {p.city ? ` • ${p.city}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {p.runs >= 200 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-black">
                    🏏 {p.runs >= 500 ? '500+ Runs' : '200+ Runs'}
                  </span>
                )}
                {p.highest_score >= 50 && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black">
                    ⭐ 50+ HS
                  </span>
                )}
                {p.wickets >= 3 && (
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200 text-purple-800 text-[10px] font-black">
                    🎯 {p.wickets >= 10 ? '10+ Wkts' : '3+ Wkts'}
                  </span>
                )}
                {((p as any).mvp_points ?? p.runs + p.wickets * 25) >= 250 && (
                  <span className="px-2 py-0.5 rounded-md bg-[#102D24] text-[#F4B942] text-[10px] font-black">
                    👑 MVP
                  </span>
                )}
              </div>

              <div className="bg-[#F4F7F5] p-3 rounded-2xl grid grid-cols-2 gap-2 text-center text-xs">
                <div>
                  <span className="block font-black text-[#102D24] text-sm">{p.runs}</span>
                  <span className="text-[10px] text-slate-400">Runs (HS: {p.highest_score})</span>
                </div>
                <div className="border-l border-slate-200 pl-2">
                  <span className="block font-black text-purple-700 text-sm">{p.wickets}</span>
                  <span className="text-[10px] text-slate-400">Wkts (BBI: {p.best_bowling_figures})</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
