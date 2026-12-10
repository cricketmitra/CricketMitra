'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import AccountSettingsModal from '../../../components/AccountSettingsModal';
import {
  Users,
  LayoutDashboard,
  Trophy,
  Shield,
  PlusCircle,
  Calendar,
  MapPin,
  CheckCircle,
  Clock,
  UserPlus,
  ArrowRight,
  TrendingUp,
  Shirt,
  Trash2,
  Edit2,
  Check,
  Menu,
  X,
  LogOut,
  Settings,
  ShieldCheck,
  Gavel,
  QrCode,
  CreditCard,
  Search,
} from 'lucide-react';
import { getCurrentSession, clearSession, resetPasswordAsync, UserSession } from '../../../lib/authService';
import { PlayerIdCardModal } from '../../../components/PlayerIdCardModal';
import { AuctionRoomModal } from '../../../components/AuctionRoomModal';
import { TeamTournamentEntryModal } from '../../../components/TeamTournamentEntryModal';
import ImageUpload from '../../../components/ImageUpload';
import PlayerCombobox from '../../../components/PlayerCombobox';
import {
  validatePlayerTournamentEligibility,
  enrollPlayerInTournamentSquad,
} from '../../../lib/playerService';
import {
  saveWebUserAvatar,
  getTournamentRegistrations,
  getTournaments,
  TournamentRegistrationItem,
  supabase,
  isSupabaseConfigured,
} from '../../../lib/supabaseClient';
import { Tournament } from '@cricketmitra/shared';
import { useSiteBranding } from '../../../lib/brandingContext';
import RoleRestrictedNotice from '../../../components/RoleRestrictedNotice';

