import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPlayers } from '../../../lib/supabaseClient';
import { User, Award, Trophy, ArrowLeft, Shield } from 'lucide-react';

export const revalidate = 60;

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const players = await getPlayers();
  const player = players.find((p) => p.slug === slug);

  if (!player) {
    notFound();
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link
        href="/players"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>All Players</span>
      </Link>

      {/* Player Header Banner */}
      <div className="bg-[#102D24] text-white p-6 sm:p-8 rounded-3xl shadow-lg flex flex-col sm:flex-row items-center sm:items-start gap-6 border-2 border-emerald-800">
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-[#16A36A] to-[#F4B942] p-1 flex items-center justify-center shadow-xl">
          <div className="w-full h-full bg-[#102D24] rounded-[20px] flex items-center justify-center font-black text-3xl text-amber-300">
            {player.full_name.charAt(0)}
          </div>
        </div>

        <div className="text-center sm:text-left space-y-2">
          <div className="inline-block bg-[#16A36A] text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
            {player.playing_role}
          </div>
          <h1 className="text-3xl font-black text-white">{player.full_name}</h1>
          <p className="text-xs text-emerald-200">
            {player.city} • {player.batting_style} • {player.bowling_style}
          </p>
        </div>
      </div>

      {/* Career Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Batting Stats */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-lg font-black text-[#102D24] border-b border-slate-100 pb-2 flex items-center gap-2">
            <span>🏏</span>
            <span>Batting Career Record</span>
          </h3>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.runs}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Total Runs</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#16A36A]">{player.highest_score}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">High Score</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.batting_average}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Average</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-2 text-center text-xs text-slate-600">
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.batting_strike_rate}</span>
              <span className="text-[10px] text-slate-400">Strike Rate</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.fifties}</span>
              <span className="text-[10px] text-slate-400">Fifties</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.fours}</span>
              <span className="text-[10px] text-slate-400">Fours (4s)</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.sixes}</span>
              <span className="text-[10px] text-slate-400">Sixes (6s)</span>
            </div>
          </div>
        </div>

        {/* Bowling Stats */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-lg font-black text-[#102D24] border-b border-slate-100 pb-2 flex items-center gap-2">
            <span>⚾</span>
            <span>Bowling Career Record</span>
          </h3>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-purple-700">{player.wickets}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Wickets</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.best_bowling_figures}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Best (BBI)</span>
            </div>
            <div className="bg-[#F4F7F5] p-3 rounded-2xl">
              <span className="block text-2xl font-black text-[#102D24]">{player.bowling_economy}</span>
              <span className="text-[10px] text-slate-500 uppercase font-bold">Economy</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs text-slate-600">
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.overs_bowled}</span>
              <span className="text-[10px] text-slate-400">Overs</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.bowling_average}</span>
              <span className="text-[10px] text-slate-400">Average</span>
            </div>
            <div className="p-2 border border-slate-100 rounded-xl">
              <span className="block font-bold">{player.catches}</span>
              <span className="text-[10px] text-slate-400">Catches</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
