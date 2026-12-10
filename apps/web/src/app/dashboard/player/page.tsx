'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import AccountSettingsModal from '../../../components/AccountSettingsModal';
import {
  UserCheck,
  LayoutDashboard,
  Trophy,
  Award,
  Activity,
  Shield,
  MapPin,
  Calendar,
  Lock,
  Eye,
  CheckCircle,
  Edit3,
  Save,
  Check,
  Menu,
  X,
  LogOut,
  User,
  History,
  TrendingUp,
  ShieldCheck,
  QrCode,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Gift,
  Settings,
  Bell,
  KeyRound,
  Download,
  Smartphone,
} from 'lucide-react';
import { getCurrentSession, clearSession, UserSession } from '../../../lib/authService';
import { PlayerIdCardModal } from '../../../components/PlayerIdCardModal';
import { PlayerInaamModal } from '../../../components/PlayerInaamModal';
import { generatePlayerScoutingReport } from '../../../lib/cricketAiService';
import ImageUpload from '../../../components/ImageUpload';
import { useSiteBranding } from '../../../lib/brandingContext';
import RoleRestrictedNotice from '../../../components/RoleRestrictedNotice';
import { supabase, isSupabaseConfigured, saveWebUserAvatar } from '../../../lib/supabaseClient';

export default function PlayerDashboardPage() {
  const { branding } = useSiteBranding();
  const [session, setSession] = useState<UserSession | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [idModalOpen, setIdModalOpen] = useState(false);
  const [inaamModalOpen, setInaamModalOpen] = useState(false);
  const [upiId, setUpiId] = useState('vickysingh18@upi');
  const [activeMenu, setActiveMenu] = useState<
    'overview' | 'profile' | 'performance' | 'privacy' | 'honors' | 'history' | 'idcard' | 'ai_scout' | 'inaam' | 'settings'
  >('overview');

  // Editable Player Characteristics
  const [playerName, setPlayerName] = useState('');
  const [playingRole, setPlayingRole] = useState('Top-Order Batsman');
  const [jerseyNumber, setJerseyNumber] = useState('18');
  const [battingStyle, setBattingStyle] = useState('Right-Handed Bat');
  const [bowlingStyle, setBowlingStyle] = useState('Right-Arm Offbreak');
  const [battingOrder, setBattingOrder] = useState('Top Order (#3)');
  const [privacyHidden, setPrivacyHidden] = useState(true);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Settings State
  const [playerWhatsapp, setPlayerWhatsapp] = useState('');
  const [matchAlertsWhatsapp, setMatchAlertsWhatsapp] = useState(true);
  const [milestoneAlerts, setMilestoneAlerts] = useState(true);
  const [scoutingPublic, setScoutingPublic] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    const s = getCurrentSession();
    setSession(s);
    setAuthChecked(true);
    if (s?.name) setPlayerName(s.name);
    if (s?.phone) setPlayerWhatsapp(s.phone);
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(
          `cricketmitra_player_profile_${(s?.loginId || 'default').toLowerCase()}`
        );
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.playerName) setPlayerName(parsed.playerName);
          if (parsed.playingRole) setPlayingRole(parsed.playingRole);
          if (parsed.jerseyNumber) setJerseyNumber(parsed.jerseyNumber);
          if (parsed.battingStyle) setBattingStyle(parsed.battingStyle);
          if (parsed.bowlingStyle) setBowlingStyle(parsed.bowlingStyle);
          if (parsed.battingOrder) setBattingOrder(parsed.battingOrder);
          if (parsed.profilePhotoUrl) setProfilePhotoUrl(parsed.profilePhotoUrl);
          if (parsed.upiId) setUpiId(parsed.upiId);
        }
      } catch {}
    }
  }, []);

  const handleLogout = () => {
    clearSession();
    window.location.href = '/login';
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          `cricketmitra_player_profile_${(session?.loginId || 'default').toLowerCase()}`,
          JSON.stringify({
            playerName,
            playingRole,
            jerseyNumber,
            battingStyle,
            bowlingStyle,
            battingOrder,
            profilePhotoUrl,
            upiId,
          })
        );
      } catch {}
    }
    if (profilePhotoUrl && session?.loginId) {
      saveWebUserAvatar(session.loginId, profilePhotoUrl).catch(() => {});
    }
    if (isSupabaseConfigured && supabase && playerName.trim()) {
      const { data: existing } = await supabase
        .from('players')
        .select('id')
        .ilike('full_name', playerName.trim())
        .limit(1)
        .single();
      if (existing?.id) {
        await supabase
          .from('players')
          .update({
            playing_role: playingRole,
            batting_style: battingStyle,
            bowling_style: bowlingStyle,
            ...(profilePhotoUrl ? { profile_photo_url: profilePhotoUrl } : {}),
          })
          .eq('id', existing.id);
      }
    }
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'Profile & ID', icon: User },
    { id: 'performance', label: 'Stats & History', icon: TrendingUp },
    { id: 'honors', label: 'Honors & Rewards', icon: Award, count: 3 },
    { id: 'ai_scout', label: 'AI Scout', icon: Sparkles, badgeColor: 'bg-purple-500 text-white', count: 'A+' },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  if (authChecked && (!session || (session.role !== 'player' && session.role !== 'admin'))) {
    return (
      <RoleRestrictedNotice
        requiredRole="player"
        roleTitle="Cricket Player"
        currentSession={session}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col">
      {/* Top Bar */}
      <div className="bg-[#102D24] text-white px-4 py-3 flex items-center justify-between border-b border-[#16A36A]/30 sticky top-0 z-40">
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
                <span className="text-base font-black text-white">{session?.name || playerName}</span>
                <span className="text-[10px] bg-purple-500 text-white font-bold px-1.5 py-0.2 rounded uppercase">
                  Player
                </span>
              </div>
              <p className="text-[11px] text-emerald-300">
                {playingRole} • #{jerseyNumber}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setIdModalOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-3 py-1.5 rounded-xl transition-all shadow active:scale-95"
          >
            <ShieldCheck size={14} />
            <span>Digital ID Pass</span>
          </button>
          <button
            type="button"
            onClick={() => setEditProfileOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <span>Edit Profile</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-red-600/80 hover:bg-red-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Left Sidebar + Right Work Area */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {/* LEFT SIDEBAR MENU */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-64 bg-[#102D24] text-white pt-20 lg:pt-16 transform transition-transform lg:translate-x-0 lg:static lg:block border-r border-[#16A36A]/30 shrink-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 space-y-1">
            <div className="text-[10px] font-black text-emerald-400 uppercase tracking-wider px-3 mb-2">
              Player Menu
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
                        isActive ? 'bg-[#102D24] text-white' : 'bg-emerald-950 text-emerald-300'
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
            <div className="text-[10px] font-bold text-slate-400 uppercase">Cap Leader</div>
            <div className="text-amber-300 font-semibold text-[11px]">
              🏏 Orange Cap Leader<br />
              385 Runs (Avg: 42.7)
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
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
          {saveSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-emerald-900 animate-fadeIn">
              <CheckCircle size={18} className="text-[#16A36A]" />
              <span>Playing characteristics saved successfully!</span>
            </div>
          )}

          {/* 1. OVERVIEW */}
          {activeMenu === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-3xl bg-[#102D24] text-[#F4B942] font-black text-2xl flex items-center justify-center border-2 border-[#16A36A] shadow-md shrink-0">
                    VS
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-[#102D24]">{playerName}</h2>
                    <p className="text-xs text-slate-500">
                      {playingRole} • Jersey #{jerseyNumber}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5">
                    <Trophy size={14} className="text-amber-600" />
                    <span>Orange Cap Leader (#1 in Runs)</span>
                  </span>
                </div>
              </div>

              {/* Career Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Matches</div>
                  <div className="text-2xl font-black text-[#102D24] mt-0.5">14</div>
                  <div className="text-[10px] text-slate-500">SPL & Cups</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Total Runs</div>
                  <div className="text-2xl font-black text-amber-600 mt-0.5">385</div>
                  <div className="text-[10px] text-emerald-600 font-bold">Orange Cap #1</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Batting Avg</div>
                  <div className="text-2xl font-black text-[#102D24] mt-0.5">42.7</div>
                  <div className="text-[10px] text-slate-500">9 Innings</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Strike Rate</div>
                  <div className="text-2xl font-black text-[#16A36A] mt-0.5">148.5</div>
                  <div className="text-[10px] text-slate-500">Boundary Heavy</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Highest Score</div>
                  <div className="text-2xl font-black text-[#102D24] mt-0.5">86*</div>
                  <div className="text-[10px] text-slate-500">vs Urjanagar</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">Fifties (50s)</div>
                  <div className="text-2xl font-black text-[#102D24] mt-0.5">3</div>
                  <div className="text-[10px] text-slate-500">38 Fours, 18 Sixes</div>
                </div>
              </div>
            </div>
          )}

          {/* 2. PROFILE EDIT */}
          {activeMenu === 'profile' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-xs">
                <button type="button" onClick={() => setActiveMenu('profile')} className="px-3 py-1.5 rounded-xl bg-[#102D24] text-white font-bold">Profile Info</button>
                <button type="button" onClick={() => setActiveMenu('idcard')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Digital ID Card</button>
                <button type="button" onClick={() => setActiveMenu('privacy')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Privacy</button>
              </div>
              <h2 className="text-2xl font-black text-[#102D24]">Edit Playing Characteristics</h2>
              <p className="text-xs text-slate-500">Keep your batting style, bowling style, and preferred position up to date.</p>

              <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
                <div>
                  <ImageUpload
                    label="Player Profile Photo"
                    value={profilePhotoUrl}
                    onChange={setProfilePhotoUrl}
                    aspectRatio="square"
                    placeholderText="Upload Profile Photo or Headshot"
                    helperText="Square photo displayed on digital ID card and rankings"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Display Name</label>
                    <input
                      type="text"
                      required
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Primary Playing Role</label>
                    <select
                      value={playingRole}
                      onChange={(e) => setPlayingRole(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                    >
                      <option value="Top-Order Batsman">Top-Order Batsman</option>
                      <option value="Middle-Order Batsman">Middle-Order Batsman</option>
                      <option value="Finisher">Finisher</option>
                      <option value="All-Rounder">All-Rounder</option>
                      <option value="Wicketkeeper Batsman">Wicketkeeper Batsman</option>
                      <option value="Bowler">Bowler</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Batting Style</label>
                    <select
                      value={battingStyle}
                      onChange={(e) => setBattingStyle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                    >
                      <option value="Right-Handed Bat">Right-Handed Bat</option>
                      <option value="Left-Handed Bat">Left-Handed Bat</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Bowling Style</label>
                    <select
                      value={bowlingStyle}
                      onChange={(e) => setBowlingStyle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                    >
                      <option value="Right-Arm Offbreak">Right-Arm Offbreak</option>
                      <option value="Right-Arm Legbreak">Right-Arm Legbreak</option>
                      <option value="Right-Arm Fast">Right-Arm Fast</option>
                      <option value="Left-Arm Fast">Left-Arm Fast</option>
                      <option value="None">None (Pure Batsman)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Preferred Batting Order</label>
                    <select
                      value={battingOrder}
                      onChange={(e) => setBattingOrder(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                    >
                      <option value="Opener (#1 or #2)">Opener (#1 or #2)</option>
                      <option value="Top Order (#3)">Top Order (#3)</option>
                      <option value="Middle Order (#4 or #5)">Middle Order (#4 or #5)</option>
                      <option value="Lower Order">Lower Order</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold py-3 px-6 rounded-xl text-xs sm:text-sm shadow flex items-center gap-1.5"
                  >
                    <Save size={16} />
                    <span>Save Playing Profile</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 3. PERFORMANCE BREAKDOWN */}
          {activeMenu === 'performance' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-xs">
                <button type="button" onClick={() => setActiveMenu('performance')} className="px-3 py-1.5 rounded-xl bg-[#102D24] text-white font-bold">Performance Stats</button>
                <button type="button" onClick={() => setActiveMenu('history')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Club History</button>
              </div>
              <h2 className="text-2xl font-black text-[#102D24]">Innings-by-Innings Breakdown</h2>
              <div className="space-y-3">
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-bold text-[#102D24]">SPL Match 3 vs Urjanagar Blasters</div>
                    <div className="text-slate-500">Gandhi Maidan, Sarotiya</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-amber-700 text-sm">86* (44 balls)</div>
                    <div className="text-[11px] text-emerald-700 font-semibold">9 Fours, 4 Sixes • SR: 195.4</div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-bold text-[#102D24]">SPL Match 1 vs Godda Warriors</div>
                    <div className="text-slate-500">Gandhi Maidan, Sarotiya</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-amber-700 text-sm">64 (38 balls)</div>
                    <div className="text-[11px] text-slate-500">6 Fours, 2 Sixes • SR: 168.4</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. PRIVACY GUARD */}
          {activeMenu === 'privacy' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-xs">
                <button type="button" onClick={() => setActiveMenu('profile')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Profile Info</button>
                <button type="button" onClick={() => setActiveMenu('idcard')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Digital ID Card</button>
                <button type="button" onClick={() => setActiveMenu('privacy')} className="px-3 py-1.5 rounded-xl bg-[#102D24] text-white font-bold">Privacy</button>
              </div>
              <h2 className="text-2xl font-black text-[#102D24]">Contact Privacy Guard</h2>
              <p className="text-xs text-slate-500">Protect personal mobile number and email from public exposure.</p>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-800">Mobile Number Privacy</div>
                  <p className="text-slate-500">Keep phone hidden from public match scorecards.</p>
                </div>
                <button
                  onClick={() => setPrivacyHidden(!privacyHidden)}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs ${
                    privacyHidden ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {privacyHidden ? '🔒 Number Protected' : 'Public'}
                </button>
              </div>
            </div>
          )}

          {/* 5. HONORS */}
          {activeMenu === 'honors' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-xs">
                <button type="button" onClick={() => setActiveMenu('honors')} className="px-3 py-1.5 rounded-xl bg-[#102D24] text-white font-bold">Trophies &amp; Honors</button>
                <button type="button" onClick={() => setActiveMenu('inaam')} className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold">🎁 UPI Inaam / Rewards</button>
              </div>
              <h2 className="text-2xl font-black text-[#102D24]">Honors & Match Medals</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-1 text-xs">
                  <Award size={24} className="text-amber-600 mb-1" />
                  <div className="font-bold text-amber-900">Player of the Match</div>
                  <p className="text-slate-600">86* off 44 balls vs Urjanagar</p>
                </div>
                <div className="p-4 bg-purple-50 rounded-2xl border border-purple-200 space-y-1 text-xs">
                  <Trophy size={24} className="text-purple-600 mb-1" />
                  <div className="font-bold text-purple-900">Orange Cap Leader</div>
                  <p className="text-slate-600">Leading run-scorer (385 runs)</p>
                </div>
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1 text-xs">
                  <CheckCircle size={24} className="text-[#16A36A] mb-1" />
                  <div className="font-bold text-emerald-900">SPL Season 3 Finalist</div>
                  <p className="text-slate-600">Runner-up medal (2025)</p>
                </div>
              </div>
            </div>
          )}

          {/* 6. HISTORY */}
          {activeMenu === 'history' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-xs">
                <button type="button" onClick={() => setActiveMenu('performance')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Performance Stats</button>
                <button type="button" onClick={() => setActiveMenu('history')} className="px-3 py-1.5 rounded-xl bg-[#102D24] text-white font-bold">Club History</button>
              </div>
              <h2 className="text-2xl font-black text-[#102D24]">Club Affiliation History</h2>
              <div className="space-y-2 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl flex justify-between">
                  <span className="font-bold text-[#102D24]">Sarotiya Super Kings</span>
                  <span className="text-emerald-700 font-bold">2024 – Present (Current)</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl flex justify-between">
                  <span className="font-bold text-slate-600">Mahagama Young Stars</span>
                  <span className="text-slate-400">2022 – 2023</span>
                </div>
              </div>
            </div>
          )}

          {/* 7. DIGITAL ID CARD TAB */}
          {activeMenu === 'idcard' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-xs">
                <button type="button" onClick={() => setActiveMenu('profile')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Profile Info</button>
                <button type="button" onClick={() => setActiveMenu('idcard')} className="px-3 py-1.5 rounded-xl bg-[#102D24] text-white font-bold">Digital ID Card</button>
                <button type="button" onClick={() => setActiveMenu('privacy')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Privacy</button>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Verified Digital Match Pass</h2>
                  <p className="text-xs text-slate-500">Official tournament ID card with verified digital QR pass for toss check-in.</p>
                </div>
                <button
                  onClick={() => setIdModalOpen(true)}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-2 shadow"
                >
                  <ShieldCheck size={16} />
                  <span>Preview Full ID Badge</span>
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between">
                <div>
                  <span className="font-bold block text-sm">Player ID: PL-GODDA-2026-084</span>
                  <span className="text-slate-600">Registered to Sarotiya Super Kings • Verified by Godda District Board</span>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-bold text-xs">
                  Active
                </span>
              </div>
            </div>
          )}

          {/* 8. CRICANALYST AI SCOUT TAB */}
          {activeMenu === 'ai_scout' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-[#102D24]">CricAnalyst AI Performance Scout</h2>
                    <p className="text-xs text-slate-500">
                      Machine-learning evaluation of match telemetry, boundary efficiency, and batting mechanics.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-xl bg-purple-100 text-purple-900 font-extrabold text-xs">
                    Grade: A+ Elite Matchwinner
                  </span>
                </div>
              </div>

              {/* Grid: Strengths vs Blindspots */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                {/* Tactical Strengths */}
                <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#16A36A]" />
                    <span>AI-Identified Tactical Strengths</span>
                  </div>
                  <ul className="space-y-2 text-slate-700">
                    <li className="flex items-start gap-2">
                      <span className="text-[#16A36A] font-bold">✓</span>
                      <span><strong>Death Overs Acceleration:</strong> Strike rate jumps to 194.2 in overs 13–16 with 42% boundary percentage.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#16A36A] font-bold">✓</span>
                      <span><strong>Medium-Pace Dominance:</strong> Powerful pull and lofted drive execution against medium pacers in Gandhi Maidan conditions.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#16A36A] font-bold">✓</span>
                      <span><strong>High Running Conversion:</strong> 78% of 1s converted into rapid 2s between wickets.</span>
                    </li>
                  </ul>
                </div>

                {/* Key Vulnerabilities */}
                <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Vulnerabilities & Tactical Blindspots</span>
                  </div>
                  <ul className="space-y-2 text-slate-700">
                    <li className="flex items-start gap-2">
                      <span className="text-amber-600 font-bold">⚠</span>
                      <span><strong>Inswinging Left-Arm Pace:</strong> Dismissed 3 times in 8 innings when bowled full and swinging inwards on the stumps.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-amber-600 font-bold">⚠</span>
                      <span><strong>Early Innings Dot Pressure:</strong> First 6 balls faced average only 4.2 strike rate; aggressive opponents bowl tight maiden attempts.</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Opponent Matchup Warning for Captain */}
              <div className="p-4 rounded-2xl bg-slate-900 text-white border border-purple-500/30 text-xs space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-400 block">
                  AI Tactical Coaching Advice
                </span>
                <p className="text-slate-200 leading-relaxed">
                  <strong>Recommended Gameplan:</strong> Anchor the powerplay cautiously against opening swing. Once settled, target the shorter straight boundary towards the pavilion end. Ideal batting position: <strong>Number 3 (Anchor & Accelerator)</strong>.
                </p>
              </div>
            </div>
          )}

          {/* 9. UPI REWARDS & INAAM LEDGER */}
          {activeMenu === 'inaam' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-xs">
                <button type="button" onClick={() => setActiveMenu('honors')} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Trophies &amp; Honors</button>
                <button type="button" onClick={() => setActiveMenu('inaam')} className="px-3 py-1.5 rounded-xl bg-[#102D24] text-white font-bold">🎁 UPI Inaam / Rewards</button>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
                    <span>Direct UPI Inaam Ledger</span>
                    <Gift size={18} className="text-amber-500" />
                  </h2>
                  <p className="text-xs text-slate-500">
                    Spectators and village elders send cash rewards straight to your UPI ID during matches.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInaamModalOpen(true)}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow active:scale-95 transition-all self-start sm:self-auto"
                >
                  <Gift size={14} />
                  <span>Test Fan Inaam QR</span>
                </button>
              </div>

              {/* UPI ID Setting Card */}
              <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 block">
                    Your Registered UPI Payment Address
                  </span>
                  <div className="font-mono font-black text-sm text-[#102D24] mt-0.5">{upiId}</div>
                  <p className="text-slate-500 mt-1">
                    All fan tips and boundary rewards are deposited directly into your bank via UPI. 0% platform fee.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-xs bg-white font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => alert(`UPI ID updated to: ${upiId}`)}
                    className="px-3 py-1.5 rounded-lg bg-[#102D24] text-white font-bold text-xs"
                  >
                    Save
                  </button>
                </div>
              </div>

              {/* Rewards Received Ledger */}
              <div className="space-y-3">
                <h3 className="font-black text-sm text-[#102D24]">Recent Rewards Received (Total: ₹1,504)</h3>
                <div className="space-y-2">
                  {[
                    { from: 'Mukhiya Sanjay Yadav', amount: 501, reason: '3 Consecutive Sixes vs Godda Warriors', date: 'Yesterday' },
                    { from: 'Urjanagar Cricket Fans Club', amount: 251, reason: '76* Match-Winning Knock', date: '3 days ago' },
                    { from: 'Sarotiya Youth Club Committee', amount: 501, reason: 'Man of the Match Performance', date: 'Last week' },
                    { from: 'Village Cricket Supporter', amount: 251, reason: 'Spectacular Diving Boundary Catch', date: 'Last week' },
                  ].map((r, i) => (
                    <div key={i} className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold text-[#102D24]">{r.from}</div>
                        <div className="text-slate-500 text-[11px]">{r.reason}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{r.date}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-black text-emerald-700 text-sm">₹{r.amount}</div>
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">
                          Deposited
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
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
                      Player Profile & Account Settings
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Manage your contact details, match alert preferences, prize money UPI, and digital career resume.
                    </p>
                  </div>
                  {settingsSaved && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                      <Check className="w-4 h-4" /> Settings Saved!
                    </div>
                  )}
                </div>

                <div className="mt-6 space-y-6">
                  {/* Contact & Verification Info */}
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-emerald-600" />
                      WhatsApp & Verification Contact
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          WhatsApp Number (Used for Duplicate Identification)
                        </label>
                        <input
                          type="text"
                          value={playerWhatsapp}
                          onChange={(e) => setPlayerWhatsapp(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <p className="text-[11px] text-slate-400 mt-1">
                          Guarantees your career stats stay linked even if you play for different tournament teams.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Prize Money UPI ID (Inaam Direct Transfer)
                        </label>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <p className="text-[11px] text-slate-400 mt-1">
                          Man of the Match cash prizes will be sent directly to this VPA.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Match Notifications */}
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                      <Bell className="w-4 h-4 text-amber-500" />
                      Alerts & Notifications
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 cursor-pointer border border-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-[#102D24]">Playing XI WhatsApp Notification</p>
                          <p className="text-xs text-slate-500">
                            Receive an instant WhatsApp message when the team manager or captain adds you to the match lineup.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={matchAlertsWhatsapp}
                          onChange={(e) => setMatchAlertsWhatsapp(e.target.checked)}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>

                      <label className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 cursor-pointer border border-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-[#102D24]">Personal Milestone & MoTM Alerts</p>
                          <p className="text-xs text-slate-500">
                            Get notified whenever you score 50+, take 3+ wickets, or win Man of the Match with poster download link.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={milestoneAlerts}
                          onChange={(e) => setMilestoneAlerts(e.target.checked)}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Scouting Visibility */}
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-indigo-500" />
                      Career Visibility & Scouting
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 cursor-pointer border border-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-[#102D24]">Public Scouting & Auction Pool</p>
                          <p className="text-xs text-slate-500">
                            Allow organizers and team owners across tournaments to scout your career batting & bowling stats for upcoming player auctions.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={scoutingPublic}
                          onChange={(e) => setScoutingPublic(e.target.checked)}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Export Resume */}
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                      <Download className="w-4 h-4 text-slate-500" />
                      Career Data Backup
                    </h3>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-sm text-[#102D24]">Export Digital Career Resume</p>
                        <p className="text-xs text-slate-500">
                          Download a complete verified record of all {session?.name || playerName} matches, venues played, and honors in JSON format.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const resumeData = {
                            player: playerName,
                            role: playingRole,
                            jersey: jerseyNumber,
                            totalMatches: 24,
                            totalRuns: 385,
                            totalWickets: 19,
                            upi: upiId,
                            exportedAt: new Date().toISOString()
                          };
                          const blob = new Blob([JSON.stringify(resumeData, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `${playerName.toLowerCase().replace(/\s+/g, '_')}_career_resume.json`;
                          a.click();
                        }}
                        className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 shadow-sm transition-all"
                      >
                        Download Resume
                      </button>
                    </div>
                  </div>

                  {/* Save button */}
                  <div className="pt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsSaved(true);
                        setTimeout(() => setSettingsSaved(false), 3000);
                      }}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-all"
                    >
                      Save Player Settings
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <PlayerIdCardModal
        isOpen={idModalOpen}
        onClose={() => setIdModalOpen(false)}
        player={{
          id: 'PL-GODDA-2026-084',
          fullName: playerName,
          jerseyNumber: 18,
          teamName: 'Sarotiya Super Kings',
          role: playingRole,
          battingStyle,
          bowlingStyle,
          locality: 'Sarotiya, Mahagama (Godda, Jharkhand - 814165)',
          aadhaarVerified: true,
          registrationDate: 'January 2026',
          statsSummary: {
            matches: 24,
            runs: 385,
            wickets: 19,
            highestScore: 86,
          },
        }}
      />

      <PlayerInaamModal
        isOpen={inaamModalOpen}
        onClose={() => setInaamModalOpen(false)}
        playerName={playerName}
        teamName="Sarotiya Super Kings"
        playerRole={playingRole}
        upiId={upiId}
      />

      {/* Mobile-First Sticky Bottom Action Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#102D24] border-t border-emerald-800 px-2 py-1.5 flex items-center justify-around text-[10px] font-bold text-emerald-200 shadow-2xl">
        {[
          { id: 'overview', label: 'Overview', icon: LayoutDashboard },
          { id: 'profile', label: 'Profile', icon: User },
          { id: 'performance', label: 'Stats', icon: TrendingUp },
          { id: 'honors', label: 'Honors', icon: Award },
          { id: 'settings', label: 'Settings', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeMenu === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveMenu(item.id as any)}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl ${
                active ? 'bg-[#16A36A] text-white' : 'text-emerald-200'
              }`}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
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
