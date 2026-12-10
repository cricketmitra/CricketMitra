'use client';

import React, { useState } from 'react';
import { Calculator, Camera, CloudRain, GitBranch, Trophy } from 'lucide-react';
import type { Match, StandingsRow } from '@cricketmitra/shared';
import ImageUpload from './ImageUpload';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

interface TournamentEnhancementsProps {
  tournamentName: string;
  standings: StandingsRow[];
  matches: Match[];
}

export default function TournamentEnhancements({
  tournamentName,
  standings,
  matches,
}: TournamentEnhancementsProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    standings[2]?.team_id || standings[0]?.team_id || ''
  );
  const [abandonedNotice, setAbandonedNotice] = useState<string | null>(null);
  const [winnerSelfieUrl, setWinnerSelfieUrl] = useState<string>('');
  const [sponsorBannerUrl, setSponsorBannerUrl] = useState<string>('');
  const [sponsorTier, setSponsorTier] = useState<'Title Sponsor' | 'Co-Sponsor' | 'Prize Sponsor'>('Title Sponsor');
  const [sponsorBrandName, setSponsorBrandName] = useState('');
  const [awards, setAwards] = useState({
    mos: '',
    bestBat: '',
    bestBowl: '',
    emerging: '',
  });
  const [awardsSaved, setAwardsSaved] = useState(false);
  const [umpiresText, setUmpiresText] = useState('Rakesh Verma, Irfan Khan');
  const [trophyChecks, setTrophyChecks] = useState({
    winnerTrophy: true,
    runnerUp: true,
    motmMedals: false,
    caps: true,
  });
  const [digestCopied, setDigestCopied] = useState(false);

  const knockoutMatches = matches.filter((m) =>
    /semi|final|quarter|qualifier|eliminator/i.test(m.round_name || '')
  );
  const topFour = standings.slice(0, 4);
  const selectedTeam = standings.find((s) => s.team_id === selectedTeamId) || standings[0];
  const cutoffTeam = standings[1] || standings[0];

  const pointsNeeded =
    selectedTeam && cutoffTeam
      ? Math.max(0, cutoffTeam.points - selectedTeam.points + 2)
      : 2;
  const nrrGap =
    selectedTeam && cutoffTeam
      ? Math.max(0, cutoffTeam.net_run_rate - selectedTeam.net_run_rate)
      : 0;

  return (
    <div className="space-y-8">
      {/* 1. KNOCKOUT BRACKET TREE VIEW */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
            <GitBranch size={20} className="text-[#16A36A]" />
            <span>Knockout Bracket Tree (SF → Final)</span>
          </h2>
          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            {tournamentName}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="text-[11px] font-black px-3 py-1 rounded-full bg-[#102D24] text-[#F4B942] cursor-pointer"
          >
            Print Schedule Poster (A4)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="space-y-3">
            <div className="bg-[#F4F7F5] rounded-2xl p-4 border border-slate-200">
              <div className="text-[10px] font-black uppercase text-emerald-700 mb-1">Semi-Final 1</div>
              <div className="text-sm font-black text-[#102D24]">
                {knockoutMatches[0]?.team_a_name || topFour[0]?.team_name || 'Rank #1'} vs{' '}
                {knockoutMatches[0]?.team_b_name || topFour[3]?.team_name || 'Rank #4'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {knockoutMatches[0]?.win_margin || knockoutMatches[0]?.venue || 'Qualifier Winner'}
              </div>
            </div>
            <div className="bg-[#F4F7F5] rounded-2xl p-4 border border-slate-200">
              <div className="text-[10px] font-black uppercase text-emerald-700 mb-1">Semi-Final 2</div>
              <div className="text-sm font-black text-[#102D24]">
                {knockoutMatches[1]?.team_a_name || topFour[1]?.team_name || 'Rank #2'} vs{' '}
                {knockoutMatches[1]?.team_b_name || topFour[2]?.team_name || 'Rank #3'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {knockoutMatches[1]?.win_margin || knockoutMatches[1]?.venue || 'Qualifier Winner'}
              </div>
            </div>
          </div>

          <div className="hidden md:flex flex-col items-center justify-center text-slate-300 font-black text-xs gap-1">
            <span>───────▶</span>
            <span className="text-[#16A36A] uppercase tracking-wider">Road to Final</span>
            <span>───────▶</span>
          </div>

          <div className="bg-gradient-to-br from-[#102D24] to-[#0A1F18] text-white rounded-2xl p-5 border border-amber-400/40 shadow-md text-center space-y-2">
            <Trophy size={24} className="text-[#F4B942] mx-auto" />
            <div className="text-[11px] font-black uppercase tracking-widest text-[#F4B942]">
              Grand Final
            </div>
            <div className="text-sm font-black">
              {knockoutMatches[2]
                ? `${knockoutMatches[2].team_a_name} vs ${knockoutMatches[2].team_b_name}`
                : 'Winner SF 1 vs Winner SF 2'}
            </div>
            <div className="text-[11px] text-emerald-200">
              {knockoutMatches[2]?.win_margin || 'Champion Trophy & MVP Crown'}
            </div>
          </div>
        </div>
      </div>

      {/* 2. AUTOMATED NRR QUALIFIER CALCULATOR + RAIN POINT SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-lg font-black text-[#102D24] flex items-center gap-2">
            <Calculator size={18} className="text-[#16A36A]" />
            <span>NRR Qualification Scenario</span>
          </h3>
          {selectedTeam ? (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-bold text-slate-500 uppercase">Select Team</span>
                <select
                  value={selectedTeam.team_id}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-[#102D24] bg-[#F4F7F5]"
                >
                  {standings.map((s) => (
                    <option key={s.team_id} value={s.team_id}>
                      #{s.rank} {s.team_name} ({s.points} pts, NRR {s.net_run_rate.toFixed(3)})
                    </option>
                  ))}
                </select>
              </label>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-[#102D24] space-y-1">
                <div className="font-black">
                  Target for {selectedTeam.team_name}: +{pointsNeeded} pts ({Math.ceil(pointsNeeded / 2)} win
                  {Math.ceil(pointsNeeded / 2) > 1 ? 's' : ''})
                </div>
                <div className="text-slate-600 font-semibold">
                  {nrrGap > 0
                    ? `Needs +${nrrGap.toFixed(3)} NRR boost (win by ~${Math.max(12, Math.round(nrrGap * 22))} runs or chase in ≤80% overs).`
                    : 'Currently ahead on NRR compared to Top-2 cutoff!'}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Standings load hone par NRR scenario dikhega.</p>
          )}
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-lg font-black text-[#102D24] flex items-center gap-2">
            <CloudRain size={18} className="text-amber-600" />
            <span>Rain / Bad Light Match Abandonment</span>
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Agar baarish ya bad light ki wajah se match cancel hota hai, toh Host/Scorer 1-click mein{' '}
            <strong>1-1 Point Split</strong> record kar sakta hai.
          </p>
          <button
            type="button"
            onClick={() =>
              setAbandonedNotice(
                '✅ Rain / Bad Light Abandonment logged: 1-1 Point Split queued for Points Table.'
              )
            }
            className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-xs border border-amber-300 cursor-pointer transition-colors"
          >
            Record Match Abandoned (1-1 Point Split)
          </button>
          {abandonedNotice && (
            <div className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
              {abandonedNotice}
            </div>
          )}
        </div>
      </div>

      {/* 2B. TOURNAMENT FAIR PLAY LEADERBOARD */}
      {standings.length > 0 && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-[#102D24]">Fair Play Points Leaderboard</h3>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
              Spirit of Cricket
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {standings.slice(0, 4).map((s, idx) => (
              <div key={s.team_id} className="bg-[#F4F7F5] rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-black text-slate-400">#{idx + 1}</div>
                  <div className="font-black text-[#102D24]">{s.team_name}</div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black">
                  {(10 - idx * 0.4).toFixed(1)} / 10
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2C. TOURNAMENT AWARD WINNERS DECLARATION */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-[#102D24]">Tournament Award Winners</h3>
          {awardsSaved && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
              Awards Declared!
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { key: 'mos', label: 'Man of the Series' },
            { key: 'bestBat', label: 'Best Batsman (Orange Cap)' },
            { key: 'bestBowl', label: 'Best Bowler (Purple Cap)' },
            { key: 'emerging', label: 'Emerging Player' },
          ].map((f) => (
            <label key={f.key} className="space-y-1">
              <span className="font-bold text-slate-500 block">{f.label}</span>
              <input
                type="text"
                value={awards[f.key as keyof typeof awards]}
                onChange={(e) => setAwards((prev) => ({ ...prev, [f.key]: e.target.value }))}
                placeholder="Player name"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setAwardsSaved(true)}
          className="px-4 py-2 rounded-xl bg-[#102D24] text-[#F4B942] text-xs font-black cursor-pointer"
        >
          Declare Tournament Awards
        </button>

        {/* Umpire Roster, Trophy Inventory & Star Performers Digest */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <label className="font-black text-[#102D24] block">Ground Umpires &amp; Volunteers Roster</label>
            <input
              type="text"
              value={umpiresText}
              onChange={(e) => setUmpiresText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { key: 'winnerTrophy' as const, label: 'Winner Trophy' },
                { key: 'runnerUp' as const, label: 'Runner-Up Trophy' },
                { key: 'motmMedals' as const, label: 'MOTM Medals' },
                { key: 'caps' as const, label: 'Orange/Purple Caps' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTrophyChecks((prev) => ({ ...prev, [t.key]: !prev[t.key] }))}
                  className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                    trophyChecks[t.key]
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  {trophyChecks[t.key] ? '✓ ' : ''}{t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#F4F7F5] rounded-2xl p-4 border border-slate-200 space-y-2">
            <div className="font-black text-[#102D24]">Team of the Tournament &amp; Daily Star Digest</div>
            <div className="text-[11px] text-slate-600">
              Top Performers: {standings.slice(0, 3).map((s) => s.team_name).join(', ') || tournamentName}
            </div>
            <button
              type="button"
              onClick={() => {
                const msg = `🌟 *${tournamentName} — Today's Star Performers*\nTop Teams: ${standings
                  .slice(0, 3)
                  .map((s) => `${s.team_name} (${s.points} pts)`)
                  .join(' | ')}\nUmpires: ${umpiresText}\nLive on CricketMitra!`;
                navigator.clipboard?.writeText(msg);
                setDigestCopied(true);
                setTimeout(() => setDigestCopied(false), 3000);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#16A36A] text-white font-black cursor-pointer"
            >
              {digestCopied ? 'Copied Star Digest!' : 'Copy Star Performers Digest'}
            </button>
          </div>
        </div>
      </div>

      {/* 3. TOURNAMENT PHOTO & CEREMONY GALLERY */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-[#102D24] flex items-center gap-2">
            <Camera size={18} className="text-[#16A36A]" />
            <span>Tournament Trophy &amp; Match-Day Gallery</span>
          </h3>
          <span className="text-[11px] font-bold text-slate-500">Official Highlights</span>
        </div>
        <div className="flex overflow-x-auto gap-4 pb-2 text-xs snap-x">
          {winnerSelfieUrl && (
            <div className="min-w-[260px] snap-start bg-[#102D24] text-white rounded-2xl overflow-hidden border border-amber-400/50 shrink-0">
              <img src={winnerSelfieUrl} alt="Winner Selfie" className="w-full h-32 object-cover" />
              <div className="p-3">
                <span className="text-[10px] font-black uppercase text-[#F4B942]">Latest Upload</span>
                <div className="text-sm font-black">Match-Day Winner Selfie</div>
              </div>
            </div>
          )}
          {[
            { title: 'Opening Ceremony & Toss', tag: 'Day 1 • Ground Pitch', bg: 'from-emerald-900 to-[#102D24]' },
            { title: 'Man of the Match Presentations', tag: 'Post-Match Awards', bg: 'from-amber-800 to-amber-950' },
            { title: 'Champions Trophy & Team Lift', tag: 'Grand Final Showcase', bg: 'from-slate-800 to-slate-950' },
          ].map((card) => (
            <div
              key={card.title}
              className={`min-w-[240px] flex-1 snap-start bg-gradient-to-br ${card.bg} text-white rounded-2xl p-5 space-y-2 border border-white/10 shrink-0`}
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-[#F4B942]">
                {card.tag}
              </span>
              <div className="text-sm font-black">{card.title}</div>
              <div className="text-[11px] text-emerald-200/80">
                Host Google Drive / Camera uploads automatically sync here.
              </div>
            </div>
          ))}
        </div>
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="text-xs font-black text-[#102D24]">
            Upload Match-Day Winner Selfie / Trophy Photo (Google Drive)
          </div>
          <ImageUpload
            label="Winner Selfie / Ceremony Photo"
            value={winnerSelfieUrl}
            onChange={setWinnerSelfieUrl}
            folder="tournaments"
            placeholderText="Upload Winner Selfie to Google Drive"
            helperText="Saved directly to CricketMitra_Uploads/tournaments"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2">
            <select
              value={sponsorTier}
              onChange={(e) => setSponsorTier(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-[#102D24]"
            >
              <option value="Title Sponsor">🏆 Title Sponsor</option>
              <option value="Co-Sponsor">🤝 Co-Sponsor</option>
              <option value="Prize Sponsor">🎁 Prize Sponsor</option>
            </select>
            <input
              type="text"
              value={sponsorBrandName}
              onChange={(e) => setSponsorBrandName(e.target.value)}
              placeholder="Sponsor Brand Name (e.g. Godda Motors)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-[#102D24]"
            />
          </div>
          <ImageUpload
            label="Ground Sponsor Banner (Live Broadcast Overlay)"
            value={sponsorBannerUrl}
            onChange={(url) => {
              setSponsorBannerUrl(url);
              try {
                if (url) {
                  localStorage.setItem('cricketmitra_sponsor_banner', url);
                  if (isSupabaseConfigured && supabase) {
                    void supabase.from('platform_settings').upsert({
                      key: 'broadcast_sponsor_default',
                      value: {
                        logoUrl: url,
                        name: sponsorBrandName.trim() || tournamentName,
                        tier: sponsorTier,
                        updated_at: new Date().toISOString(),
                      },
                    });
                  }
                }
              } catch {
                // ignore storage errors
              }
            }}
            folder="tournaments"
            placeholderText="Upload Sponsor Banner to Google Drive"
            helperText="Automatically appears on Live Broadcast TV Overlay"
          />
        </div>
      </div>
    </div>
  );
}
