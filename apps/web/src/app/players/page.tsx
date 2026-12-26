import React from 'react';
import { getPlayers } from '../../lib/supabaseClient';
import PlayersSearchGrid from '../../components/PlayersSearchGrid';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Players Directory & Tournament Stats',
  description:
    'Search cricket players and view their tournament runs, wickets, highest scores, best bowling figures, and MVP stats on CricketMitra.',
  alternates: { canonical: '/players' },
};

export default async function PlayersPage() {
  const players = await getPlayers();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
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

      <PlayersSearchGrid players={players} />
    </div>
  );
}