export default function TeamCaptainDashboardPage() {
  const { branding } = useSiteBranding();
  const [session, setSession] = useState<UserSession | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [auctionOpen, setAuctionOpen] = useState(false);
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [teamLogoUrl, setTeamLogoUrl] = useState('/favicon.svg');

  // Editable Team Settings State
  const [teamName, setTeamName] = useState('Sarotiya Super Kings');
  const [shortCode, setShortCode] = useState('SSK');
  const [homeGround, setHomeGround] = useState('Gandhi Maidan');
  const [captainPhone, setCaptainPhone] = useState('+91 98765 43213');
  const [primaryColor, setPrimaryColor] = useState('#102D24');
  const [secondaryColor, setSecondaryColor] = useState('#F4B942');
  const [openTrials, setOpenTrials] = useState(true);
  const [whatsappMatchAlerts, setWhatsappMatchAlerts] = useState(true);
  const [whatsappTossAlerts, setWhatsappTossAlerts] = useState(true);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [playingXILocked, setPlayingXILocked] = useState(false);
  const [impactPlayerName, setImpactPlayerName] = useState('');
  const [tossPreference, setTossPreference] = useState<'Bat First' | 'Bowl First'>('Bat First');
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, 'Available' | 'Injured' | 'Rested'>>({});
  const [playerIdProofUrl, setPlayerIdProofUrl] = useState<string>('');
  const [ageCategory, setAgeCategory] = useState<'Open' | 'Under-19' | 'Senior'>('Open');
  const [selectedTournamentForEntry, setSelectedTournamentForEntry] = useState<any>({
    tournamentId: 'tr2',
    tournamentName: 'Mahagama Champions Trophy 2026',
    organizerName: 'Mahagama Sports Association',
    organizerUpiId: 'mahagama.cricket@upi',
    venue: 'Mahagama Stadium Ground, Godda',
    dates: 'Starts 18 Nov 2026',
    totalEntryFee: 2000,
    advanceDepositRequired: 1000,
    lbwRule: 'No (Tennis Standard)',
    localityRule: 'Open for All Teams & Players (No Locality Restriction)',
    freeHitRule: 'Yes (All No-Balls)',
  });
  const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
  const [activeMenu, setActiveMenu] = useState<
    'overview' | 'squad' | 'playing_xi' | 'enroll' | 'tournaments' | 'matches' | 'settings' | 'auction'
  >('overview');
  const [newAccountPass, setNewAccountPass] = useState('');
  const [confirmAccountPass, setConfirmAccountPass] = useState('');
  const [passChangeMsg, setPassChangeMsg] = useState<string | null>(null);
  const [passChanging, setPassChanging] = useState(false);
  const [bulkSquadOpen, setBulkSquadOpen] = useState(false);
  const [bulkSquadText, setBulkSquadText] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash.replace('#tab=', '');
    const saved = sessionStorage.getItem('cm_captain_tab');
    const candidate = (hash || saved || '') as any;
    if (candidate && ['overview', 'squad', 'playing_xi', 'enroll', 'tournaments', 'matches', 'settings', 'auction'].includes(candidate)) {
      setActiveMenu(candidate);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem('cm_captain_tab', activeMenu);
    if (window.location.hash !== `#tab=${activeMenu}`) {
      window.history.replaceState(null, '', `#tab=${activeMenu}`);
    }
  }, [activeMenu]);

  const handleOpenPlayerCard = (p: any) => {
    setSelectedPlayer({
      id: `PL-GODDA-2026-${p.jersey * 11}`,
      fullName: p.name.replace(/ \((C|VC|WK)\)/, ''),
      jerseyNumber: p.jersey,
      teamName: 'Sarotiya Super Kings',
      role: p.role,
      battingStyle: p.batting,
      bowlingStyle: p.bowling,
      locality: 'Sarotiya, Mahagama (Godda, 814165)',
      aadhaarVerified: true,
      registrationDate: 'January 2026',
      statsSummary: {
        matches: 12,
        runs: p.runs,
        wickets: p.wickets,
        highestScore: p.runs > 100 ? 76 : 38,
      },
    });
    setCardModalOpen(true);
  };

  const [squad, setSquad] = useState([
    { id: 'p1', name: 'Aman Kumar (C)', role: 'All-Rounder', batting: 'Right Hand', bowling: 'Right-arm Fast', runs: 342, wickets: 14, inPlayingXI: true, jersey: 7 },
    { id: 'p2', name: 'Vicky Singh (VC)', role: 'Batsman', batting: 'Right Hand', bowling: 'Right-arm Offbreak', runs: 385, wickets: 0, inPlayingXI: true, jersey: 18 },
    { id: 'p3', name: 'Rohit Mandal (WK)', role: 'Wicketkeeper Batsman', batting: 'Right Hand', bowling: 'None', runs: 184, wickets: 0, inPlayingXI: true, jersey: 1 },
    { id: 'p4', name: 'Md. Imran', role: 'Bowler', batting: 'Right Hand', bowling: 'Left-arm Fast Medium', runs: 42, wickets: 16, inPlayingXI: true, jersey: 99 },
    { id: 'p5', name: 'Pankaj Kumar', role: 'All-Rounder', batting: 'Left Hand', bowling: 'Right-arm Legbreak', runs: 198, wickets: 11, inPlayingXI: true, jersey: 10 },
    { id: 'p6', name: 'Suraj Soren', role: 'Batsman', batting: 'Right Hand', bowling: 'None', runs: 154, wickets: 0, inPlayingXI: true, jersey: 45 },
    { id: 'p7', name: 'Deepak Murmu', role: 'Bowler', batting: 'Right Hand', bowling: 'Right-arm Medium', runs: 28, wickets: 12, inPlayingXI: true, jersey: 8 },
    { id: 'p8', name: 'Ashish Paswan', role: 'Bowler', batting: 'Right Hand', bowling: 'Right-arm Offbreak', runs: 16, wickets: 9, inPlayingXI: true, jersey: 23 },
    { id: 'p9', name: 'Bittu Kumar', role: 'Batsman', batting: 'Left Hand', bowling: 'None', runs: 112, wickets: 0, inPlayingXI: true, jersey: 11 },
    { id: 'p10', name: 'Gautam Sharma', role: 'All-Rounder', batting: 'Right Hand', bowling: 'Right-arm Medium', runs: 85, wickets: 6, inPlayingXI: true, jersey: 5 },
    { id: 'p11', name: 'Kunal Roy', role: 'Bowler', batting: 'Right Hand', bowling: 'Right-arm Fast', runs: 12, wickets: 8, inPlayingXI: true, jersey: 17 },
    { id: 'p12', name: 'Manish Pandey', role: 'Batsman', batting: 'Right Hand', bowling: 'Right-arm Medium', runs: 45, wickets: 0, inPlayingXI: false, jersey: 19 },
    { id: 'p13', name: 'Ravi Teja', role: 'Bowler', batting: 'Right Hand', bowling: 'Left-arm Orthodox', runs: 15, wickets: 3, inPlayingXI: false, jersey: 33 },
  ]);

  const [newPlayer, setNewPlayer] = useState({ name: '', role: 'All-Rounder', batting: 'Right Hand', bowling: 'Right-arm Medium', jersey: 25 });
  const [teamNotice, setTeamNotice] = useState<string | null>(null);
  const [liveRegistrations, setLiveRegistrations] = useState<TournamentRegistrationItem[]>([]);
  const [openTournaments, setOpenTournaments] = useState<Tournament[]>([]);

  // Tournament applications state
  const [tournaments, setTournaments] = useState([
    {
      id: 'tr1',
      name: 'Sarotiya Premier League 2026',
      organizer: 'Sarotiya Youth Cricket Club',
      format: 'T20 Leather Ball',
      status: 'approved',
      entryFee: 1500,
      dates: '01 Nov – 15 Nov 2026',
      points: 6,
      rank: 1,
    },
    {
      id: 'tr2',
      name: 'Mahagama Champions Trophy 2026',
      organizer: 'Mahagama Sports Association',
      format: 'T10 Tennis Ball',
      status: 'pending',
      entryFee: 1000,
      dates: 'Starts 18 Nov 2026',
      points: 0,
      rank: null,
    },
  ]);

  useEffect(() => {
    const s = getCurrentSession();
    setSession(s);
    setAuthChecked(true);
    if (s?.teamName) {
      setTeamName(s.teamName);
      setShortCode(
        s.teamName
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 4) || 'TEAM'
      );
    }
    if (s?.phone) setCaptainPhone(s.phone);
    if (s?.locality) setHomeGround(s.locality);
    if (typeof window !== 'undefined') {
      try {
        const savedSettings = localStorage.getItem(
          `cricketmitra_team_settings_${(s?.loginId || 'default').toLowerCase()}`
        );
        if (savedSettings) {
          const parsed = JSON.parse(savedSettings);
          if (parsed.teamName) setTeamName(parsed.teamName);
          if (parsed.shortCode) setShortCode(parsed.shortCode);
          if (parsed.homeGround) setHomeGround(parsed.homeGround);
          if (parsed.captainPhone) setCaptainPhone(parsed.captainPhone);
          if (parsed.primaryColor) setPrimaryColor(parsed.primaryColor);
          if (parsed.secondaryColor) setSecondaryColor(parsed.secondaryColor);
          if (parsed.teamLogoUrl) setTeamLogoUrl(parsed.teamLogoUrl);
        }
      } catch {}
    }

    getTournaments()
      .then((allT) => {
        if (allT && allT.length > 0) {
          setOpenTournaments(
            allT.filter((t) => t.status === 'registration_open' || t.status === 'published' || t.status === 'ongoing')
          );
        }
      })
      .catch(() => {});

    getTournamentRegistrations()
      .then((rows) => {
        if (rows && rows.length > 0) {
          setLiveRegistrations(rows);
          const myReg = rows.find(
            (r) =>
              (s?.teamName && r.team_name.toLowerCase() === s.teamName.toLowerCase()) ||
              (s?.phone && r.captain_phone === s.phone) ||
              (s?.loginId && r.notes?.toLowerCase().includes(s.loginId.toLowerCase()))
          );
          if (myReg) {
            setTeamName(myReg.team_name);
            if (myReg.captain_phone) setCaptainPhone(myReg.captain_phone);
            if (myReg.city_village) setHomeGround(myReg.city_village);
            if (myReg.squad && myReg.squad.length > 0) {
              setSquad(
                myReg.squad.map((p: any, idx: number) => ({
                  id: `reg-p-${idx + 1}`,
                  name: p.name,
                  role: p.role || 'All-Rounder',
                  batting: 'Right Hand',
                  bowling: 'Right-arm Medium',
                  runs: 0,
                  wickets: 0,
                  inPlayingXI: idx < 11,
                  jersey: p.jersey || idx + 1,
                }))
              );
            }
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleDownloadReceipt = (reg: {
    tournamentName: string;
    teamName: string;
    captainName: string;
    utrNumber: string;
    amountPaid: number;
    status: string;
    notes?: string;
  }) => {
    const receiptText = [
      '========================================',
      '    CRICKETMITRA ENTRY RECEIPT',
      '========================================',
      `Tournament : ${reg.tournamentName}`,
      `Team Name  : ${reg.teamName}`,
      `Captain    : ${reg.captainName}`,
      `Status     : ${reg.status.toUpperCase()}`,
      `UTR / Ref  : ${reg.utrNumber || 'N/A'}`,
      `Amount Paid: Rs.${reg.amountPaid || 0}`,
      reg.notes ? `Host Note  : ${reg.notes}` : '',
      `Generated  : ${new Date().toLocaleString('en-IN')}`,
      '========================================',
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard?.writeText(receiptText);
    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CricketMitra-Receipt-${reg.teamName.replace(/[^a-z0-9]+/gi, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setTeamNotice(`Entry Receipt downloaded & copied for ${reg.tournamentName}!`);
    setTimeout(() => setTeamNotice(null), 3000);
  };

  const handleLogout = () => {
    clearSession();
    window.location.href = '/login';
  };

  const handleCycleAvailability = (id: string) => {
    const order: Array<'Available' | 'Injured' | 'Rested'> = ['Available', 'Injured', 'Rested'];
    setAvailabilityMap((prev) => {
      const curr = prev[id] || 'Available';
      const next = order[(order.indexOf(curr) + 1) % order.length];
      return { ...prev, [id]: next };
    });
  };

  const persistSquad = async (nextSquad: typeof squad) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`cricketmitra_captain_squad_${teamName.toLowerCase()}`, JSON.stringify(nextSquad));
      } catch {}
    }
    if (isSupabaseConfigured && supabase && liveRegistrations.length > 0) {
      const targetReg = liveRegistrations.find(
        (r) =>
          r.team_name.toLowerCase() === teamName.toLowerCase() ||
          (session?.phone && r.captain_phone === session.phone)
      );
      if (targetReg) {
        await supabase
          .from('tournament_registrations')
          .update({
            squad: nextSquad.map((p) => ({ name: p.name, role: p.role, jersey: p.jersey })),
          })
          .eq('id', targetReg.id);
      }
    }
  };

  const handleTogglePlayingXI = (id: string) => {
    if (playingXILocked) {
      setTeamNotice('Playing XI is locked for today’s match. Unlock first to edit.');
      setTimeout(() => setTeamNotice(null), 3000);
      return;
    }
    const status = availabilityMap[id] || 'Available';
    const currentXI = squad.filter((p) => p.inPlayingXI);
    const targetPlayer = squad.find((p) => p.id === id);

    if (targetPlayer && !targetPlayer.inPlayingXI && status === 'Injured') {
      setTeamNotice(`${targetPlayer.name} is marked Injured. Change status to Available before adding to Playing XI.`);
      setTimeout(() => setTeamNotice(null), 3500);
      return;
    }

    if (targetPlayer && !targetPlayer.inPlayingXI && currentXI.length >= 11) {
      setTeamNotice('Playing XI limit reached (11 players). Please uncheck a player first.');
      setTimeout(() => setTeamNotice(null), 3000);
      return;
    }

    const nextSquad = squad.map((p) => (p.id === id ? { ...p, inPlayingXI: !p.inPlayingXI } : p));
    setSquad(nextSquad);
    persistSquad(nextSquad);
  };

  const handleToggleLockPlayingXI = () => {
    const nextLocked = !playingXILocked;
    setPlayingXILocked(nextLocked);
    if (typeof window !== 'undefined') {
      if (nextLocked) {
        const lockedNames = squad.filter((p) => p.inPlayingXI).map((p) => p.name);
        const lockedPayload = {
          teamName,
          players: lockedNames,
          impactPlayer: impactPlayerName || 'None',
          tossPreference,
          lockedAt: new Date().toISOString(),
        };
        localStorage.setItem('cricketmitra_locked_xi', JSON.stringify(lockedPayload));
        if (isSupabaseConfigured && supabase) {
          supabase
            .from('platform_settings')
            .upsert({ key: 'latest_locked_xi', value: lockedPayload }, { onConflict: 'key' })
            .then(() => {});
        }
      } else {
        localStorage.removeItem('cricketmitra_locked_xi');
      }
    }
    setTeamNotice(
      nextLocked
        ? 'Playing XI locked & synced to Ground Scorer Console!'
        : 'Playing XI unlocked for edits.'
    );
    setTimeout(() => setTeamNotice(null), 3500);
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayer.name.trim()) return;
    const jerseyConflict = squad.find((p) => p.jersey === Number(newPlayer.jersey));
    if (jerseyConflict) {
      setTeamNotice(`Jersey #${newPlayer.jersey} is already assigned to ${jerseyConflict.name}. Please pick a unique jersey number.`);
      setTimeout(() => setTeamNotice(null), 3500);
      return;
    }

    const nextSquad = [
      ...squad,
      {
        id: `p-${Date.now()}`,
        name: newPlayer.name.trim(),
        role: newPlayer.role,
        batting: newPlayer.batting,
        bowling: newPlayer.bowling,
        runs: 0,
        wickets: 0,
        inPlayingXI: squad.filter((p) => p.inPlayingXI).length < 11,
        jersey: Number(newPlayer.jersey),
      },
    ];
    setSquad(nextSquad);
    persistSquad(nextSquad);
    setNewPlayer({ name: '', role: 'All-Rounder', batting: 'Right Hand', bowling: 'Right-arm Medium', jersey: 25 });
    setTeamNotice('New player successfully enrolled into squad.');
    setActiveMenu('squad');
    setTimeout(() => setTeamNotice(null), 3000);
  };

  const handleSelectPlayerFromCombobox = (player: any) => {
    const already = squad.some(
      (p) => p.name.toLowerCase().includes(player.full_name.toLowerCase())
    );
    if (already) {
      setTeamNotice(`⚠️ ${player.full_name} is already in your squad!`);
      setTimeout(() => setTeamNotice(null), 4000);
      return;
    }

    const eligibility = validatePlayerTournamentEligibility(
      player.id,
      'tr1',
      'tm-ssk',
      false
    );

    if (!eligibility.eligible) {
      setTeamNotice(`❌ ${eligibility.reason}`);
      setTimeout(() => setTeamNotice(null), 6000);
      return;
    }

    enrollPlayerInTournamentSquad(player.id, 'tr1', 'tm-ssk');

    const newEntry = {
      id: player.id || `p-${Date.now()}`,
      name: player.full_name,
      role: player.playing_role,
      batting: player.batting_style,
      bowling: player.bowling_style,
      runs: player.runs || 0,
      wickets: player.wickets || 0,
      inPlayingXI: false,
      jersey: squad.length + 1,
    };

    const nextSquad = [...squad, newEntry];
    setSquad(nextSquad);
    persistSquad(nextSquad);
    setTeamNotice(`✓ Added ${player.full_name} (${player.city}) to squad! Career stats preserved (${player.runs} runs, ${player.wickets} wkts).`);
    setTimeout(() => setTeamNotice(null), 4000);
  };

  const playingXICount = squad.filter((p) => p.inPlayingXI).length;

  const menuItems = [
    { id: 'overview', label: 'Team Overview', icon: LayoutDashboard },
    { id: 'squad', label: 'My Squad', icon: Users, count: squad.length },
    { id: 'playing_xi', label: 'Playing XI & Toss', icon: Shirt, count: `${playingXICount}/11`, badgeColor: playingXICount === 11 ? 'bg-emerald-400 text-black' : 'bg-amber-400 text-black' },
    { id: 'enroll', label: 'Enroll Player', icon: UserPlus },
    { id: 'tournaments', label: 'Joined Tournaments', icon: Trophy, count: tournaments.length },
    { id: 'matches', label: 'Team Matches', icon: Calendar },
    { id: 'settings', label: 'Team Profile', icon: Settings },
  ];

  if (authChecked && (!session || (session.role !== 'team_manager' && session.role !== 'organizer' && session.role !== 'admin'))) {
    return (
      <RoleRestrictedNotice
        requiredRole="team_manager"
        roleTitle="Team Captain & Squad Manager"
        currentSession={session}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col">
      {/* Top Bar */}
      <div className="bg-[#102D24] text-white px-4 py-3 flex items-center justify-between border-b border-[#16A36A]/30 sticky top-0 z-40 print:hidden">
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
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-black text-white truncate max-w-[130px] sm:max-w-none">{session?.teamName || 'Team Manager'}</span>
                <span className="text-[10px] bg-[#F4B942] text-[#102D24] font-black px-1.5 py-0.2 rounded uppercase shrink-0">
                  Team
                </span>
              </div>
              <p className="text-[11px] text-emerald-300 truncate max-w-[160px] sm:max-w-none">
                Captain: {session?.name || 'Team Captain'}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(session?.role === 'organizer' || session?.role === 'admin') && (
            <Link
              href="/dashboard"
              className="hidden sm:flex items-center gap-1.5 bg-emerald-950 hover:bg-emerald-900 border border-[#16A36A]/50 text-emerald-200 font-bold px-3 py-1.5 rounded-xl transition-colors"
            >
              <span>← Organizer View</span>
            </Link>
          )}
          <button
            onClick={() => setAuctionOpen(true)}
            className="hidden sm:flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl transition-all shadow active:scale-95"
          >
            <Gavel size={14} />
            <span>Join Auction</span>
          </button>
          <button
            onClick={() => setActiveMenu('enroll')}
            className="hidden md:flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-xl shadow transition-colors"
          >
            <UserPlus size={14} />
            <span>Enroll Player</span>
          </button>
          <button
            type="button"
            onClick={() => setEditProfileOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Edit Profile</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-red-600/80 hover:bg-red-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors whitespace-nowrap shrink-0"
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
                Team Menu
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
            <div className="text-[10px] font-bold text-slate-400 uppercase">Season Record</div>
            <div className="text-emerald-300 font-semibold text-[11px]">
              3 Matches • 3 Wins • 0 Losses<br />
              Net Run Rate: +1.450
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
          {teamNotice && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-emerald-900 animate-fadeIn">
              <CheckCircle size={18} className="text-[#16A36A]" />
              <span>{teamNotice}</span>
            </div>
          )}

          {/* 1. OVERVIEW */}
          {activeMenu === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">{session?.teamName || 'Team'} Dashboard</h2>
                <p className="text-xs text-slate-500 mt-1">Manage squad lineup, playing XI, and tournament fixtures.</p>
              </div>

              {/* Squad Ownership Guidance Card */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-3xl flex items-start gap-3">
                <ShieldCheck size={22} className="text-[#16A36A] shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-950 space-y-1">
                  <div className="font-black text-sm text-[#102D24]">
                    Centralized Squad Management (No Individual Player Logins Needed)
                  </div>
                  <p className="text-emerald-800 leading-relaxed">
                    All players in your squad are managed exclusively from this team account. Individual players do not need separate accounts or logins. As Team Captain / Manager, you have full authority to enroll players, generate digital ID cards, update player profiles, and choose your Playing XI lineup for upcoming matches.
                  </p>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">SPL Standings</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">Rank #1</div>
                  <div className="text-xs text-emerald-600 font-semibold mt-1">6 Pts • Undefeated</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Match Record</div>
                  <div className="text-3xl font-black text-[#16A36A] mt-1">3W - 0L</div>
                  <div className="text-xs text-slate-500 mt-1">100% Win Rate</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Playing XI Lineup</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">{playingXICount}/11</div>
                  <div className="text-xs text-emerald-600 font-bold mt-1">Ready for Toss</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Total Squad</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">{squad.length}</div>
                  <div className="text-xs text-slate-500 mt-1">11 XI + 2 Reserves</div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider">
                  Captain Actions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => setActiveMenu('playing_xi')}
                    className="p-4 bg-emerald-50 hover:bg-emerald-100 rounded-2xl border border-emerald-200 text-left transition-colors"
                  >
                    <Shirt size={20} className="text-[#16A36A] mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Set Starting XI Lineup</div>
                    <div className="text-[11px] text-slate-500">Pick starting 11 players for today</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveMenu('auction')}
                    className="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gavel size={14} />
                    <span>Live Player Auction</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pollText = encodeURIComponent(
                        `🏏 *${teamName} — Match-Day Availability Poll*\n\nPlayers, please reply with:\n✅ AVAILABLE\n❌ UNAVAILABLE\n\nSquad Count: ${squad.length} players • Powered by CricketMitra`
                      );
                      window.open(`https://wa.me/?text=${pollText}`, '_blank');
                    }}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>📲 Availability Poll</span>
                  </button>
                  <button
                    onClick={() => setActiveMenu('enroll')}
                    className="p-4 bg-blue-50 hover:bg-blue-100 rounded-2xl border border-blue-200 text-left transition-colors"
                  >
                    <UserPlus size={20} className="text-blue-600 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Enroll New Player</div>
                    <div className="text-[11px] text-slate-500">Add player with batting/bowling style</div>
                  </button>

                  <button
                    onClick={() => setActiveMenu('tournaments')}
                    className="p-4 bg-amber-50 hover:bg-amber-100 rounded-2xl border border-amber-200 text-left transition-colors"
                  >
                    <Trophy size={20} className="text-amber-600 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Browse Tournaments</div>
                    <div className="text-[11px] text-slate-500">Register SSK into upcoming cups</div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. FULL SQUAD */}
          {activeMenu === 'squad' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-4">
              <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-black text-[#102D24]">Registered Squad Members ({squad.length})</h2>
                  <p className="text-xs text-slate-500">
                    Managed directly under your team account ({session?.teamName || 'Sarotiya Super Kings'}). Players do not need separate logins.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer"
                  >
                    Print Squad Roster PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMenu('auction')}
                    className="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gavel size={14} />
                    <span>Live Player Auction</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pollText = encodeURIComponent(
                        `🏏 *${teamName} — Match-Day Availability Poll*\n\nPlayers, please reply with:\n✅ AVAILABLE\n❌ UNAVAILABLE\n\nSquad Count: ${squad.length} players • Powered by CricketMitra`
                      );
                      window.open(`https://wa.me/?text=${pollText}`, '_blank');
                    }}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>📲 Availability Poll</span>
                  </button>
                  <button
                    onClick={() => setActiveMenu('enroll')}
                    className="bg-[#102D24] hover:bg-[#16A36A] text-white font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5"
                  >
                    <UserPlus size={14} />
                    <span>Enroll Player</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkSquadOpen((v) => !v)}
                    className="bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer"
                  >
                    📋 Bulk CSV Import
                  </button>
                </div>
              </div>

              {bulkSquadOpen && (
                <div className="mx-5 p-4 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-2.5 text-xs">
                  <div className="font-black text-[#102D24]">
                    Bulk Paste Squad Players (One per line: Name, Role, Batting Style, Jersey)
                  </div>
                  <textarea
                    rows={4}
                    value={bulkSquadText}
                    onChange={(e) => setBulkSquadText(e.target.value)}
                    placeholder={'Player 1, Batsman, Right-Hand, 7\nPlayer 2, Bowler, Right-Hand, 18\nPlayer 3, All-Rounder, Left-Hand, 45'}
                    className="w-full p-3 rounded-xl border border-blue-200 bg-white font-mono text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const lines = bulkSquadText.split('\n').map((l) => l.trim()).filter(Boolean);
                        if (lines.length === 0) return;
                        const imported = lines.map((line, i) => {
                          const [nameRaw, roleRaw, batRaw, jerseyRaw] = line.split(',').map((s) => s.trim());
                          return {
                            id: `sq-bulk-${Date.now()}-${i}`,
                            name: nameRaw || `Player ${squad.length + i + 1}`,
                            role: roleRaw || 'Batsman',
                            batting: batRaw || 'Right-Hand',
                            bowling: 'Right-Arm Medium',
                            jersey: Number(jerseyRaw) || squad.length + i + 1,
                            runs: 0,
                            wickets: 0,
                            inPlayingXI: false,
                          };
                        });
                        const nextSquad = [...squad, ...imported];
                        setSquad(nextSquad);
                        persistSquad(nextSquad);
                        setBulkSquadText('');
                        setBulkSquadOpen(false);
                        setTeamNotice(`✅ Imported ${imported.length} players into squad!`);
                        setTimeout(() => setTeamNotice(null), 3500);
                      }}
                      className="bg-[#16A36A] hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
                    >
                      Import Players
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkSquadOpen(false)}
                      className="bg-white text-slate-700 border border-slate-200 font-bold px-4 py-2 rounded-xl"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Mobile Card View (Zero Horizontal Scroll) */}
              <div className="md:hidden p-4 space-y-3">
                {squad.map((p) => (
                  <div key={p.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-black text-[#102D24] text-sm truncate">#{p.jersey} {p.name}</div>
                        <div className="text-[11px] text-slate-500">{p.role} • {p.batting}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] whitespace-nowrap shrink-0">
                        {p.runs}R • {p.wickets}W
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70">
                      <button
                        onClick={() => handleOpenPlayerCard(p)}
                        className="py-2 px-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 text-center whitespace-nowrap active:scale-95 transition-all"
                      >
                        View QR
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const msg = encodeURIComponent(
                            `🏏 *CricketMitra Verified Player Card*\nPlayer: *${p.name}*\nTeam: ${teamName}\nRole: ${p.role}\nRuns: ${p.runs} | Wickets: ${p.wickets}`
                          );
                          window.open(`https://wa.me/?text=${msg}`, '_blank');
                        }}
                        className="py-2 px-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold border border-amber-200 text-center whitespace-nowrap active:scale-95 transition-all"
                      >
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Remove ${p.name} from squad?`)) return;
                          const nextSquad = squad.filter((sp) => sp.id !== p.id);
                          setSquad(nextSquad);
                          persistSquad(nextSquad);
                        }}
                        className="py-2 px-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 text-center whitespace-nowrap active:scale-95 transition-all"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5">#</th>
                      <th className="px-5 py-3.5">Player Name</th>
                      <th className="px-5 py-3.5">Playing Role</th>
                      <th className="px-5 py-3.5">Batting Hand</th>
                      <th className="px-5 py-3.5">Bowling Type</th>
                      <th className="px-5 py-3.5 text-right">Runs</th>
                      <th className="px-5 py-3.5 text-right">Wickets</th>
                      <th className="px-5 py-3.5 text-center">Status</th>
                      <th className="px-5 py-3.5 text-center">ID Pass</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {squad.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-bold text-slate-600">
                          <input
                            type="number"
                            min={0}
                            max={999}
                            value={p.jersey}
                            onChange={(e) => {
                              const nextJ = Number(e.target.value) || 0;
                              const nextSquad = squad.map((sp) =>
                                sp.id === p.id ? { ...sp, jersey: nextJ } : sp
                              );
                              setSquad(nextSquad);
                              persistSquad(nextSquad);
                            }}
                            className="w-12 px-1.5 py-0.5 rounded border border-slate-200 bg-white text-center font-mono font-bold text-slate-700"
                            title="Quick-edit Jersey Number"
                          />
                        </td>
                        <td className="px-5 py-3.5 font-bold text-[#102D24]">
                          {p.name}
                          {p.inPlayingXI && (
                            <span className="ml-2 text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-extrabold uppercase">
                              XI
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const tags = ['', ' (C)', ' (VC)', ' (WK)'];
                              const base = p.name.replace(/ \((C|VC|WK)\)$/, '');
                              const currMatch = p.name.match(/ \((C|VC|WK)\)$/);
                              const currTag = currMatch ? currMatch[0] : '';
                              const nextTag = tags[(tags.indexOf(currTag) + 1) % tags.length];
                              setSquad((prev) =>
                                prev.map((sp) => (sp.id === p.id ? { ...sp, name: `${base}${nextTag}` } : sp))
                              );
                            }}
                            title="Cycle (C) / (VC) / (WK) Tag"
                            className="ml-1.5 text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded font-black cursor-pointer"
                          >
                            Tag
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          <select
                            value={p.role}
                            onChange={(e) => {
                              const nextRole = e.target.value;
                              const nextSquad = squad.map((sp) =>
                                sp.id === p.id ? { ...sp, role: nextRole } : sp
                              );
                              setSquad(nextSquad);
                              persistSquad(nextSquad);
                            }}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700"
                            title="Quick-edit Playing Role"
                          >
                            <option value="Batsman">Batsman</option>
                            <option value="Bowler">Bowler</option>
                            <option value="All-Rounder">All-Rounder</option>
                            <option value="Wicketkeeper Batsman">Wicketkeeper Batsman</option>
                          </select>
                        </td>
                        <td className="px-5 py-3.5 text-slate-500">{p.batting}</td>
                        <td className="px-5 py-3.5 text-slate-500">{p.bowling}</td>
                        <td className="px-5 py-3.5 text-right font-black text-amber-700">{p.runs}</td>
                        <td className="px-5 py-3.5 text-right font-black text-purple-700">{p.wickets}</td>
                        <td className="px-5 py-3.5 text-center">
                          {(() => {
                            const st = availabilityMap[p.id] || 'Available';
                            const cls =
                              st === 'Injured'
                                ? 'bg-red-100 text-red-700 border-red-200'
                                : st === 'Rested'
                                ? 'bg-amber-100 text-amber-800 border-amber-200'
                                : 'bg-emerald-100 text-emerald-800 border-emerald-200';
                            return (
                              <button
                                type="button"
                                onClick={() => handleCycleAvailability(p.id)}
                                title="Click to toggle Available / Injured / Rested"
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer ${cls}`}
                              >
                                {st}
                              </button>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleOpenPlayerCard(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-300 transition-colors active:scale-95"
                            >
                              <ShieldCheck size={13} className="text-[#16A36A]" />
                              <span>View QR</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const msg = encodeURIComponent(
                                  `🏏 *CricketMitra Verified Player Card*\nPlayer: *${p.name}*\nTeam: ${teamName}\nRole: ${p.role}\nRuns: ${p.runs} | Wickets: ${p.wickets}\nPowered by CricketMitra`
                                );
                                window.open(`https://wa.me/?text=${msg}`, '_blank');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold border border-amber-200 transition-colors"
                              title="Share player stats card on WhatsApp"
                            >
                              <span>Share</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Remove ${p.name} from squad?`)) return;
                                const nextSquad = squad.filter((sp) => sp.id !== p.id);
                                setSquad(nextSquad);
                                persistSquad(nextSquad);
                                setTeamNotice(`Removed ${p.name} from squad.`);
                                setTimeout(() => setTeamNotice(null), 3000);
                              }}
                              title="Remove player from squad"
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. PLAYING XI SELECTION */}
          {activeMenu === 'playing_xi' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-4">
              <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-black text-[#102D24]">Starting Playing XI Selector</h2>
                  <p className="text-xs text-slate-500">Toggle checkboxes to designate the 11 starting players for today&apos;s match.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="bg-emerald-50 text-emerald-800 text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-200">
                    Selected: {playingXICount}/11 Players
                  </div>
                  <button
                    type="button"
                    disabled={playingXILocked}
                    onClick={() => {
                      const top11Ids = new Set(
                        [...squad]
                          .filter((p) => (availabilityMap[p.id] || 'Available') !== 'Injured')
                          .sort((a, b) => b.runs + b.wickets * 20 - (a.runs + a.wickets * 20))
                          .slice(0, 11)
                          .map((p) => p.id)
                      );
                      setSquad((prev) => prev.map((p) => ({ ...p, inPlayingXI: top11Ids.has(p.id) })));
                      setTeamNotice('Auto-picked Best Playing XI from available career stats!');
                      setTimeout(() => setTeamNotice(null), 3000);
                    }}
                    className="text-xs font-black px-3 py-1.5 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 cursor-pointer disabled:opacity-50"
                  >
                    Auto-Pick Best XI
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleLockPlayingXI}
                    className={`text-xs font-black px-3.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
                      playingXILocked
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-[#102D24] text-[#F4B942] hover:bg-emerald-950'
                    }`}
                  >
                    {playingXILocked ? '🔒 Locked for Scorer (Click to Unlock)' : '✅ Lock Playing XI for Scorer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const xiNames = squad.filter((p) => p.inPlayingXI).map((p, i) => `${i + 1}. ${p.name} (${p.role})`);
                      const text =
                        `🏏 *${teamName} — Playing XI*\n` +
                        xiNames.join('\n') +
                        `\n\nImpact Player: ${impactPlayerName || 'None'}\nToss Call: ${tossPreference}`;
                      navigator.clipboard?.writeText(text);
                      setTeamNotice('Playing XI & Impact Player copied for WhatsApp!');
                      setTimeout(() => setTeamNotice(null), 3000);
                    }}
                    className="text-xs font-black px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 cursor-pointer"
                  >
                    Copy XI for WhatsApp
                  </button>
                  <button
                    type="button"
                    disabled={playingXILocked}
                    onClick={async () => {
                      const activeXI = squad
                        .filter((p) => p.inPlayingXI)
                        .map((p) => ({ name: p.name, role: p.role, jersey: p.jersey }));
                      const syncNote = `Playing XI (${activeXI.length}) synced | Impact: ${impactPlayerName || 'None'} | Toss Call: ${tossPreference}`;
                      if (isSupabaseConfigured && supabase && liveRegistrations.length > 0) {
                        const targetReg =
                          liveRegistrations.find(
                            (r) => r.team_name.toLowerCase() === teamName.toLowerCase()
                          ) || liveRegistrations[0];
                        await supabase
                          .from('tournament_registrations')
                          .update({ squad: activeXI, notes: syncNote })
                          .eq('id', targetReg.id);
                      }
                      setTeamNotice(`✅ ${syncNote} — Live for Host & Scorer!`);
                      setTimeout(() => setTeamNotice(null), 4000);
                    }}
                    className="text-xs font-black px-3.5 py-1.5 rounded-xl bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-50 text-white cursor-pointer transition-colors"
                  >
                    Sync XI to Organizer &amp; Scorer
                  </button>
                </div>
              </div>

              <div className="px-5 flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-2 font-bold text-slate-600">
                  <span>Impact Player:</span>
                  <select
                    value={impactPlayerName}
                    disabled={playingXILocked}
                    onChange={(e) => setImpactPlayerName(e.target.value)}
                    className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-[#102D24] font-bold"
                  >
                    <option value="">None Selected</option>
                    {squad
                      .filter((p) => !p.inPlayingXI)
                      .map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 font-bold text-slate-600">
                  <span>Toss Call:</span>
                  <select
                    value={tossPreference}
                    disabled={playingXILocked}
                    onChange={(e) => setTossPreference(e.target.value as 'Bat First' | 'Bowl First')}
                    className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-[#102D24] font-bold"
                  >
                    <option value="Bat First">Bat First</option>
                    <option value="Bowl First">Bowl First</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 font-bold text-slate-600">
                  <span>Category:</span>
                  <select
                    value={ageCategory}
                    onChange={(e) => setAgeCategory(e.target.value as 'Open' | 'Under-19' | 'Senior')}
                    className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-[#102D24] font-bold"
                  >
                    <option value="Open">Open</option>
                    <option value="Under-19">Under-19</option>
                    <option value="Senior">Senior</option>
                  </select>
                </label>
              </div>

              {/* Mobile Card View for Playing XI (Zero Horizontal Scroll) */}
              <div className="md:hidden p-4 space-y-2.5">
                {squad.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => handleTogglePlayingXI(p.id)}
                    className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 text-xs cursor-pointer ${
                      p.inPlayingXI ? 'bg-emerald-50 border-[#16A36A]' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={p.inPlayingXI}
                        onChange={() => {}}
                        className="w-4 h-4 rounded text-[#16A36A] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-black text-[#102D24] truncate">#{p.jersey} {p.name}</div>
                        <div className="text-[11px] text-slate-500">{p.role} • {p.batting}</div>
                      </div>
                    </div>
                    {p.inPlayingXI && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-extrabold uppercase whitespace-nowrap shrink-0">
                        Playing XI
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-center">XI</th>
                      <th className="px-4 py-3">#</th>
                      <th className="px-5 py-3">Player Name</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3">Batting Style</th>
                      <th className="px-5 py-3">Bowling Style</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {squad.map((p) => (
                      <tr
                        key={p.id}
                        className={`transition-colors ${
                          p.inPlayingXI ? 'bg-emerald-50/50 hover:bg-emerald-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={p.inPlayingXI}
                            onChange={() => handleTogglePlayingXI(p.id)}
                            className="w-4 h-4 rounded text-[#16A36A] focus:ring-[#16A36A] cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-slate-400">{p.jersey}</td>
                        <td className="px-5 py-3.5 font-bold text-[#102D24]">
                          {p.name}
                          {p.inPlayingXI && (
                            <span className="ml-2 text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-extrabold uppercase whitespace-nowrap">
                              Playing XI
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          <select
                            value={p.role}
                            onChange={(e) => {
                              const nextRole = e.target.value;
                              const nextSquad = squad.map((sp) =>
                                sp.id === p.id ? { ...sp, role: nextRole } : sp
                              );
                              setSquad(nextSquad);
                              persistSquad(nextSquad);
                            }}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700"
                            title="Quick-edit Playing Role"
                          >
                            <option value="Batsman">Batsman</option>
                            <option value="Bowler">Bowler</option>
                            <option value="All-Rounder">All-Rounder</option>
                            <option value="Wicketkeeper Batsman">Wicketkeeper Batsman</option>
                          </select>
                        </td>
                        <td className="px-5 py-3.5 text-slate-500">{p.batting}</td>
                        <td className="px-5 py-3.5 text-slate-500">{p.bowling}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. ENROLL PLAYER WITH DEDUPLICATION & DROPDOWN SEARCH */}
          {activeMenu === 'enroll' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Enroll Player to Squad</h2>
                <p className="text-xs text-slate-500">
                  Search the verified database or register a new player. Existing players will retain their career runs and wickets automatically.
                </p>
              </div>

              {/* 1. Search & Pick Existing Player Dropdown */}
              <div className="bg-[#F4F7F5] p-5 rounded-2xl border border-slate-200 space-y-3">
                <div>
                  <h3 className="text-xs font-black text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                    <Search size={14} className="text-[#16A36A]" />
                    <span>Search Player Database (Dropdown Search & Pick)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Type a player name or mobile number. If the player already exists, their profile is picked without duplicate creation.
                  </p>
                </div>

                <PlayerCombobox
                  onSelectPlayer={handleSelectPlayerFromCombobox}
                  teamName={teamName}
                />
              </div>

              {/* 2. Divider */}
              <div className="relative flex items-center justify-center my-4">
                <div className="border-t border-slate-200 w-full"></div>
                <span className="bg-white px-3 text-[11px] font-bold text-slate-400 uppercase">Or Manual Entry</span>
              </div>

              <form onSubmit={handleAddPlayer} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={newPlayer.name}
                      onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                      placeholder="e.g. Mukesh Kumar"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Primary Playing Role</label>
                    <select
                      value={newPlayer.role}
                      onChange={(e) => setNewPlayer({ ...newPlayer, role: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                    >
                      <option value="Batsman">Batsman</option>
                      <option value="Bowler">Bowler</option>
                      <option value="All-Rounder">All-Rounder</option>
                      <option value="Wicketkeeper Batsman">Wicketkeeper Batsman</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Batting Style</label>
                    <select
                      value={newPlayer.batting}
                      onChange={(e) => setNewPlayer({ ...newPlayer, batting: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                    >
                      <option value="Right Hand">Right Hand</option>
                      <option value="Left Hand">Left Hand</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Bowling Style</label>
                    <select
                      value={newPlayer.bowling}
                      onChange={(e) => setNewPlayer({ ...newPlayer, bowling: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                    >
                      <option value="Right-arm Medium">Right-arm Medium</option>
                      <option value="Right-arm Fast">Right-arm Fast</option>
                      <option value="Left-arm Fast Medium">Left-arm Fast Medium</option>
                      <option value="Right-arm Offbreak">Right-arm Offbreak</option>
                      <option value="Right-arm Legbreak">Right-arm Legbreak</option>
                      <option value="None">None</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jersey Number</label>
                    <input
                      type="number"
                      value={newPlayer.jersey}
                      onChange={(e) => setNewPlayer({ ...newPlayer, jersey: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                </div>

                <ImageUpload
                  label="Player Aadhaar / Verification Proof (Optional — Private Drive)"
                  value={playerIdProofUrl}
                  onChange={setPlayerIdProofUrl}
                  folder="verifications"
                  placeholderText="Upload ID Proof Photo"
                  helperText="Stored securely in CricketMitra_Uploads/verifications for Organizer review"
                />

                <div className="pt-2">
                  <button
                    type="submit"
                    className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold py-3 px-6 rounded-xl text-xs sm:text-sm shadow"
                  >
                    Confirm Enrollment
                  </button>
                </div>
              </form>

              {/* Account Security: Change Password */}
              <div className="pt-6 border-t border-slate-200 space-y-4">
                <div>
                  <h3 className="text-base font-black text-[#102D24]">Account Security: Change Password</h3>
                  <p className="text-xs text-slate-500">
                    Update your login password for <span className="font-mono font-bold text-[#102D24]">{session?.email || session?.loginId}</span> without logging out.
                  </p>
                </div>
                {passChangeMsg && (
                  <div className={`p-3 rounded-xl text-xs font-bold ${passChangeMsg.startsWith('✅') ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
                    {passChangeMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="password"
                    value={newAccountPass}
                    onChange={(e) => setNewAccountPass(e.target.value)}
                    placeholder="New Password (min 6 chars)"
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                  />
                  <input
                    type="password"
                    value={confirmAccountPass}
                    onChange={(e) => setConfirmAccountPass(e.target.value)}
                    placeholder="Confirm New Password"
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                  />
                </div>
                <button
                  type="button"
                  disabled={passChanging}
                  onClick={async () => {
                    setPassChangeMsg(null);
                    if (newAccountPass.trim().length < 6) {
                      setPassChangeMsg('⚠️ Password must be at least 6 characters.');
                      return;
                    }
                    if (newAccountPass !== confirmAccountPass) {
                      setPassChangeMsg('⚠️ Passwords do not match.');
                      return;
                    }
                    setPassChanging(true);
                    const res = await resetPasswordAsync(session?.loginId || session?.email || '', newAccountPass.trim());
                    setPassChanging(false);
                    if (res.success) {
                      setNewAccountPass('');
                      setConfirmAccountPass('');
                      setPassChangeMsg('✅ Password updated successfully!');
                    } else {
                      setPassChangeMsg(`⚠️ ${res.message || 'Could not update password.'}`);
                    }
                  }}
                  className="bg-[#16A36A] hover:bg-emerald-700 disabled:opacity-50 text-white font-black px-5 py-2.5 rounded-xl text-xs shadow transition-all cursor-pointer"
                >
                  {passChanging ? 'Updating Password...' : 'Update Password'}
                </button>
              </div>
            </div>
          )}

          {/* 5. TOURNAMENTS */}
          {activeMenu === 'tournaments' && (() => {
            const scopedRegistrations = liveRegistrations.filter(
              (r) =>
                session?.role === 'admin' ||
                (teamName && r.team_name.toLowerCase() === teamName.toLowerCase()) ||
                (session?.phone && r.captain_phone === session.phone)
            );
            return (
            <div className="space-y-6">
              {/* Live Registration & Receipt Status Tracker */}
              {scopedRegistrations.length > 0 && (
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-black text-[#102D24]">
                        Live Tournament Registration &amp; Receipt Tracker
                      </h3>
                      <p className="text-xs text-slate-500">
                        Track Host approval status, rejection reasons, UTR verification, and download entry receipts.
                      </p>
                    </div>
                    <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full">
                      {scopedRegistrations.length} Live Records
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {scopedRegistrations.slice(0, 6).map((reg) => (
                      <div
                        key={reg.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase ${
                              reg.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : reg.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {reg.status === 'approved'
                              ? '✓ Approved'
                              : reg.status === 'rejected'
                              ? '✕ Rejected'
                              : '⏳ Pending Approval'}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-slate-600">
                            UTR: {reg.utr_number || 'CASH'}
                          </span>
                        </div>

                        <div>
                          <div className="text-sm font-black text-[#102D24]">
                            {reg.tournament_name || 'Tournament Entry'}
                          </div>
                          <div className="text-xs text-slate-600">
                            Team: <strong>{reg.team_name}</strong> • Captain: {reg.captain_name}
                          </div>
                        </div>

                        {reg.status === 'rejected' && reg.notes && (
                          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                            <strong>Host Rejection Reason:</strong> {reg.notes}
                          </div>
                        )}

                        {reg.status !== 'rejected' && reg.notes && (
                          <div className="text-[11px] text-slate-500">Note: {reg.notes}</div>
                        )}

                        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-700">
                            Paid: ₹{reg.amount_paid || 0} ({reg.payment_status})
                          </span>
                          <div className="flex items-center gap-1.5">
                            {reg.status === 'pending_approval' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm(`Withdraw pending application for ${reg.tournament_name || 'this tournament'}?`)) return;
                                  if (isSupabaseConfigured && supabase && !reg.id.startsWith('reg-seeded')) {
                                    await supabase.from('tournament_registrations').delete().eq('id', reg.id);
                                  }
                                  setLiveRegistrations((prev) => prev.filter((item) => item.id !== reg.id));
                                  setTeamNotice(`Withdrawn pending application for ${reg.tournament_name || reg.team_name}.`);
                                  setTimeout(() => setTeamNotice(null), 3500);
                                }}
                                className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold px-2.5 py-1.5 rounded-xl text-[11px] transition-colors"
                              >
                                Withdraw
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadReceipt({
                                  tournamentName: reg.tournament_name || 'Tournament Entry',
                                  teamName: reg.team_name,
                                  captainName: reg.captain_name,
                                  utrNumber: reg.utr_number || 'CASH_ON_GROUND',
                                  amountPaid: reg.amount_paid || 0,
                                  status: reg.status,
                                  notes: reg.notes,
                                })
                              }
                              className="bg-[#102D24] hover:bg-[#16A36A] text-white font-bold px-3 py-1.5 rounded-xl text-[11px] transition-colors"
                            >
                              Download Receipt
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tournaments.map((t) => (
                <div key={t.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                      t.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {t.status === 'approved' ? '✓ Registration Approved' : '⏳ Application Submitted'}
                    </span>
                    <div className="flex items-center gap-2">
                      {t.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => {
                            const receipt = `CRICKETMITRA APPROVED ENTRY RECEIPT\nTournament: ${t.name}\nTeam: ${teamName}\nFormat: ${t.format}\nFee Paid: Rs.${t.entryFee}\nStatus: VERIFIED & APPROVED`;
                            navigator.clipboard?.writeText(receipt);
                            setTeamNotice(`Entry Receipt copied for ${t.name}!`);
                            setTimeout(() => setTeamNotice(null), 3000);
                          }}
                          className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer"
                        >
                          Entry Receipt
                        </button>
                      )}
                      <span className="text-xs text-slate-400 font-semibold">{t.format}</span>
                    </div>
                  </div>
                  <h4 className="text-base font-black text-[#102D24]">{t.name}</h4>
                  <p className="text-xs text-slate-500">{t.organizer} • {t.dates}</p>

                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-700">Entry Fee: ₹{t.entryFee}</span>
                    {t.status === 'approved' ? (
                      <span className="font-black text-[#16A36A]">Points: {t.points} (Rank #1)</span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEntryModalOpen(true)}
                          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 shadow active:scale-95 transition-all"
                        >
                          <CreditCard size={12} />
                          <span>Pay Advance & Submit UTR</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Live Open Tournaments to Join */}
              {openTournaments.slice(0, 2).map((tr) => (
                <div
                  key={tr.id}
                  className="bg-gradient-to-br from-emerald-50 to-teal-50 p-6 rounded-3xl border-2 border-dashed border-emerald-300 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#16A36A]">
                      {tr.status.replace('_', ' ')} • {tr.overs} Overs ({tr.ball_type})
                    </span>
                    <h4 className="text-base font-black text-[#102D24] mt-0.5">{tr.name}</h4>
                    <p className="text-xs text-slate-500">
                      📍 {tr.venue_name} • {tr.start_date} – {tr.end_date}
                    </p>
                    <div className="text-xs font-bold text-slate-700 mt-2 space-y-0.5">
                      <div>
                        Entry Fee: ₹{(tr.entry_fee || 0).toLocaleString('en-IN')} • 1st Prize: ₹{(tr.prize_first || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-emerald-800 text-[11px]">
                        Slots: {tr.registered_teams_count || 0}/{tr.team_limit || 16} Joined
                      </div>
                    </div>
                  </div>
                  <Link
                    href={`/tournament/${tr.slug}/register`}
                    className="w-full bg-[#16A36A] hover:bg-emerald-600 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow"
                  >
                    <CreditCard size={14} />
                    <span>Join This Tournament →</span>
                  </Link>
                </div>
              ))}
            </div>
            </div>
          );
          })()}

          {/* 6. MATCHES */}
          {activeMenu === 'matches' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-2xl font-black text-[#102D24]">Team Match Center</h2>
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[11px] bg-red-600 text-white font-black px-2 py-0.5 rounded">LIVE INNINGS 2</span>
                  <h4 className="font-bold text-sm text-[#102D24] mt-1">Sarotiya Super Kings vs Mahagama Royals</h4>
                  <p className="text-slate-600">Gandhi Maidan, Sarotiya • Chasing 165 runs (118/3 in 12.2 overs)</p>
                </div>
                <Link
                  href="/live"
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl text-xs text-center"
                >
                  Watch Live Scorecard
                </Link>
              </div>
            </div>
          )}

          {/* 7. COMPREHENSIVE TEAM SETTINGS */}
          {activeMenu === 'settings' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Team & Captain Settings</h2>
                  <p className="text-xs text-slate-500">
                    Manage club branding, captain contact, WhatsApp alert preferences, and squad recruitment.
                  </p>
                </div>
                {settingsSuccess && (
                  <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-emerald-700" />
                    <span>Settings Saved Successfully!</span>
                  </span>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (typeof window !== 'undefined') {
                    try {
                      localStorage.setItem(
                        `cricketmitra_team_settings_${(session?.loginId || 'default').toLowerCase()}`,
                        JSON.stringify({
                          teamName,
                          shortCode,
                          homeGround,
                          captainPhone,
                          primaryColor,
                          secondaryColor,
                          teamLogoUrl,
                        })
                      );
                    } catch {}
                  }
                  if (isSupabaseConfigured && supabase && liveRegistrations.length > 0) {
                    const targetReg = liveRegistrations.find(
                      (r) =>
                        r.team_name.toLowerCase() === teamName.toLowerCase() ||
                        (session?.phone && r.captain_phone === session.phone)
                    );
                    if (targetReg) {
                      await supabase
                        .from('tournament_registrations')
                        .update({
                          team_name: teamName.trim(),
                          captain_phone: captainPhone.trim(),
                          city_village: homeGround.trim(),
                          logo_url: teamLogoUrl,
                        })
                        .eq('id', targetReg.id);
                    }
                  }
                  setSettingsSuccess(true);
                  setTimeout(() => setSettingsSuccess(false), 3000);
                }}
                className="space-y-6 text-xs"
              >
                {/* 1. Identity */}
                <div className="space-y-3">
                  <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                    <Shield size={16} className="text-[#16A36A]" />
                    <span>Club Identity & Home Ground</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Club / Team Name</label>
                      <input
                        type="text"
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Short Code (3-4 Letters)</label>
                      <input
                        type="text"
                        value={shortCode}
                        onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                        maxLength={5}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Home Ground / City</label>
                      <input
                        type="text"
                        value={homeGround}
                        onChange={(e) => setHomeGround(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Captain Contact & Jersey Colors */}
                <div className="space-y-3">
                  <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                    <Shirt size={16} className="text-amber-600" />
                    <span>Captain Contact & Team Jersey Colors</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Captain WhatsApp Mobile</label>
                      <input
                        type="tel"
                        value={captainPhone}
                        onChange={(e) => setCaptainPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                      <p className="text-[10px] text-slate-400 mt-0.5">Used for match timings & toss alerts.</p>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Primary Jersey Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="w-9 h-9 rounded-xl border border-slate-300 p-0.5 cursor-pointer"
                        />
                        <span className="font-mono text-slate-600">{primaryColor}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Secondary Accent Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={secondaryColor}
                          onChange={(e) => setSecondaryColor(e.target.value)}
                          className="w-9 h-9 rounded-xl border border-slate-300 p-0.5 cursor-pointer"
                        />
                        <span className="font-mono text-slate-600">{secondaryColor}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Alerts & Squad Recruitment */}
                <div className="space-y-3">
                  <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                    <Clock size={16} className="text-purple-600" />
                    <span>Match Alerts & Recruitment Rules</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-[#F4F7F5] p-3.5 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">WhatsApp Match Reminders</div>
                        <div className="text-[10px] text-slate-400">Receive fixture alerts 2h prior</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={whatsappMatchAlerts}
                        onChange={(e) => setWhatsappMatchAlerts(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>

                    <div className="bg-[#F4F7F5] p-3.5 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">WhatsApp Toss Results</div>
                        <div className="text-[10px] text-slate-400">Instant toss outcome on phone</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={whatsappTossAlerts}
                        onChange={(e) => setWhatsappTossAlerts(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>

                    <div className="bg-[#F4F7F5] p-3.5 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">Open for Player Trials</div>
                        <div className="text-[10px] text-slate-400">Accept local player requests</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={openTrials}
                        onChange={(e) => setOpenTrials(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Crest Upload */}
                <div className="pt-2">
                  <ImageUpload
                    label="Official Team Crest / Logo"
                    value={teamLogoUrl}
                    onChange={(url) => {
                      setTeamLogoUrl(url);
                      const key = session?.id || session?.teamName || teamName;
                      if (key && url) void saveWebUserAvatar(key, url);
                    }}
                    aspectRatio="square"
                    placeholderText="Upload Club Logo"
                    helperText="Official emblem shown on points table and match scorecards"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    className="bg-[#102D24] hover:bg-emerald-900 text-white font-black px-6 py-2.5 rounded-xl text-xs shadow active:scale-95 transition-all cursor-pointer"
                  >
                    Save Team Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(squad, null, 2));
                      const downloadAnchor = document.createElement('a');
                      downloadAnchor.setAttribute('href', dataStr);
                      downloadAnchor.setAttribute('download', `${shortCode}_squad_roster.json`);
                      document.body.appendChild(downloadAnchor);
                      downloadAnchor.click();
                      downloadAnchor.remove();
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Download Squad Roster (JSON)
                  </button>
                </div>
              </form>

              {/* Account Security: Change Password */}
              <div className="pt-6 border-t border-slate-200 space-y-4">
                <div>
                  <h3 className="text-base font-black text-[#102D24]">Account Security: Change Password</h3>
                  <p className="text-xs text-slate-500">
                    Update your login password for <span className="font-mono font-bold text-[#102D24]">{session?.email || session?.loginId}</span> without logging out.
                  </p>
                </div>
                {passChangeMsg && (
                  <div className={`p-3 rounded-xl text-xs font-bold ${passChangeMsg.startsWith('✅') ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
                    {passChangeMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="password"
                    value={newAccountPass}
                    onChange={(e) => setNewAccountPass(e.target.value)}
                    placeholder="New Password (min 6 chars)"
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                  />
                  <input
                    type="password"
                    value={confirmAccountPass}
                    onChange={(e) => setConfirmAccountPass(e.target.value)}
                    placeholder="Confirm New Password"
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                  />
                </div>
                <button
                  type="button"
                  disabled={passChanging}
                  onClick={async () => {
                    setPassChangeMsg(null);
                    if (newAccountPass.trim().length < 6) {
                      setPassChangeMsg('⚠️ Password must be at least 6 characters.');
                      return;
                    }
                    if (newAccountPass !== confirmAccountPass) {
                      setPassChangeMsg('⚠️ Passwords do not match.');
                      return;
                    }
                    setPassChanging(true);
                    const res = await resetPasswordAsync(session?.loginId || session?.email || '', newAccountPass.trim());
                    setPassChanging(false);
                    if (res.success) {
                      setNewAccountPass('');
                      setConfirmAccountPass('');
                      setPassChangeMsg('✅ Password updated successfully!');
                    } else {
                      setPassChangeMsg(`⚠️ ${res.message || 'Could not update password.'}`);
                    }
                  }}
                  className="bg-[#16A36A] hover:bg-emerald-700 disabled:opacity-50 text-white font-black px-5 py-2.5 rounded-xl text-xs shadow transition-all cursor-pointer"
                >
                  {passChanging ? 'Updating Password...' : 'Update Password'}
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Official Digital Player ID Pass Modal */}
      {selectedPlayer && (
        <PlayerIdCardModal
          isOpen={cardModalOpen}
          onClose={() => setCardModalOpen(false)}
          player={selectedPlayer}
        />
      )}

      {/* Live Player Auction Stage Modal */}
      <AuctionRoomModal
        isOpen={auctionOpen}
        onClose={() => setAuctionOpen(false)}
        tournamentName="Sarotiya Premier League 2026"
      />

      {/* Tournament Entry & UPI Advance Fee Modal */}
      {selectedTournamentForEntry && (
        <TeamTournamentEntryModal
          isOpen={entryModalOpen}
          onClose={() => setEntryModalOpen(false)}
          tournament={selectedTournamentForEntry}
          teamName="Sarotiya Super Kings"
          captainName={session?.name || 'Aman Verma'}
          captainPhone="+91 98765 43213"
          onApplicationSubmitted={({ tournamentId, utrNumber, amountPaid }) => {
            setTournaments((prev) =>
              prev.map((t) => (t.id === tournamentId ? { ...t, status: 'pending' } : t))
            );
            setTeamNotice(`Application submitted with UTR #${utrNumber}! Advance fee: ₹${amountPaid}`);
            setTimeout(() => setTeamNotice(null), 4000);
          }}
        />
      )}

      {/* Mobile-First Sticky Bottom Action Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#102D24] border-t border-emerald-800 px-2 py-1.5 flex items-center justify-around text-[10px] font-bold text-emerald-200 shadow-2xl">
        {[
          { id: 'overview', label: 'Overview', icon: LayoutDashboard },
          { id: 'squad', label: 'Squad', icon: Users },
          { id: 'playing_xi', label: 'XI & Toss', icon: Shirt },
          { id: 'tournaments', label: 'Tourneys', icon: Trophy },
          { id: 'settings', label: 'Profile', icon: Settings },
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
