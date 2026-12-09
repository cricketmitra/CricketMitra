'use client';

import React, { useState, useEffect } from 'react';
import { getAllMatches } from '../lib/supabaseClient';
import {
  Trophy,
  Calendar,
  Users,
  CheckCircle2,
  Share2,
  Printer,
  ArrowRight,
  Shuffle,
  ChevronRight,
  Sparkles,
  Clock,
  MapPin,
  Award,
  ChevronDown,
  Play,
  Activity,
} from 'lucide-react';
import { StartMatchModal, MatchFixtureData } from './StartMatchModal';

export interface FixtureItem {
  id: string;
  stage: 'league' | 'quarter' | 'semi' | 'final';
  stageName: string;
  matchNumber: number;
  pool?: 'Pool A' | 'Pool B';
  team1: string;
  team2: string;
  date: string;
  timeSlot: string;
  venue: string;
  winner?: string;
  status: 'upcoming' | 'live' | 'completed';
  scoreSummary?: string;
}

export function TournamentScheduleManager() {
  const [activeTab, setActiveTab] = useState<'bracket' | 'league' | 'standings' | 'export'>('bracket');
  const [tournamentFormat, setTournamentFormat] = useState<'league_knockout' | 'direct_knockout'>('league_knockout');
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [startMatchModalOpen, setStartMatchModalOpen] = useState(false);
  const [selectedFixtureToStart, setSelectedFixtureToStart] = useState<MatchFixtureData | null>(null);

  const handleLaunchScheduledMatch = (match: { id: string; stageName: string; team1: string; team2: string; venue?: string }) => {
    setSelectedFixtureToStart({
      id: match.id,
      matchNumber: match.stageName,
      tournamentName: 'Sarotiya Premier League 2026',
      team1: match.team1,
      team2: match.team2,
      date: 'Today',
      venue: match.venue || 'Sarotiya High School Ground',
      status: 'scheduled',
      overs: 12,
    });
    setStartMatchModalOpen(true);
  };

  // Registered Teams
  const [teams, setTeams] = useState([
    { id: 't1', name: 'Sarotiya Super Kings', shortName: 'SSK', pool: 'Pool A', captain: 'Aman Verma', locality: 'Sarotiya (814165)' },
    { id: 't2', name: 'Mahagama Royals', shortName: 'MR', pool: 'Pool B', captain: 'Rizwan Ahmad', locality: 'Mahagama Bazar' },
    { id: 't3', name: 'Urjanagar Blasters', shortName: 'UB', pool: 'Pool B', captain: 'Suresh Soren', locality: 'Urjanagar' },
    { id: 't4', name: 'Godda Warriors', shortName: 'GW', pool: 'Pool A', captain: 'Deepak Roy', locality: 'Godda Town' },
    { id: 't5', name: 'Kahalgaon Panthers', shortName: 'KP', pool: 'Pool A', captain: 'Prince Tiwari', locality: 'Kahalgaon' },
    { id: 't6', name: 'Pirpainti Strikers', shortName: 'PS', pool: 'Pool B', captain: 'Anuj Singh', locality: 'Pirpainti' },
    { id: 't7', name: 'Meharma Challengers', shortName: 'MC', pool: 'Pool B', captain: 'Rajesh Kumar', locality: 'Meharma' },
    { id: 't8', name: 'Boarijor Strikers', shortName: 'BS', pool: 'Pool A', captain: 'Sunil Soren', locality: 'Boarijor' },
  ]);

  // League Points Table
  const [standingsPoolA, setStandingsPoolA] = useState([
    { rank: 1, team: 'Sarotiya Super Kings', p: 3, w: 3, l: 0, pts: 6, nrr: '+1.420', status: 'Q' },
    { rank: 2, team: 'Godda Warriors', p: 3, w: 2, l: 1, pts: 4, nrr: '+0.580', status: 'Q' },
    { rank: 3, team: 'Kahalgaon Panthers', p: 3, w: 1, l: 2, pts: 2, nrr: '-0.310', status: 'E' },
    { rank: 4, team: 'Boarijor Strikers', p: 3, w: 0, l: 3, pts: 0, nrr: '-1.690', status: 'E' },
  ]);

  const [standingsPoolB, setStandingsPoolB] = useState([
    { rank: 1, team: 'Mahagama Royals', p: 3, w: 3, l: 0, pts: 6, nrr: '+1.150', status: 'Q' },
    { rank: 2, team: 'Urjanagar Blasters', p: 3, w: 2, l: 1, pts: 4, nrr: '+0.420', status: 'Q' },
    { rank: 3, team: 'Pirpainti Strikers', p: 3, w: 1, l: 2, pts: 2, nrr: '-0.210', status: 'E' },
    { rank: 4, team: 'Meharma Challengers', p: 3, w: 0, l: 3, pts: 0, nrr: '-1.360', status: 'E' },
  ]);

  // League Matches
  const [leagueMatches, setLeagueMatches] = useState<FixtureItem[]>([
    { id: 'm1', stage: 'league', stageName: 'Group Match 1', matchNumber: 1, pool: 'Pool A', team1: 'Sarotiya Super Kings', team2: 'Godda Warriors', date: '12 Feb 2026', timeSlot: '09:30 AM', venue: 'Sarotiya High School Ground', winner: 'Sarotiya Super Kings', status: 'completed', scoreSummary: 'SSK 168/4 def GW 142/9 by 26 runs' },
    { id: 'm2', stage: 'league', stageName: 'Group Match 2', matchNumber: 2, pool: 'Pool A', team1: 'Kahalgaon Panthers', team2: 'Boarijor Strikers', date: '12 Feb 2026', timeSlot: '01:30 PM', venue: 'Sarotiya High School Ground', winner: 'Kahalgaon Panthers', status: 'completed', scoreSummary: 'KP 118/3 def BS 114/8 by 7 wkts' },
    { id: 'm3', stage: 'league', stageName: 'Group Match 3', matchNumber: 3, pool: 'Pool B', team1: 'Mahagama Royals', team2: 'Urjanagar Blasters', date: '13 Feb 2026', timeSlot: '09:30 AM', venue: 'Sarotiya High School Ground', winner: 'Mahagama Royals', status: 'completed', scoreSummary: 'MR 155/6 def UB 148/7 by 7 runs' },
    { id: 'm4', stage: 'league', stageName: 'Group Match 4', matchNumber: 4, pool: 'Pool B', team1: 'Pirpainti Strikers', team2: 'Meharma Challengers', date: '13 Feb 2026', timeSlot: '01:30 PM', venue: 'Sarotiya High School Ground', winner: 'Pirpainti Strikers', status: 'completed', scoreSummary: 'PS 132/5 def MC 129/9 by 5 wkts' },
    { id: 'm5', stage: 'league', stageName: 'Group Match 5', matchNumber: 5, pool: 'Pool A', team1: 'Sarotiya Super Kings', team2: 'Kahalgaon Panthers', date: '14 Feb 2026', timeSlot: '09:30 AM', venue: 'Sarotiya High School Ground', winner: 'Sarotiya Super Kings', status: 'completed', scoreSummary: 'SSK 182/3 def KP 130/10 by 52 runs' },
    { id: 'm6', stage: 'league', stageName: 'Group Match 6', matchNumber: 6, pool: 'Pool B', team1: 'Mahagama Royals', team2: 'Pirpainti Strikers', date: '14 Feb 2026', timeSlot: '01:30 PM', venue: 'Sarotiya High School Ground', winner: 'Mahagama Royals', status: 'completed', scoreSummary: 'MR 140/4 def PS 139/7 by 6 wkts' },
    { id: 'm7', stage: 'league', stageName: 'Group Match 7', matchNumber: 7, pool: 'Pool A', team1: 'Urjanagar Blasters', team2: 'Godda Warriors', date: 'Today', timeSlot: '02:30 PM', venue: 'Sarotiya High School Ground', status: 'upcoming' },
  ]);

  // Knockout Playoff Matches (Quarter Finals, Semi Finals, Grand Final)
  const [playoffs, setPlayoffs] = useState<{
    qf1: { team1: string; team2: string; winner?: string; date: string; time: string };
    qf2: { team1: string; team2: string; winner?: string; date: string; time: string };
    qf3: { team1: string; team2: string; winner?: string; date: string; time: string };
    qf4: { team1: string; team2: string; winner?: string; date: string; time: string };
    sf1: { team1: string; team2: string; winner?: string; date: string; time: string };
    sf2: { team1: string; team2: string; winner?: string; date: string; time: string };
    finalMatch: { team1: string; team2: string; winner?: string; date: string; time: string };
  }>({
    qf1: { team1: 'Sarotiya Super Kings (Pool A #1)', team2: 'Meharma Challengers (Pool B #4)', winner: 'Sarotiya Super Kings', date: '15 Feb 2026', time: '09:00 AM' },
    qf2: { team1: 'Urjanagar Blasters (Pool B #2)', team2: 'Kahalgaon Panthers (Pool A #3)', winner: 'Urjanagar Blasters', date: '15 Feb 2026', time: '11:30 AM' },
    qf3: { team1: 'Mahagama Royals (Pool B #1)', team2: 'Boarijor Strikers (Pool A #4)', winner: 'Mahagama Royals', date: '15 Feb 2026', time: '02:00 PM' },
    qf4: { team1: 'Godda Warriors (Pool A #2)', team2: 'Pirpainti Strikers (Pool B #3)', winner: 'Godda Warriors', date: '15 Feb 2026', time: '04:15 PM' },
    sf1: { team1: 'Sarotiya Super Kings', team2: 'Urjanagar Blasters', winner: 'Sarotiya Super Kings', date: '16 Feb 2026', time: '09:30 AM' },
    sf2: { team1: 'Mahagama Royals', team2: 'Godda Warriors', winner: 'Mahagama Royals', date: '16 Feb 2026', time: '01:30 PM' },
    finalMatch: { team1: 'Sarotiya Super Kings', team2: 'Mahagama Royals', winner: '', date: '17 Feb 2026', time: '01:00 PM' },
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedBracket = localStorage.getItem('cricketmitra_playoff_bracket');
        if (savedBracket) setPlayoffs(JSON.parse(savedBracket));
      } catch {}
    }
    getAllMatches()
      .then((remote) => {
        if (remote && remote.length > 0) {
          setLeagueMatches(
            remote.slice(0, 14).map((m, idx) => ({
              id: m.id,
              stage: 'league',
              stageName: m.round_name || `Match ${idx + 1}`,
              matchNumber: idx + 1,
              pool: idx % 2 === 0 ? 'Pool A' : 'Pool B',
              team1: m.team_a_name,
              team2: m.team_b_name,
              date: m.match_date || 'Scheduled',
              timeSlot: '10:00 AM',
              venue: m.venue || 'Main Ground',
              status: m.status === 'in_progress' ? 'live' : m.status === 'completed' ? 'completed' : 'upcoming',
              scoreSummary: m.win_margin || undefined,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cricketmitra_playoff_bracket', JSON.stringify(playoffs));
      } catch {}
    }
  }, [playoffs]);

  // Advance winner in playoff bracket
  const setWinner = (matchKey: 'qf1' | 'qf2' | 'qf3' | 'qf4' | 'sf1' | 'sf2' | 'finalMatch', winnerTeam: string) => {
    setPlayoffs((prev) => {
      const updated = { ...prev };
      updated[matchKey] = { ...updated[matchKey], winner: winnerTeam };

      // Update next round dependencies and clear stale downstream winners
      if (matchKey === 'qf1' || matchKey === 'qf2') {
        const team1 = matchKey === 'qf1' ? winnerTeam : prev.sf1.team1;
        const team2 = matchKey === 'qf2' ? winnerTeam : prev.sf1.team2;
        updated.sf1 = { ...updated.sf1, team1, team2, winner: '' };
        updated.finalMatch = { ...updated.finalMatch, team1: 'Winner SF-1', winner: '' };
      }

      if (matchKey === 'qf3' || matchKey === 'qf4') {
        const team1 = matchKey === 'qf3' ? winnerTeam : prev.sf2.team1;
        const team2 = matchKey === 'qf4' ? winnerTeam : prev.sf2.team2;
        updated.sf2 = { ...updated.sf2, team1, team2, winner: '' };
        updated.finalMatch = { ...updated.finalMatch, team2: 'Winner SF-2', winner: '' };
      }

      if (matchKey === 'sf1' || matchKey === 'sf2') {
        const team1 = matchKey === 'sf1' ? winnerTeam : prev.finalMatch.team1;
        const team2 = matchKey === 'sf2' ? winnerTeam : prev.finalMatch.team2;
        updated.finalMatch = { ...updated.finalMatch, team1, team2, winner: '' };
      }

      return updated;
    });
  };

  // Re-generate schedule random draw / seed
  const handleShuffleTeams = () => {
    const shuffled = [...teams].sort(() => Math.random() - 0.5);
    const updated = shuffled.map((t, idx) => ({
      ...t,
      pool: idx < 4 ? ('Pool A' as const) : ('Pool B' as const),
    }));
    setTeams(updated);
    alert('🎲 Lucky Draw Completed! 8 Teams randomly slotted into Pool A & Pool B.');
  };

  // Format WhatsApp schedule text
  const getWhatsAppScheduleText = () => {
    return `🏏 *SAROTIYA PREMIER LEAGUE 2026 - OFFICIAL MATCH SCHEDULE* 🏏\n` +
      `📍 Ground: Sarotiya High School Field, Mahagama (Godda)\n` +
      `-----------------------------------------\n\n` +
      `🔥 *LEAGUE STAGE (POOL A & B)*\n` +
      `📅 12 Feb (09:30 AM): SSK vs Godda Warriors\n` +
      `📅 12 Feb (01:30 PM): Kahalgaon Panthers vs Boarijor Strikers\n` +
      `📅 13 Feb (09:30 AM): Mahagama Royals vs Urjanagar Blasters\n` +
      `📅 13 Feb (01:30 PM): Pirpainti Strikers vs Meharma Challengers\n\n` +
      `⚔️ *QUARTER-FINALS (15 Feb)*\n` +
      `• QF 1 (09:00 AM): ${playoffs.qf1.team1} vs ${playoffs.qf1.team2}\n` +
      `• QF 2 (11:30 AM): ${playoffs.qf2.team1} vs ${playoffs.qf2.team2}\n` +
      `• QF 3 (02:00 PM): ${playoffs.qf3.team1} vs ${playoffs.qf3.team2}\n` +
      `• QF 4 (04:15 PM): ${playoffs.qf4.team1} vs ${playoffs.qf4.team2}\n\n` +
      `🚀 *SEMI-FINALS (16 Feb)*\n` +
      `• SF 1 (09:30 AM): ${playoffs.sf1.team1} vs ${playoffs.sf1.team2}\n` +
      `• SF 2 (01:30 PM): ${playoffs.sf2.team1} vs ${playoffs.sf2.team2}\n\n` +
      `🏆 *GRAND FINAL (17 Feb - 01:00 PM)*\n` +
      `👑 ${playoffs.finalMatch.team1} vs ${playoffs.finalMatch.team2}\n\n` +
      `📲 Live Ball-by-Ball Scorecard & MVP: http://cricketmitra.in/live\n` +
      `आयोजक: सरोतिया यूथ क्रिकेट क्लब, महागामा (गोड्डा)`;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(getWhatsAppScheduleText());
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-sm space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-emerald-100 text-[#16A36A] rounded-xl">
              <Trophy size={20} />
            </span>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-[#102D24]">
                Tournament Matchmaker & Playoff Bracket
              </h2>
              <p className="text-xs text-slate-500">
                League Groups (Pool A & B) ➔ Quarter Finals ➔ Semi Finals ➔ Grand Final
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleShuffleTeams}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-xs text-slate-700 active:scale-95 transition-all"
            title="Randomize Draw / पर्ची निकालें"
          >
            <Shuffle size={13} className="text-[#16A36A]" />
            <span>Lucky Draw (Parchi)</span>
          </button>

          <button
            onClick={copyToClipboard}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white font-bold text-xs shadow active:scale-95 transition-all"
          >
            <Share2 size={13} />
            <span>{copiedNotice ? 'Copied WhatsApp!' : 'Share WhatsApp'}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto text-xs pb-1 font-bold">
        <button
          onClick={() => setActiveTab('bracket')}
          className={`px-4 py-2 rounded-t-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'bracket'
              ? 'border-b-2 border-[#16A36A] text-[#102D24] bg-emerald-50/50'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Trophy size={14} className="text-[#16A36A]" />
          <span>Knockout Playoff Bracket (टूर्नामेंट ट्री)</span>
        </button>

        <button
          onClick={() => setActiveTab('league')}
          className={`px-4 py-2 rounded-t-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'league'
              ? 'border-b-2 border-[#16A36A] text-[#102D24] bg-emerald-50/50'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calendar size={14} className="text-[#16A36A]" />
          <span>League Fixtures (लीग मुकाबले)</span>
        </button>

        <button
          onClick={() => setActiveTab('standings')}
          className={`px-4 py-2 rounded-t-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'standings'
              ? 'border-b-2 border-[#16A36A] text-[#102D24] bg-emerald-50/50'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users size={14} className="text-[#16A36A]" />
          <span>Pool Points Table (अंक तालिका)</span>
        </button>

        <button
          onClick={() => setActiveTab('export')}
          className={`px-4 py-2 rounded-t-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'export'
              ? 'border-b-2 border-[#16A36A] text-[#102D24] bg-emerald-50/50'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Printer size={14} className="text-[#16A36A]" />
          <span>Noticeboard & WhatsApp View</span>
        </button>
      </div>

      {/* TAB 1: KNOCKOUT PLAYOFF BRACKET */}
      {activeTab === 'bracket' && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 sm:p-4 text-xs text-amber-900 flex items-start gap-2.5">
            <Sparkles size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>नॉकआउट का नियम (Advancement Logic):</strong> क्वार्टर फाइनल या सेमी फाइनल मैच जीतने वाली टीम के नाम पर क्लिक करें — वह टीम स्वतः अगले राउंड (सेमी फाइनल या फाइनल) में आगे बढ़ जाएगी!
            </div>
          </div>

          {/* Bracket Tree Layout */}
          <div className="overflow-x-auto pb-4">
            <div className="min-w-[760px] grid grid-cols-3 gap-6">
              {/* Column 1: Quarter Finals */}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-black text-slate-500 uppercase tracking-wider pb-2 border-b border-slate-200">
                  <span>Quarter Finals (15 Feb)</span>
                  <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded text-[10px]">4 Matches</span>
                </div>

                {/* QF 1 */}
                <div className="bg-white border-2 border-slate-200 rounded-2xl p-3 shadow-sm hover:border-emerald-400 transition-all">
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold mb-1.5">
                    <span>QF 1 • 09:00 AM</span>
                    <span className="text-emerald-700 font-bold">Winner ➔ SF1</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <button
                      onClick={() => setWinner('qf1', playoffs.qf1.team1)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf1.winner === playoffs.qf1.team1
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf1.team1}</span>
                      {playoffs.qf1.winner === playoffs.qf1.team1 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                    <button
                      onClick={() => setWinner('qf1', playoffs.qf1.team2)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf1.winner === playoffs.qf1.team2
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf1.team2}</span>
                      {playoffs.qf1.winner === playoffs.qf1.team2 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                  </div>
                </div>

                {/* QF 2 */}
                <div className="bg-white border-2 border-slate-200 rounded-2xl p-3 shadow-sm hover:border-emerald-400 transition-all">
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold mb-1.5">
                    <span>QF 2 • 11:30 AM</span>
                    <span className="text-emerald-700 font-bold">Winner ➔ SF1</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <button
                      onClick={() => setWinner('qf2', playoffs.qf2.team1)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf2.winner === playoffs.qf2.team1
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf2.team1}</span>
                      {playoffs.qf2.winner === playoffs.qf2.team1 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                    <button
                      onClick={() => setWinner('qf2', playoffs.qf2.team2)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf2.winner === playoffs.qf2.team2
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf2.team2}</span>
                      {playoffs.qf2.winner === playoffs.qf2.team2 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                  </div>
                </div>

                {/* QF 3 */}
                <div className="bg-white border-2 border-slate-200 rounded-2xl p-3 shadow-sm hover:border-emerald-400 transition-all">
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold mb-1.5">
                    <span>QF 3 • 02:00 PM</span>
                    <span className="text-emerald-700 font-bold">Winner ➔ SF2</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <button
                      onClick={() => setWinner('qf3', playoffs.qf3.team1)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf3.winner === playoffs.qf3.team1
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf3.team1}</span>
                      {playoffs.qf3.winner === playoffs.qf3.team1 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                    <button
                      onClick={() => setWinner('qf3', playoffs.qf3.team2)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf3.winner === playoffs.qf3.team2
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf3.team2}</span>
                      {playoffs.qf3.winner === playoffs.qf3.team2 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                  </div>
                </div>

                {/* QF 4 */}
                <div className="bg-white border-2 border-slate-200 rounded-2xl p-3 shadow-sm hover:border-emerald-400 transition-all">
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold mb-1.5">
                    <span>QF 4 • 04:15 PM</span>
                    <span className="text-emerald-700 font-bold">Winner ➔ SF2</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <button
                      onClick={() => setWinner('qf4', playoffs.qf4.team1)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf4.winner === playoffs.qf4.team1
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf4.team1}</span>
                      {playoffs.qf4.winner === playoffs.qf4.team1 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                    <button
                      onClick={() => setWinner('qf4', playoffs.qf4.team2)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold flex justify-between items-center transition-all ${
                        playoffs.qf4.winner === playoffs.qf4.team2
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{playoffs.qf4.team2}</span>
                      {playoffs.qf4.winner === playoffs.qf4.team2 && <CheckCircle2 size={13} className="shrink-0" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Column 2: Semi Finals */}
              <div className="space-y-6 pt-10">
                <div className="flex items-center justify-between text-xs font-black text-slate-500 uppercase tracking-wider pb-2 border-b border-slate-200">
                  <span>Semi Finals (16 Feb)</span>
                  <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded text-[10px]">2 Matches</span>
                </div>

                {/* SF 1 */}
                <div className="bg-white border-2 border-emerald-500 rounded-2xl p-4 shadow-md">
                  <div className="flex justify-between items-center text-[10px] text-emerald-800 font-black mb-2">
                    <span>SF 1 • 09:30 AM</span>
                    <span>Winner ➔ Final</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <button
                      onClick={() => setWinner('sf1', playoffs.sf1.team1)}
                      className={`w-full text-left px-3 py-2 rounded-xl font-black flex justify-between items-center transition-all ${
                        playoffs.sf1.winner === playoffs.sf1.team1
                          ? 'bg-emerald-700 text-white shadow'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      <span>{playoffs.sf1.team1 || 'Winner QF1'}</span>
                      {playoffs.sf1.winner === playoffs.sf1.team1 && <CheckCircle2 size={14} />}
                    </button>
                    <button
                      onClick={() => setWinner('sf1', playoffs.sf1.team2)}
                      className={`w-full text-left px-3 py-2 rounded-xl font-black flex justify-between items-center transition-all ${
                        playoffs.sf1.winner === playoffs.sf1.team2
                          ? 'bg-emerald-700 text-white shadow'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      <span>{playoffs.sf1.team2 || 'Winner QF2'}</span>
                      {playoffs.sf1.winner === playoffs.sf1.team2 && <CheckCircle2 size={14} />}
                    </button>
                  </div>
                </div>

                {/* SF 2 */}
                <div className="bg-white border-2 border-emerald-500 rounded-2xl p-4 shadow-md pt-6">
                  <div className="flex justify-between items-center text-[10px] text-emerald-800 font-black mb-2">
                    <span>SF 2 • 01:30 PM</span>
                    <span>Winner ➔ Final</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <button
                      onClick={() => setWinner('sf2', playoffs.sf2.team1)}
                      className={`w-full text-left px-3 py-2 rounded-xl font-black flex justify-between items-center transition-all ${
                        playoffs.sf2.winner === playoffs.sf2.team1
                          ? 'bg-emerald-700 text-white shadow'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      <span>{playoffs.sf2.team1 || 'Winner QF3'}</span>
                      {playoffs.sf2.winner === playoffs.sf2.team1 && <CheckCircle2 size={14} />}
                    </button>
                    <button
                      onClick={() => setWinner('sf2', playoffs.sf2.team2)}
                      className={`w-full text-left px-3 py-2 rounded-xl font-black flex justify-between items-center transition-all ${
                        playoffs.sf2.winner === playoffs.sf2.team2
                          ? 'bg-emerald-700 text-white shadow'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      <span>{playoffs.sf2.team2 || 'Winner QF4'}</span>
                      {playoffs.sf2.winner === playoffs.sf2.team2 && <CheckCircle2 size={14} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Column 3: Grand Final */}
              <div className="space-y-6 pt-20">
                <div className="flex items-center justify-between text-xs font-black text-amber-700 uppercase tracking-wider pb-2 border-b border-amber-300">
                  <span className="flex items-center gap-1">
                    <Trophy size={14} className="text-amber-500" />
                    Grand Final (17 Feb)
                  </span>
                  <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded text-[10px] font-black">
                    Trophy Match
                  </span>
                </div>

                <div className="bg-gradient-to-br from-amber-50 via-white to-amber-100/50 border-2 border-amber-400 rounded-3xl p-5 shadow-xl text-center space-y-4">
                  <div className="w-14 h-14 bg-amber-400/20 text-amber-600 rounded-full flex items-center justify-center mx-auto ring-4 ring-amber-300/40">
                    <Trophy size={28} />
                  </div>

                  <div>
                    <span className="text-[11px] font-black uppercase tracking-widest text-amber-800 block">
                      SPL 2026 Championship
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">17 Feb 2026 • 01:00 PM • Live Broadcast</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <button
                      onClick={() => setWinner('finalMatch', playoffs.finalMatch.team1)}
                      className={`w-full px-3.5 py-2.5 rounded-xl font-black flex justify-between items-center transition-all ${
                        playoffs.finalMatch.winner === playoffs.finalMatch.team1
                          ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-lg scale-102 ring-2 ring-amber-300'
                          : 'bg-white border border-slate-300 text-slate-800 hover:border-amber-400'
                      }`}
                    >
                      <span className="truncate">{playoffs.finalMatch.team1 || 'Winner SF1'}</span>
                      {playoffs.finalMatch.winner === playoffs.finalMatch.team1 && (
                        <span className="bg-black text-amber-400 text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                          CHAMPION 👑
                        </span>
                      )}
                    </button>

                    <div className="text-[11px] font-black text-slate-400 uppercase">VS</div>

                    <button
                      onClick={() => setWinner('finalMatch', playoffs.finalMatch.team2)}
                      className={`w-full px-3.5 py-2.5 rounded-xl font-black flex justify-between items-center transition-all ${
                        playoffs.finalMatch.winner === playoffs.finalMatch.team2
                          ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-lg scale-102 ring-2 ring-amber-300'
                          : 'bg-white border border-slate-300 text-slate-800 hover:border-amber-400'
                      }`}
                    >
                      <span className="truncate">{playoffs.finalMatch.team2 || 'Winner SF2'}</span>
                      {playoffs.finalMatch.winner === playoffs.finalMatch.team2 && (
                        <span className="bg-black text-amber-400 text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                          CHAMPION 👑
                        </span>
                      )}
                    </button>
                  </div>

                  {!playoffs.finalMatch.winner && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchScheduledMatch({
                            id: 'spl-grand-final',
                            stageName: 'Grand Final (SPL 2026)',
                            team1: playoffs.finalMatch.team1,
                            team2: playoffs.finalMatch.team2,
                            venue: 'Sarotiya High School Ground, Mahagama',
                          })
                        }
                        className="w-full bg-[#16A36A] hover:bg-emerald-600 text-white font-black py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow active:scale-95 transition-all"
                      >
                        <Play size={13} className="fill-white" />
                        <span>Start Grand Final Live (मैच शुरू करें)</span>
                      </button>
                    </div>
                  )}

                  {playoffs.finalMatch.winner && (
                    <div className="bg-emerald-600 text-white rounded-2xl p-3 text-xs font-black animate-bounce shadow">
                      🏆 WINNER: {playoffs.finalMatch.winner} (SPL 2026 CHAMPIONS)
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LEAGUE MATCHES */}
      {activeTab === 'league' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-500">
              Showing round-robin group matches. Winner earns <strong>2 Points</strong> + Net Run Rate.
            </span>
            <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
              Top 2 from each pool advance to Quarter-Finals
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {leagueMatches.map((m) => (
              <div
                key={m.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-[#16A36A] transition-all shadow-sm space-y-2 text-xs"
              >
                <div className="flex justify-between items-center">
                  <span className="font-black text-[#16A36A] uppercase tracking-wide">
                    {m.stageName} • {m.pool}
                  </span>
                  <span className="font-mono text-slate-400 flex items-center gap-1">
                    <Clock size={11} /> {m.date} ({m.timeSlot})
                  </span>
                </div>

                <div className="text-sm font-black text-[#102D24] flex items-center justify-between">
                  <span>{m.team1}</span>
                  <span className="text-slate-400 text-xs px-2 font-normal">vs</span>
                  <span>{m.team2}</span>
                </div>

                {m.scoreSummary && (
                  <div className="p-2 bg-emerald-50 rounded-xl text-[11px] font-bold text-emerald-900 border border-emerald-200">
                    {m.scoreSummary}
                  </div>
                )}

                <div className="flex justify-between items-center text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                  <span className="flex items-center gap-1">
                    <MapPin size={11} /> {m.venue.split(',')[0]}
                  </span>
                  <div className="flex items-center gap-2">
                    {m.status === 'upcoming' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchScheduledMatch({
                            id: m.id,
                            stageName: `${m.stageName} (${m.pool})`,
                            team1: m.team1,
                            team2: m.team2,
                            venue: m.venue,
                          })
                        }
                        className="bg-[#16A36A] hover:bg-emerald-600 text-white font-black px-3 py-1 rounded-lg text-[11px] flex items-center gap-1 shadow active:scale-95 transition-all"
                      >
                        <Play size={11} className="fill-white" />
                        <span>Start Match</span>
                      </button>
                    )}
                    <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold uppercase text-[10px]">
                      {m.status}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: STANDINGS & POINTS TABLE */}
      {activeTab === 'standings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pool A Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="font-black text-sm text-[#102D24] flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <span>Pool A Standings</span>
              </h3>
              <span className="text-[11px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                Top 2 Qualify
              </span>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="py-2 px-2">#</th>
                  <th className="py-2 px-2">Team</th>
                  <th className="py-2 px-1 text-center">P</th>
                  <th className="py-2 px-1 text-center">W</th>
                  <th className="py-2 px-1 text-center">L</th>
                  <th className="py-2 px-1 text-center font-black">Pts</th>
                  <th
                    className="py-2 px-2 text-right cursor-help"
                    title="Net Run Rate = (Runs Scored / Overs Faced) - (Runs Conceded / Overs Bowled)"
                  >
                    NRR ⓘ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standingsPoolA.map((row) => (
                  <tr
                    key={row.team}
                    className={row.status === 'Q' ? 'bg-emerald-50/50 font-semibold' : ''}
                  >
                    <td className="py-2 px-2 font-mono">{row.rank}</td>
                    <td className="py-2 px-2 font-bold text-[#102D24] flex items-center gap-1.5">
                      <span>{row.team}</span>
                      {row.status === 'Q' && (
                        <span className="text-[10px] bg-emerald-600 text-white font-black px-1.5 rounded">
                          Q
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-1 text-center font-mono">{row.p}</td>
                    <td className="py-2 px-1 text-center font-mono text-emerald-700">{row.w}</td>
                    <td className="py-2 px-1 text-center font-mono text-red-600">{row.l}</td>
                    <td className="py-2 px-1 text-center font-mono font-black text-[#102D24]">{row.pts}</td>
                    <td className="py-2 px-2 text-right font-mono font-semibold">{row.nrr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pool B Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="font-black text-sm text-[#102D24] flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                <span>Pool B Standings</span>
              </h3>
              <span className="text-[11px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded">
                Top 2 Qualify
              </span>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="py-2 px-2">#</th>
                  <th className="py-2 px-2">Team</th>
                  <th className="py-2 px-1 text-center">P</th>
                  <th className="py-2 px-1 text-center">W</th>
                  <th className="py-2 px-1 text-center">L</th>
                  <th className="py-2 px-1 text-center font-black">Pts</th>
                  <th
                    className="py-2 px-2 text-right cursor-help"
                    title="Net Run Rate = (Runs Scored / Overs Faced) - (Runs Conceded / Overs Bowled)"
                  >
                    NRR ⓘ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standingsPoolB.map((row) => (
                  <tr
                    key={row.team}
                    className={row.status === 'Q' ? 'bg-blue-50/50 font-semibold' : ''}
                  >
                    <td className="py-2 px-2 font-mono">{row.rank}</td>
                    <td className="py-2 px-2 font-bold text-[#102D24] flex items-center gap-1.5">
                      <span>{row.team}</span>
                      {row.status === 'Q' && (
                        <span className="text-[10px] bg-blue-600 text-white font-black px-1.5 rounded">
                          Q
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-1 text-center font-mono">{row.p}</td>
                    <td className="py-2 px-1 text-center font-mono text-emerald-700">{row.w}</td>
                    <td className="py-2 px-1 text-center font-mono text-red-600">{row.l}</td>
                    <td className="py-2 px-1 text-center font-mono font-black text-[#102D24]">{row.pts}</td>
                    <td className="py-2 px-2 text-right font-mono font-semibold">{row.nrr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: WHATSAPP & NOTICEBOARD VIEW */}
      {activeTab === 'export' && (
        <div className="space-y-4">
          <div className="bg-slate-900 text-white p-5 rounded-2xl font-mono text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed shadow-lg">
            {getWhatsAppScheduleText()}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={copyToClipboard}
              className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow flex items-center gap-2"
            >
              <Share2 size={14} />
              <span>{copiedNotice ? 'Schedule Copied!' : 'Copy WhatsApp Message'}</span>
            </button>

            <button
              onClick={() => window.print()}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-4 py-2.5 rounded-xl border border-slate-300 flex items-center gap-2"
            >
              <Printer size={14} />
              <span>Print A4 Ground Noticeboard</span>
            </button>
          </div>
        </div>
      )}

      {/* Official Ground Match Launch Wizard Modal */}
      <StartMatchModal
        isOpen={startMatchModalOpen}
        onClose={() => setStartMatchModalOpen(false)}
        fixture={selectedFixtureToStart}
      />
    </div>
  );
}
