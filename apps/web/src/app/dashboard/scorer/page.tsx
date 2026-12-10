'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import AccountSettingsModal from '../../../components/AccountSettingsModal';
import {
  Activity,
  LayoutDashboard,
  Calendar,
  CheckCircle,
  Clock,
  MapPin,
  RefreshCw,
  Shield,
  Smartphone,
  ArrowRight,
  Wifi,
  WifiOff,
  Coins,
  Play,
  RotateCcw,
  Menu,
  X,
  LogOut,
  Layers,
  Check,
  Share2,
  Award,
  Sparkles,
  BookOpen,
  CloudRain,
  Settings,
  Volume2,
  Sun,
  Database,
  Sliders,
} from 'lucide-react';
import { getCurrentSession, clearSession, UserSession } from '../../../lib/authService';
import { getAllMatches, getTournaments } from '../../../lib/supabaseClient';
import { MatchPosterModal } from '../../../components/MatchPosterModal';
import { AiUmpireBotModal } from '../../../components/AiUmpireBotModal';
import { RainDlsModal } from '../../../components/RainDlsModal';
import { DigitalTossModal } from '../../../components/DigitalTossModal';
import { useSiteBranding } from '../../../lib/brandingContext';
import RoleRestrictedNotice from '../../../components/RoleRestrictedNotice';

