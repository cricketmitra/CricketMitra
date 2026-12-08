import React from 'react';
import Link from 'next/link';
import { getPlayers } from '../../lib/supabaseClient';
import { User, Award, ArrowRight } from 'lucide-react';

export const revalidate = 60;

export default async function PlayersPage() {
  const players = await getPlayers();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
          Grassroots Cricket Talents
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Players Directory
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Verified grassroots cricket players, career averages, rankings, and match histories.
        </p>
      </div>

      {players.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-2">
          <User size={28} className="text-slate-400 mx-auto" />
          <h2 className="text-base font-black text-[#102D24]">No Players Registered Yet</h2>
          <p className="text-xs text-slate-500">
            Players will appear here automatically once teams register squads for tournaments.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {players.map((p) => (
          <Link
            key={p.id}
            href={`/player/${p.slug}`}
            className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm hover:shadow-md hover:border-[#16A36A] transition-all flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#102D24] to-[#16A36A] text-white flex items-center justify-center font-black text-lg mb-3 shadow">
                {p.full_name.charAt(0)}
              </div>
              <h3 className="font-bold text-base text-[#102D24]">{p.full_name}</h3>
              <p className="text-xs text-[#16A36A] font-semibold">{p.playing_role}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{p.city} • {p.batting_style}</p>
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