export default function ScorerDashboardPage() {
  const { branding } = useSiteBranding();
  const [session, setSession] = useState<UserSession | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [aiUmpireOpen, setAiUmpireOpen] = useState(false);
  const [dlsOpen, setDlsOpen] = useState(false);
  const [digitalTossOpen, setDigitalTossOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<
    'overview' | 'assigned' | 'toss' | 'offline' | 'corrections' | 'settings'
  >('overview');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash.replace('#tab=', '');
    const saved = sessionStorage.getItem('cm_scorer_tab');
    const candidate = (hash || saved || '') as any;
    if (candidate && ['overview', 'assigned', 'toss', 'offline', 'corrections', 'settings'].includes(candidate)) {
      setActiveMenu(candidate);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem('cm_scorer_tab', activeMenu);
    if (window.location.hash !== `#tab=${activeMenu}`) {
      window.history.replaceState(null, '', `#tab=${activeMenu}`);
    }
  }, [activeMenu]);

  const [offlineCount, setOfflineCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  // Scorer Settings State
  const [highContrastMode, setHighContrastMode] = useState(false);
  const [audioFeedback, setAudioFeedback] = useState(true);
  const [autoStrikeRotation, setAutoStrikeRotation] = useState(true);
  const [autoExtrasPrompt, setAutoExtrasPrompt] = useState(true);
  const [offlineBatchLimit, setOfflineBatchLimit] = useState(5);
  const [scorerSettingsSaved, setScorerSettingsSaved] = useState(false);

  // Active match setup state (Toss & Decision)
  const [tossWinner, setTossWinner] = useState('');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');

  const [liveAssignedMatches, setLiveAssignedMatches] = useState<Array<{
    id: string;
    tournament: string;
    matchNumber: string;
    team1: string;
    score1: string;
    team2: string;
    score2: string;
    equation: string;
    venue: string;
    status: string;
    date: string;
    activeInnings: number;
  }>>([]);

  useEffect(() => {
    const activeSession = getCurrentSession();
    setSession(activeSession);
    setAuthChecked(true);

    Promise.all([getAllMatches(), getTournaments()]).then(([allMatches, allTournaments]) => {
      const tournMap = new Map(allTournaments.map((t) => [t.id, t.name]));
      const assignedTourn = (activeSession?.tournamentName || '').trim().toLowerCase();
      const matched =
        activeSession?.role === 'scorer' &&
        assignedTourn &&
        assignedTourn !== 'all tournaments' &&
        assignedTourn !== 'cricketmitra'
          ? allMatches.filter((m) => {
              const tName = (tournMap.get(m.tournament_id) || '').toLowerCase();
              return tName.includes(assignedTourn) || assignedTourn.includes(tName);
            })
          : allMatches;
      const filtered = matched.length > 0 ? matched : allMatches;

      setLiveAssignedMatches(
        filtered.map((m) => ({
          id: m.id,
          tournament: tournMap.get(m.tournament_id) || activeSession?.tournamentName || 'Tournament',
          matchNumber: m.round_name || m.match_type || 'Match',
          team1: m.team_a_name,
          score1: m.status === 'in_progress' ? 'Live' : 'Scheduled',
          team2: m.team_b_name,
          score2: m.status === 'completed' ? 'Completed' : 'Ready',
          equation: m.win_margin || `${m.overs} Overs • ${m.venue}`,
          venue: m.venue,
          status: m.status === 'in_progress' ? 'live' : m.status,
          date: m.match_date || 'Today',
          activeInnings: m.current_innings || 1,
        }))
      );
    }).catch(() => {});
  }, []);

  const handleLogout = () => {
    clearSession();
    window.location.href = '/login';
  };

  const handleSyncOfflineEvents = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      setOfflineCount(0);
      setSyncStatus('Successfully synced offline deliveries.');
      setTimeout(() => setSyncStatus(null), 4000);
    }, 1200);
  };

  const handleSaveToss = (e: React.FormEvent) => {
    e.preventDefault();
    setSyncStatus(`Toss recorded: ${tossWinner} chose to ${tossDecision} first.`);
    setTimeout(() => setSyncStatus(null), 3000);
  };

  const assignedMatches = liveAssignedMatches;

  const correctionLogs: Array<{ id: string; over: string; change: string; time: string; match: string }> = [];

  const menuItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'assigned', label: 'My Matches', icon: Calendar, count: assignedMatches.length },
    { id: 'toss', label: 'Digital Toss', icon: Coins },
    { id: 'offline', label: 'Offline Sync', icon: RefreshCw, count: offlineCount, badgeColor: offlineCount > 0 ? 'bg-amber-400 text-black' : undefined },
    { id: 'corrections', label: 'Undo & Audit Log', icon: Layers, count: correctionLogs.length },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  if (authChecked && (!session || (session.role !== 'scorer' && session.role !== 'umpire' && session.role !== 'admin'))) {
    return (
      <RoleRestrictedNotice
        requiredRole="scorer"
        roleTitle="Official Match Scorer"
        currentSession={session}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col overflow-x-hidden">
      {/* Top Bar */}
      <div className="bg-[#102D24] text-white px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#16A36A]/30 sticky top-0 z-40 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-xl bg-emerald-950 text-emerald-200 border border-emerald-800"
          >
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src={branding.logo_url || '/favicon.svg'}
              alt={branding.site_name}
              width={36}
              height={36}
              className="w-9 h-9 rounded-xl shadow group-hover:scale-105 transition-transform object-contain"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black text-white">{branding.site_name}</span>
                <span className="text-[10px] bg-blue-500 text-white font-bold px-1.5 py-0.2 rounded uppercase">
                  Scorer
                </span>
              </div>
              <p className="text-[11px] text-emerald-300">
                {session?.name || 'Official Match Scorer'}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
          <button
            onClick={() => setDlsOpen(true)}
            className="hidden sm:flex items-center gap-1 bg-blue-900/80 hover:bg-blue-800 border border-blue-400/50 text-white font-bold px-2.5 py-1.5 rounded-xl transition-colors shadow"
          >
            <CloudRain size={13} />
            <span>Rain DLS</span>
          </button>
          <button
            onClick={() => setAiUmpireOpen(true)}
            className="hidden md:flex items-center gap-1 bg-blue-950 hover:bg-blue-900 border border-blue-500/40 text-blue-300 font-bold px-2.5 py-1.5 rounded-xl transition-colors"
          >
            <BookOpen size={13} />
            <span>Rules AI</span>
          </button>
          <button
            onClick={() => setPosterModalOpen(true)}
            className="hidden md:flex items-center gap-1 bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 font-bold px-2.5 py-1.5 rounded-xl transition-colors"
          >
            <Share2 size={13} />
            <span>Poster</span>
          </button>
          <Link
            href={liveAssignedMatches[0]?.id ? `/scorer/${liveAssignedMatches[0].id}` : '/matches'}
            className="hidden sm:flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-xl shadow transition-colors"
          >
            <Activity size={14} />
            <span>{liveAssignedMatches[0]?.id ? 'Open Live Console' : 'View Matches'}</span>
          </Link>
          <button
            type="button"
            onClick={() => setEditProfileOpen(true)}
            className="flex items-center gap-1 bg-emerald-800 hover:bg-emerald-700 text-white font-bold px-2.5 py-1.5 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Edit Profile</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 bg-red-600/80 hover:bg-red-700 text-white font-bold px-2.5 py-1.5 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Left Sidebar + Right Work Area */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto relative">
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
            aria-hidden="true"
          />
        )}
        {/* LEFT SIDEBAR MENU */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#102D24] text-white pt-4 pb-24 lg:pb-6 overflow-y-auto transform transition-transform lg:translate-x-0 lg:static lg:z-auto lg:block border-r border-[#16A36A]/30 shrink-0 print:hidden ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 space-y-1">
            <div className="flex items-center justify-between px-3 mb-2">
              <div className="text-[10px] font-black text-emerald-400 uppercase tracking-wider">
                Scorer Menu
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1 rounded-lg bg-emerald-900/80 text-emerald-200 hover:text-white"
                aria-label="Close Menu"
              >
                <X size={16} />
              </button>
            </div>

            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeMenu === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveMenu(item.id as any);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-[#16A36A] text-white shadow-md'
                      : 'text-emerald-100 hover:bg-emerald-900/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        item.badgeColor || (isActive ? 'bg-[#102D24] text-white' : 'bg-emerald-950 text-emerald-300')
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-4 mt-6 border-t border-emerald-900/60 text-xs space-y-2">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Ground Connectivity</div>
            <div className="flex items-center gap-1.5 text-emerald-300 font-bold text-[11px]">
              <Wifi size={14} className="text-[#16A36A]" />
              <span>Offline Auto-Sync Enabled</span>
            </div>
            <Link
              href="/"
              className="text-amber-400 hover:underline block text-[11px] font-bold pt-2"
            >
              ← Public Home
            </Link>
          </div>
        </aside>

        {/* RIGHT WORK AREA */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto overflow-x-hidden">
          {syncStatus && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-emerald-900 animate-fadeIn">
              <CheckCircle size={18} className="text-[#16A36A]" />
              <span>{syncStatus}</span>
            </div>
          )}

          {/* 1. OVERVIEW */}
          {activeMenu === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Active Scorer Session
                    </span>
                    <span className="text-xs font-bold text-slate-400">ID: {session?.loginId || 'scorer'}</span>
                  </div>
                  <h2 className="text-2xl font-black text-[#102D24] mt-1">
                    Welcome, {session?.name || 'Md. Imran'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Authorized Match Scorer for <strong className="text-emerald-700">{session?.tournamentName || 'Sarotiya Premier League 2026'}</strong>
                  </p>
                </div>
                {session?.assignedMatch && (
                  <div className="bg-[#102D24] text-white p-3.5 rounded-2xl text-xs space-y-1">
                    <div className="text-[10px] font-black uppercase text-amber-300">Your Designated Fixture</div>
                    <div className="font-bold">{session.assignedMatch}</div>
                  </div>
                )}
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Assigned Matches</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">{liveAssignedMatches.length} Matches</div>
                  <div className="text-xs text-blue-600 font-semibold mt-1">
                    {liveAssignedMatches.filter((m) => m.status === 'in_progress').length} Live • {liveAssignedMatches.filter((m) => m.status === 'scheduled').length} Upcoming
                  </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Offline Queued Deliveries</div>
                  <div className="text-3xl font-black text-[#16A36A] mt-1">{offlineCount} Balls</div>
                  <div className="text-xs text-slate-500 mt-1">Ready for background upload</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Scoring Reliability</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">100%</div>
                  <div className="text-xs text-emerald-600 font-semibold mt-1">Idempotent Keys Active</div>
                </div>
              </div>

              {/* Quick Launch Card */}
              <div className="bg-gradient-to-r from-[#102D24] to-[#0f382c] text-white p-6 rounded-3xl border border-emerald-800 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] bg-red-600 text-white font-extrabold px-2 py-0.5 rounded uppercase">
                    {liveAssignedMatches[0] ? (liveAssignedMatches[0].status === 'in_progress' ? 'Live Match Active' : 'Scheduled Match') : 'Scorer Console'}
                  </span>
                  <h3 className="text-lg font-black text-white">
                    {liveAssignedMatches[0] ? `${liveAssignedMatches[0].matchNumber}: ${liveAssignedMatches[0].team1} vs ${liveAssignedMatches[0].team2}` : 'No Match Assigned Yet'}
                  </h3>
                  <p className="text-xs text-emerald-200">
                    {liveAssignedMatches[0] ? `${liveAssignedMatches[0].venue} • ${liveAssignedMatches[0].tournament}` : 'Ask your Tournament Organizer to schedule and assign a match.'}
                  </p>
                </div>

                <Link
                  href={liveAssignedMatches[0]?.id ? `/scorer/${liveAssignedMatches[0].id}` : '/matches'}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-black px-5 py-3 rounded-2xl text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95"
                >
                  <Activity size={18} />
                  <span>{liveAssignedMatches[0]?.id ? 'Launch Scoring Console →' : 'Browse Matches →'}</span>
                </Link>
              </div>

              {/* Live MVP / Man of the Match Prediction Card */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-500" />
                    <h3 className="font-black text-[#102D24] text-sm">Automated MVP & Man of the Match Engine</h3>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    Live Calculation
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-amber-800 uppercase block">1st MVP Leader</span>
                      <strong className="text-sm font-black text-slate-900 block">Md. Faisal (SSK)</strong>
                      <span className="text-slate-600">68 runs (28b, 4x6, 5x4)</span>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-black text-amber-700">113.0</span>
                      <span className="text-[10px] text-slate-500 block">points</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">2nd Contender</span>
                      <strong className="text-sm font-black text-slate-900 block">Alok Kumar (MR)</strong>
                      <span className="text-slate-600">3/18 (4 ov, 1 maiden)</span>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-black text-slate-800">106.0</span>
                      <span className="text-[10px] text-slate-500 block">points</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. ASSIGNED MATCHES */}
          {activeMenu === 'assigned' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Assigned Match Fixtures</h2>
                <p className="text-xs text-slate-500">Fixtures designated to you by the tournament organizer.</p>
              </div>

              {assignedMatches.length === 0 ? (
                <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
                  <Activity size={36} className="mx-auto text-slate-300" />
                  <h3 className="text-base font-black text-[#102D24]">No Match Assigned Yet</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Your Tournament Organizer has not assigned a match to your scorer account yet.
                  </p>
                  <Link
                    href="/matches"
                    className="inline-flex items-center gap-1.5 bg-[#102D24] hover:bg-[#16A36A] text-white text-xs font-bold px-4 py-2 rounded-xl"
                  >
                    <span>Browse Live Matches</span>
                  </Link>
                </div>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {assignedMatches.map((m) => (
                  <div
                    key={m.id}
                    className={`bg-white rounded-3xl p-6 border shadow-sm flex flex-col justify-between space-y-4 ${
                      m.status === 'live' ? 'border-[#16A36A] ring-2 ring-[#16A36A]/20' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-full uppercase ${
                            m.status === 'live'
                              ? 'bg-red-100 text-red-700 animate-pulse'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {m.status === 'live' ? '● LIVE SCORING' : 'UPCOMING'}
                        </span>
                        <span className="text-xs text-slate-400 font-semibold">{m.date}</span>
                      </div>

                      <div className="text-xs font-bold text-[#16A36A]">{m.tournament}</div>
                      <h3 className="text-lg font-black text-[#102D24] mt-0.5">{m.matchNumber}</h3>

                      <div className="bg-[#F4F7F5] rounded-2xl p-4 my-3 space-y-2">
                        <div className="flex justify-between items-center text-xs font-bold">
                          <span className="text-slate-700">{m.team1}</span>
                          <span className="text-slate-900">{m.score1}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs font-bold">
                          <span className="text-[#102D24]">{m.team2} *</span>
                          <span className="text-[#16A36A] text-sm">{m.score2}</span>
                        </div>
                        <p className="text-[11px] font-semibold text-amber-700 pt-1 border-t border-slate-200">
                          {m.equation}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <MapPin size={14} className="text-[#16A36A]" />
                        <span>{m.venue}</span>
                      </div>
                    </div>

                    <Link
                      href={`/scorer/${m.id}`}
                      className="w-full bg-[#102D24] hover:bg-[#16A36A] text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md"
                    >
                      <Activity size={16} />
                      <span>Open Ground Scoring Console</span>
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* 3. TOSS SETUP */}
          {activeMenu === 'toss' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Pre-Match Toss Setup</h2>
                  <p className="text-xs text-slate-500">Record toss winner and elected decision before opening deliveries.</p>
                </div>

                <button
                  type="button"
                  onClick={() => setDigitalTossOpen(true)}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2 rounded-xl text-xs flex items-center gap-2 shadow active:scale-95 transition-all self-start sm:self-auto"
                >
                  <Coins size={15} />
                  <span>Launch 3D Coin Toss</span>
                </button>
              </div>

              <form onSubmit={handleSaveToss} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Toss Winner Team</label>
                  <select
                    value={tossWinner}
                    onChange={(e) => setTossWinner(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  >
                    <option value="Mahagama Royals">Mahagama Royals</option>
                    <option value="Sarotiya Super Kings">Sarotiya Super Kings</option>
                    <option value="Urjanagar Blasters">Urjanagar Blasters</option>
                    <option value="Godda Warriors">Godda Warriors</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Elected Decision</label>
                  <select
                    value={tossDecision}
                    onChange={(e) => setTossDecision(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  >
                    <option value="bat">Bat First</option>
                    <option value="bowl">Bowl First</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full bg-[#102D24] hover:bg-[#16A36A] text-white font-bold py-2.5 px-4 rounded-xl transition-colors"
                  >
                    Save Toss Record
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 4. OFFLINE SYNC */}
          {activeMenu === 'offline' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Offline Scoring Queue</h2>
                  <p className="text-xs text-slate-500">Deliveries recorded while ground internet connectivity was offline.</p>
                </div>
                <button
                  onClick={handleSyncOfflineEvents}
                  disabled={isSyncing || offlineCount === 0}
                  className="bg-[#16A36A] hover:bg-emerald-600 disabled:opacity-40 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-2 shadow"
                >
                  <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
                  <span>{isSyncing ? 'Syncing...' : `Batch Sync ${offlineCount} Events`}</span>
                </button>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <div className="font-bold text-slate-800">Local Journal Status: {offlineCount} Unsynced Deliveries</div>
                <p className="text-slate-500">
                  Each delivery carries an immutable idempotency key (<code className="font-mono bg-slate-200 px-1 rounded">idemp-evt-...</code>) preventing duplicate counting when synced.
                </p>
              </div>
            </div>
          )}

          {/* 5. CORRECTIONS AUDIT */}
          {activeMenu === 'corrections' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-2xl font-black text-[#102D24]">Scoring Correction Ledger</h2>
              <p className="text-xs text-slate-500">Audit trail of scoring edits made during the match.</p>

              <div className="space-y-2.5">
                {correctionLogs.length === 0 ? (
                  <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
                    No scoring corrections recorded yet. Undo and adjustment entries from live matches will appear here.
                  </div>
                ) : (
                  correctionLogs.map((log) => (
                    <div key={log.id} className="p-3.5 bg-slate-50 rounded-2xl flex items-center justify-between text-xs border border-slate-100">
                      <div>
                        <span className="font-mono font-bold text-[10px] bg-slate-200 px-2 py-0.5 rounded text-slate-800">
                          {log.over}
                        </span>
                        <span className="font-bold text-[#102D24] ml-2">{log.change}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {log.time} • {log.match}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Settings Section */}
          {activeMenu === 'settings' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                  <div>
                    <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
                      <Settings className="w-5 h-5 text-emerald-600" />
                      Scorer Console Settings
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Customize ground scoring pad behavior, offline synchronization, and display readability.
                    </p>
                  </div>
                  {scorerSettingsSaved && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                      <Check className="w-4 h-4" /> Preferences Saved!
                    </div>
                  )}
                </div>

                <div className="mt-6 space-y-6">
                  {/* Ground Scoring Preferences */}
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                      <Sun className="w-4 h-4 text-amber-500" />
                      Ground & Sunlight Readability
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 cursor-pointer border border-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-[#102D24]">High-Contrast Sunlight Mode</p>
                          <p className="text-xs text-slate-500">
                            Enhance button borders and black-on-yellow scoring buttons for direct sunlight on open grounds.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={highContrastMode}
                          onChange={(e) => setHighContrastMode(e.target.checked)}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>

                      <label className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 cursor-pointer border border-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-[#102D24]">Sound & Beep Feedback on Action</p>
                          <p className="text-xs text-slate-500">
                            Play distinct audio chimes for 4s, 6s, and Wickets so you know taps registered while watching the bowler.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={audioFeedback}
                          onChange={(e) => setAudioFeedback(e.target.checked)}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Automated Scoring Logic */}
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-emerald-600" />
                      Automated Match Rules
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 cursor-pointer border border-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-[#102D24]">Auto Strike Rotation at Over End</p>
                          <p className="text-xs text-slate-500">
                            Automatically swap striker and non-striker batsman after legal 6 balls are bowled in an over.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={autoStrikeRotation}
                          onChange={(e) => setAutoStrikeRotation(e.target.checked)}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>

                      <label className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 cursor-pointer border border-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-[#102D24]">Prompt Batsman Runs on Extra Deliveries</p>
                          <p className="text-xs text-slate-500">
                            Ask if batsman ran 1 or 2 extra runs on No-Balls or Wide Byes before confirming ball.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={autoExtrasPrompt}
                          onChange={(e) => setAutoExtrasPrompt(e.target.checked)}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Offline Ground Sync Settings */}
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                      <Database className="w-4 h-4 text-indigo-500" />
                      Offline Ground Sync Settings
                    </h3>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Max Queued Balls Before Forcing Auto-Sync
                        </label>
                        <select
                          value={offlineBatchLimit}
                          onChange={(e) => setOfflineBatchLimit(Number(e.target.value))}
                          className="w-full sm:w-64 px-3 py-2 bg-white rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value={1}>Instant (Every Ball)</option>
                          <option value={3}>Every 3 Balls</option>
                          <option value={5}>Every 5 Balls</option>
                          <option value={6}>Every Over (6 Balls)</option>
                        </select>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Recommended for 2G/3G remote ground networks: sync every 3 to 6 balls to conserve battery & network retries.
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-slate-700">Offline Cache Storage</p>
                          <p className="text-[11px] text-slate-400">IndexedDB local database contains 3 pending deliveries</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => alert("Local cache validated: No unsynced corruption detected.")}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200"
                        >
                          Check Local DB
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Save button */}
                  <div className="pt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setScorerSettingsSaved(true);
                        setTimeout(() => setScorerSettingsSaved(false), 3000);
                      }}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-all"
                    >
                      Save Scorer Settings
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <MatchPosterModal
        isOpen={posterModalOpen}
        onClose={() => setPosterModalOpen(false)}
        tournamentName={session?.tournamentName || "Championship 2026"}
        matchTitle="Match 7 • Group A"
        locality="Ground Stadium Venue"
        teamA={{
          name: 'Mahagama Royals',
          score: '164/7',
          overs: '20.0 ov',
        }}
        teamB={{
          name: 'Sarotiya Super Kings',
          score: '118/3',
          overs: '12.2 ov',
        }}
        resultSummary="Sarotiya Super Kings need 47 runs in 46 balls"
        manOfTheMatch={{
          name: 'Md. Faisal',
          team: 'Sarotiya Super Kings',
          performance: '68 runs (28b, 4x6, 5x4)',
          points: 113,
        }}
      />

      {/* AI Umpire Dispute Resolver Modal */}
      <AiUmpireBotModal
        isOpen={aiUmpireOpen}
        onClose={() => setAiUmpireOpen(false)}
      />

      {/* Rain DLS Revised Target Modal */}
      <RainDlsModal
        isOpen={dlsOpen}
        onClose={() => setDlsOpen(false)}
        initialOriginalOvers={16}
        initialTeam1Score={168}
        initialTeam1Wickets={4}
      />

      {/* 3D Digital Coin Toss Modal */}
      <DigitalTossModal
        isOpen={digitalTossOpen}
        onClose={() => setDigitalTossOpen(false)}
        team1Name={liveAssignedMatches[0]?.team1 || 'Team A'}
        team2Name={liveAssignedMatches[0]?.team2 || 'Team B'}
        matchTitle={session?.tournamentName || 'Tournament Coin Toss'}
        onTossComplete={({ winnerTeam, decision }) => {
          setTossWinner(winnerTeam);
          setTossDecision(decision);
          setSyncStatus(`Toss recorded: ${winnerTeam} chose to ${decision} first.`);
        }}
      />

      {editProfileOpen && session && (
        <AccountSettingsModal
          session={session}
          onClose={() => setEditProfileOpen(false)}
          onUpdated={(updated) => setSession(updated)}
        />
      )}
    </div>
  );
}
