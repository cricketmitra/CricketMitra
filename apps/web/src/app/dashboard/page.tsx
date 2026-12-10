'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import HostExpenseLedger from '../../components/HostExpenseLedger';
import BulkFixtureImporter from '../../components/BulkFixtureImporter';
import AccountSettingsModal from '../../components/AccountSettingsModal';
import {
  Trophy,
  LayoutDashboard,
  PlusCircle,
  Users,
  Calendar,
  MessageSquare,
  Mail,
  Shield,
  ArrowRight,
  AlertCircle,
  Smartphone,
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  Activity,
  Edit,
  UserCheck,
  Menu,
  X,
  LogOut,
  Settings,
  ChevronRight,
  Bell,
  SlidersHorizontal,
  Wallet,
  Share2,
  ShieldCheck,
  DollarSign,
  Plus,
  Sparkles,
  BookOpen,
  Gavel,
  CloudRain,
  Award,
  Coins,
  Play,
  UserPlus,
  Key,
  Eye,
  EyeOff,
  Copy,
  Check,
  MessageCircle,
  RefreshCw,
  Trash2,
  Building2,
  CreditCard,
} from 'lucide-react';
import {
  getCurrentSession,
  syncSessionFromDb,
  clearSession,
  UserSession,
  ManagedAccount,
  getManagedAccounts,
  fetchRemoteManagedAccounts,
  saveManagedAccount,
  deleteManagedAccount,
  resetPasswordAsync,
} from '../../lib/authService';
import { MatchPosterModal } from '../../components/MatchPosterModal';
import { PlayerIdCardModal } from '../../components/PlayerIdCardModal';
import { AiMatchReportModal } from '../../components/AiMatchReportModal';
import { AiUmpireBotModal } from '../../components/AiUmpireBotModal';
import { AuctionRoomModal } from '../../components/AuctionRoomModal';
import { SponsorPitchModal } from '../../components/SponsorPitchModal';
import { RainDlsModal } from '../../components/RainDlsModal';
import { TournamentScheduleManager } from '../../components/TournamentScheduleManager';
import { DigitalTossModal } from '../../components/DigitalTossModal';
import { DreamTeamAndPrizeChequeModal } from '../../components/DreamTeamAndPrizeChequeModal';
import { StartMatchModal, MatchFixtureData } from '../../components/StartMatchModal';
import { TournamentShareModal, TournamentShareData } from '../../components/TournamentShareModal';
import { HostWhatsAppManager } from '../../components/HostWhatsAppManager';
import { supabase, isSupabaseConfigured, getTournaments, getAllMatches, getStandings, updateTournamentStatusInDb, deleteTournamentInDb, createFixturesInDb } from '../../lib/supabaseClient';
import TournamentEditModal from '../../components/TournamentEditModal';
import { generateKnockoutFixtures } from '@cricketmitra/shared';
import { sendTeamStatusUpdateToCaptain } from '../../lib/emailAlerts';
import { useSiteBranding } from '../../lib/brandingContext';
import RoleRestrictedNotice from '../../components/RoleRestrictedNotice';

export default function OrganizerDashboardPage() {
  const { branding } = useSiteBranding();
  const [session, setSession] = useState<UserSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [selectedTournamentToShare, setSelectedTournamentToShare] = useState<TournamentShareData | null>(null);
  const [rulesLang, setRulesLang] = useState<'en' | 'hi'>('en');
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [playerIdModalOpen, setPlayerIdModalOpen] = useState(false);
  const [aiReportModalOpen, setAiReportModalOpen] = useState(false);
  const [aiUmpireModalOpen, setAiUmpireModalOpen] = useState(false);
  const [auctionModalOpen, setAuctionModalOpen] = useState(false);
  const [sponsorModalOpen, setSponsorModalOpen] = useState(false);
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [disputeMatchName, setDisputeMatchName] = useState('');
  const [disputeTeamName, setDisputeTeamName] = useState('');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [disputeSaving, setDisputeSaving] = useState(false);
  const [qrPosterFixture, setQrPosterFixture] = useState<{ id: string; title: string; venue: string; date: string } | null>(null);
  const [rainDlsModalOpen, setRainDlsModalOpen] = useState(false);
  const [prizeKitModalOpen, setPrizeKitModalOpen] = useState(false);
  const [tossModalOpen, setTossModalOpen] = useState(false);
  const [startMatchModalOpen, setStartMatchModalOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editingTournament, setEditingTournament] = useState<any | null>(null);
  const [editingTeamApp, setEditingTeamApp] = useState<any | null>(null);
  const [tourneyScope, setTourneyScope] = useState<'my' | 'all'>('my');
  const [allPlatformTournaments, setAllPlatformTournaments] = useState<any[]>([]);
  const [hostTeamModalOpen, setHostTeamModalOpen] = useState(false);
  const [hostTeamForm, setHostTeamForm] = useState({
    teamName: '',
    shortName: '',
    captainName: '',
    captainPhone: '',
    locality: '',
  });
  const [selectedFixtureToStart, setSelectedFixtureToStart] = useState<MatchFixtureData | null>(null);
  const [teamSearchQuery, setTeamSearchQuery] = useState('');
  const [teamStatusFilter, setTeamStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [whatsappAlertUrl, setWhatsappAlertUrl] = useState<string | null>(null);
  const [fixtureGenFormat, setFixtureGenFormat] = useState<'knockout' | 'league'>('knockout');
  const [fixtureGenVenue, setFixtureGenVenue] = useState('Gandhi Maidan, Sarotiya');
  const [activeMenu, setActiveMenu] = useState<
    'overview' | 'tournaments' | 'teams' | 'fixtures' | 'scorers' | 'rules' | 'budget' | 'auction' | 'sponsors' | 'dls' | 'ai_tools' | 'whatsapp' | 'settings' | 'prize_kit' | 'toss_room'
  >('overview');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromHash = () => {
      const hash = window.location.hash.replace('#tab=', '');
      const saved = sessionStorage.getItem('cm_organizer_tab');
      const candidate = (hash || saved || '') as any;
      if (candidate && ['overview', 'tournaments', 'teams', 'fixtures', 'scorers', 'rules', 'budget', 'auction', 'sponsors', 'dls', 'ai_tools', 'whatsapp', 'settings', 'prize_kit', 'toss_room'].includes(candidate)) {
        setActiveMenu(candidate);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem('cm_organizer_tab', activeMenu);
    if (window.location.hash !== `#tab=${activeMenu}`) {
      window.history.replaceState(null, '', `#tab=${activeMenu}`);
    }
  }, [activeMenu]);

  // Budget & Ledger State
  const [entryFeeList, setEntryFeeList] = useState<Array<{ id: string; team: string; fee: number; status: string; date: string }>>([]);

  const [expensesList, setExpensesList] = useState<Array<{ id: string; title: string; amount: number; category: string }>>([]);

  const [sponsorList, setSponsorList] = useState<Array<{ id: string; sponsor: string; amount: number; tier: string }>>([]);

  // Tournament Rules Preset State
  const [rulesPreset, setRulesPreset] = useState({
    ballType: 'green_tennis',
    oversPerInnings: 10,
    maxOversPerBowler: 2,
    powerplayOvers: 3,
    freeHitOnNoBall: true,
    boxBoundaryRule: false,
    lastManBatting: false,
    widePenalty: 1,
    noBallPenalty: 1,
    superOver: true,
  });

  const DASHBOARD_RULES_CATALOG = [
    { id: 'no_lbw', en: 'No LBW rule applicable for tennis/tape-ball matches.', hi: 'टेनिस व टेप-बॉल मैचों में LBW आउट मान्य नहीं होगा।', defaultOn: true },
    { id: 'free_hit', en: 'Free hit applies on all front-foot and height no-balls.', hi: 'सभी फ्रंट-फुट व हाइट नो-बॉल पर अगली गेंद फ्री हिट रहेगी।', defaultOn: true },
    { id: 'max_bowler_ov', en: 'Maximum overs per bowler applies according to match length.', hi: 'प्रति गेंदबाज अधिकतम ओवर सीमा मैच के अनुसार लागू होगी।', defaultOn: true },
    { id: 'umpire_final', en: 'Field umpire decision is final and binding on all participating squads.', hi: 'मैदान पर अंपायरों का निर्णय अंतिम एवं सर्वमान्य होगा।', defaultOn: true },
    { id: 'report_30m', en: 'Both teams must report 30 minutes before official match time.', hi: 'दोनों टीमों को निर्धारित समय से 30 मिनट पूर्व मैदान पर उपस्थित होना अनिवार्य है।', defaultOn: true },
    { id: 'super_over', en: 'Tied matches will be decided via a 1-over Super Over.', hi: 'मैच टाई होने पर 1 ओवर का सुपर ओवर खेला जाएगा।', defaultOn: true },
    { id: 'walkover_forfeit', en: 'Any team abandoning a match midway or disputing official decisions forfeits the match (Walkover) and entry fee.', hi: 'मैच बीच में छोड़ने या विवाद करने वाली टीम को वॉकओवर (हार) माना जाएगा और एंट्री फीस जब्त होगी।', defaultOn: true },
    { id: 'single_team_player', en: 'A player cannot represent more than one team in this tournament.', hi: 'एक खिलाड़ी इस टूर्नामेंट में एक से अधिक टीमों से नहीं खेल सकता।', defaultOn: true },
    { id: 'id_proof', en: 'Players must carry valid photo ID proof for ground verification if requested.', hi: 'आवश्यकता पड़ने पर खिलाड़ियों को ग्राउंड पर वैध फोटो पहचान पत्र दिखाना होगा।', defaultOn: true },
    { id: 'toss_15m', en: 'Coin toss will be conducted 15 minutes prior to start; late teams may face overs deduction.', hi: 'मैच शुरू होने से 15 मिनट पहले टॉस होगा; देरी करने वाली टीम के ओवर काटे जा सकते हैं।', defaultOn: true },
    { id: 'last_man', en: 'Last-man batting is allowed if only one batter remains.', hi: 'अंतिम एक बल्लेबाज शेष रहने पर भी बल्लेबाजी जारी रखने की अनुमति होगी।', defaultOn: false },
    { id: 'night_dew', en: 'Wet ball towel wiping or replacement is permitted after 5 overs in night/dew matches.', hi: 'रात्रि/ओस वाले मैचों में 5 ओवर के बाद गीली गेंद पोंछने या बदलने की अनुमति होगी।', defaultOn: false },
    { id: 'box_boundary', en: 'Local ground wall/tree boundary rules apply as briefed before toss.', hi: 'टॉस से पहले बताए गए स्थानीय ग्राउंड/दीवार बाउंड्री नियम लागू होंगे।', defaultOn: false },
    { id: 'mankad', en: 'Non-striker run-out (backing up too far) is legal as per ICC laws.', hi: 'गेंद फेंकने से पहले क्रीज से बाहर निकलने पर नॉन-स्ट्राइकर रन-आउट मान्य होगा।', defaultOn: false },
  ];
  const [selectedDashboardRuleIds, setSelectedDashboardRuleIds] = useState<string[]>(
    DASHBOARD_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id)
  );

  // Organizer Settings State
  const [organizerClubName, setOrganizerClubName] = useState('');
  const [organizerGroundName, setOrganizerGroundName] = useState('');
  const [organizerContactPhone, setOrganizerContactPhone] = useState('');
  const [organizerContactEmail, setOrganizerContactEmail] = useState('');
  const [organizerUpiId, setOrganizerUpiId] = useState('');
  const [organizerUpiName, setOrganizerUpiName] = useState('');
  const [autoApproveTeams, setAutoApproveTeams] = useState(false);
  const [allowReentrySetting, setAllowReentrySetting] = useState(false);
  const [allowMultiTeamPlayerSetting, setAllowMultiTeamPlayerSetting] = useState(false);
  const [allowGroundCash, setAllowGroundCash] = useState(true);
  const [settingsSuccessNotice, setSettingsSuccessNotice] = useState(false);

  // Organizer Tournaments State
  const [myTournaments, setMyTournaments] = useState<Array<{
    id: string;
    name: string;
    slug: string;
    venue: string;
    status: string;
    format: string;
    ballType: string;
    registeredTeams: number;
    teamLimit: number;
    entryFee: number;
    firstPrize: number;
    dates: string;
    raw?: any;
  }>>([]);

  // Team Registration Applications State
  const [teamApplications, setTeamApplications] = useState<Array<{
    id: string;
    teamName: string;
    manager: string;
    phone: string;
    locality: string;
    tournament: string;
    players: number;
    status: string;
    utrNumber: string;
    amountPaid: number;
    totalFee: number;
    paymentStatus: string;
    localityDeclaration: string;
    lbwAccepted: boolean;
  }>>([]);

  // Fixtures State
  const [fixtures, setFixtures] = useState<Array<{
    id: string;
    matchNumber: string;
    team1: string;
    team2: string;
    date: string;
    venue: string;
    scorer: string;
    status: string;
  }>>([]);

  // Managed Scorers & Officials State (Dynamic Host-Created & Supabase-synced)
  const [managedAccounts, setManagedAccounts] = useState<ManagedAccount[]>([]);
  const [isCreatingScorer, setIsCreatingScorer] = useState(false);
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [copiedAccountId, setCopiedAccountId] = useState<string | null>(null);
  const [isSavingOfficial, setIsSavingOfficial] = useState(false);
  const [officialCreateError, setOfficialCreateError] = useState<string | null>(null);
  const [officialCreateSuccess, setOfficialCreateSuccess] = useState<string | null>(null);

  // New Official form state
  const [newOfficialForm, setNewOfficialForm] = useState({
    name: '',
    role: 'scorer' as 'scorer' | 'umpire' | 'organizer',
    username: '',
    password: 'Scorer@2026',
    phone: '',
    assignedMatch: 'All Tournament Matches',
    tournamentName: '',
  });

  const [notificationStatus, setNotificationStatus] = useState<string | null>(null);
  const [newAccountPass, setNewAccountPass] = useState('');
  const [confirmAccountPass, setConfirmAccountPass] = useState('');
  const [passChangeMsg, setPassChangeMsg] = useState<string | null>(null);
  const [passChanging, setPassChanging] = useState(false);

  const generateStrongPassword = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const numbers = '23456789';
    const p1 = letters[Math.floor(Math.random() * letters.length)];
    const p2 = numbers[Math.floor(Math.random() * numbers.length)];
    const rest = Math.random().toString(36).substring(2, 6);
    return `Score@${p1}${p2}${rest}`;
  };

  useEffect(() => {
    const currentSession = getCurrentSession();
    syncSessionFromDb().then((fresh) => {
      if (fresh) setSession(fresh);
    });
    setSession(currentSession);
    setAuthChecked(true);

    if (currentSession?.tournamentName) {
      setNewOfficialForm((prev) => ({
        ...prev,
        tournamentName: currentSession.tournamentName || 'Sarotiya Premier League 2026',
      }));
    }

    // Load local accounts immediately
    const local = getManagedAccounts();
    setManagedAccounts(local);

    // Sync from Supabase remote database
    fetchRemoteManagedAccounts().then((remote) => {
      if (remote && remote.length > 0) {
        setManagedAccounts(remote);
      }
    });

    // Load tournament registrations from Supabase
    if (isSupabaseConfigured && supabase) {
      supabase
        .from('tournament_registrations')
        .select('*')
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          if (data && data.length > 0) {
            const mapped = data.map((r: any) => ({
              id: r.id,
              teamName: r.team_name,
              manager: r.captain_name,
              phone: r.captain_phone,
              locality: r.city_village,
              tournament: currentSession?.tournamentName || 'Tournament',
              players: r.squad?.length || 11,
              status: r.status === 'pending_approval' ? 'pending' : (r.status || 'pending'),
              utrNumber: r.utr_number || 'Cash on Ground',
              amountPaid: r.amount_paid ?? 0,
              totalFee: 2000,
              paymentStatus: r.payment_status || 'pending',
              localityDeclaration: r.city_village || 'Local Panchayat',
              lbwAccepted: true,
              captainEmail:
                ((r.notes || '').match(/Email:\s*([^\s;]+@[^\s;]+)/i) || [])[1] || '',
            }));
            setTeamApplications(mapped);
          }
        });
    }

    // Load live Tournaments & Matches from Supabase
    Promise.all([getTournaments({ includeDrafts: true }), getAllMatches()])
      .then(([remoteTournaments, remoteMatches]) => {
        if (remoteTournaments && remoteTournaments.length > 0) {
          const sess = getCurrentSession();
          const sessLogin = String(sess?.loginId || (sess as any)?.email || '').trim().toLowerCase();
          const sessPhone = String(sess?.phone || '').replace(/\D/g, '').slice(-10);
          const sessTourney = String(sess?.tournamentName || '').trim().toLowerCase();
          const owned = sess
            ? remoteTournaments.filter((t) => {
                const pd: any = t.prize_details || {};
                const pdLogin = String(pd.organizer_login_id || '').trim().toLowerCase();
                const pdPhone = String(pd.organizer_phone || t.contact_number || '').replace(/\D/g, '').slice(-10);
                const tName = String(t.name || '').trim().toLowerCase();
                return (
                  (sessLogin && pdLogin === sessLogin) ||
                  (sessPhone && pdPhone && pdPhone === sessPhone) ||
                  (sessTourney && tName === sessTourney)
                );
              })
            : [];
          const displayList = owned.length > 0 ? owned : remoteTournaments;
          const mapTourney = (t: any) => ({
            id: t.id,
            name: t.name,
            slug: t.slug,
            venue: t.venue_name,
            status: t.status,
            format: t.match_type || t.format || 'T20',
            ballType: t.ball_type || 'Tennis',
            registeredTeams: t.registered_teams_count || 0,
            teamLimit: t.team_limit || 16,
            entryFee: t.entry_fee || 0,
            firstPrize: t.prize_first || 0,
            dates: `${t.start_date} – ${t.end_date}`,
            raw: t,
          });
          setAllPlatformTournaments(remoteTournaments.map(mapTourney));
          setMyTournaments(displayList.map(mapTourney));
          if (owned.length === 0) setTourneyScope('all');
        }
        if (remoteMatches && remoteMatches.length > 0) {
          setFixtures(
            remoteMatches.slice(0, 20).map((m, idx) => ({
              id: m.id,
              matchNumber: m.round_name || `Match ${idx + 1}`,
              team1: m.team_a_name,
              team2: m.team_b_name,
              date: m.match_date || 'Scheduled',
              venue: m.venue || 'Main Ground',
              scorer: 'Assigned Scorer',
              status: m.status === 'in_progress' ? 'live' : m.status,
            }))
          );
        }
      })
      .catch(() => {});

    // Live 2-way Supabase Realtime subscription (Mobile <-> Web instant sync)
    let rtChannel: any = null;
    if (isSupabaseConfigured && supabase) {
      const sb = supabase;
      rtChannel = sb
        .channel('organizer-dashboard-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tournaments' }, () => {
          sb.from('tournaments').select('*').order('created_at', { ascending: false }).then(({ data }) => {
            if (data) {
              setMyTournaments(
                data.map((t: any) => ({
                  id: t.id,
                  name: t.name,
                  slug: t.slug,
                  venue: t.venue_name || 'Local Ground',
                  status: t.status || 'registration_open',
                  format: t.match_type || 'T20',
                  ballType: t.ball_type || 'green_tennis',
                  registeredTeams: t.registered_teams_count || 0,
                  teamLimit: t.team_limit || 16,
                  entryFee: Number(t.entry_fee || 0),
                  firstPrize: Number(t.prize_first || 0),
                  dates: `${t.start_date || ''} – ${t.end_date || ''}`,
                  raw: t,
                }))
              );
            }
          });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tournament_registrations' }, () => {
          sb.from('tournament_registrations').select('*').order('created_at', { ascending: false }).then(({ data }) => {
            if (data) {
              setTeamApplications(
                data.map((r: any) => ({
                  id: r.id,
                  teamName: r.team_name,
                  manager: r.captain_name,
                  phone: r.captain_phone,
                  locality: r.city_village,
                  tournament: currentSession?.tournamentName || 'Tournament',
                  players: r.squad?.length || 11,
                  status: r.status === 'pending_approval' ? 'pending' : (r.status || 'pending'),
                  utrNumber: r.utr_number || 'Cash on Ground',
                  amountPaid: r.amount_paid ?? 0,
                  totalFee: 2000,
                  paymentStatus: r.payment_status || 'pending',
                  localityDeclaration: r.city_village || 'Local Panchayat',
                  lbwAccepted: true,
                  captainEmail: ((r.notes || '').match(/Email:\s*([^\s;]+@[^\s;]+)/i) || [])[1] || '',
                }))
              );
            }
          });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'organizer_managed_accounts' }, () => {
          fetchRemoteManagedAccounts().then((remote) => {
            if (remote && remote.length > 0) setManagedAccounts(remote);
          });
          syncSessionFromDb().then((fresh) => {
            if (fresh) setSession(fresh);
          });
        })
        .subscribe();
    }

    return () => {
      if (rtChannel && supabase) {
        supabase.removeChannel(rtChannel);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedRules = localStorage.getItem('cricketmitra_host_rules');
      if (savedRules) setRulesPreset((prev) => ({ ...prev, ...JSON.parse(savedRules) }));
      const savedExpenses = localStorage.getItem('cricketmitra_host_expenses');
      if (savedExpenses) setExpensesList(JSON.parse(savedExpenses));
      const savedSponsors = localStorage.getItem('cricketmitra_host_sponsors');
      if (savedSponsors) setSponsorList(JSON.parse(savedSponsors));
    } catch {
      // ignore parse errors
    }
    if (isSupabaseConfigured && supabase) {
      const s = getCurrentSession();
      const ledgerKey = `host_ledger_${(s?.loginId || 'default').toLowerCase()}`;
      supabase
        .from('platform_settings')
        .select('value')
        .eq('key', ledgerKey)
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          const val = (data as any)?.value;
          if (val) {
            if (val.rulesPreset) setRulesPreset((prev) => ({ ...prev, ...val.rulesPreset }));
            if (Array.isArray(val.expensesList)) setExpensesList(val.expensesList);
            if (Array.isArray(val.sponsorList)) setSponsorList(val.sponsorList);
          }
        });
      fetch('/api/entities/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity: 'platform_settings', action: 'get_setting', key: 'organizer_ledger_expenses' }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
            setExpensesList(res.data);
          }
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cricketmitra_host_rules', JSON.stringify(rulesPreset));
        localStorage.setItem('cricketmitra_host_expenses', JSON.stringify(expensesList));
        localStorage.setItem('cricketmitra_host_sponsors', JSON.stringify(sponsorList));
      } catch {}
    }
    if (isSupabaseConfigured && supabase && session?.loginId) {
      const ledgerKey = `host_ledger_${session.loginId.toLowerCase()}`;
      fetch('/api/entities/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: 'platform_settings',
          action: 'save_setting',
          key: ledgerKey,
          value: { rulesPreset, expensesList, sponsorList },
        }),
      }).catch(() => {});
      fetch('/api/entities/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: 'platform_settings',
          action: 'save_setting',
          key: 'organizer_ledger_expenses',
          value: expensesList,
        }),
      }).catch(() => {});
    }
  }, [rulesPreset, expensesList, sponsorList, session?.loginId]);

  const handleOfficialNameChange = (name: string) => {
    const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);
    const prefix = newOfficialForm.role === 'umpire' ? 'umpire_' : newOfficialForm.role === 'organizer' ? 'host_' : 'scorer_';
    setNewOfficialForm((prev) => ({
      ...prev,
      name,
      username: prev.username && !prev.username.startsWith('scorer_') && !prev.username.startsWith('umpire_') && !prev.username.startsWith('host_') 
        ? prev.username 
        : `${prefix}${clean}`,
    }));
  };

  const handleCreateOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfficialCreateError(null);
    setOfficialCreateSuccess(null);

    if (!newOfficialForm.name.trim()) {
      setOfficialCreateError('Please enter the official\'s full name.');
      return;
    }
    if (!newOfficialForm.username.trim()) {
      setOfficialCreateError('Please specify an Email ID for this scorer.');
      return;
    }
    if (!newOfficialForm.password.trim() || newOfficialForm.password.length < 5) {
      setOfficialCreateError('Password must be at least 5 characters long.');
      return;
    }

    setIsSavingOfficial(true);
    try {
      const res = await saveManagedAccount({
        organizer_id: session?.id,
        organizer_name: session?.name || 'Tournament Organizer',
        tournament_name: newOfficialForm.tournamentName || myTournaments[0]?.name || session?.tournamentName || 'CricketMitra Tournament',
        role: newOfficialForm.role,
        name: newOfficialForm.name.trim(),
        username: newOfficialForm.username.trim().toLowerCase(),
        password: newOfficialForm.password.trim(),
        phone: newOfficialForm.phone.trim() || '+91 98765 00000',
        assigned_match: newOfficialForm.assignedMatch,
        status: 'active',
      });

      if (!res.success) {
        setOfficialCreateError(res.message || 'Could not save official.');
        setIsSavingOfficial(false);
        return;
      }

      setManagedAccounts(getManagedAccounts());
      setOfficialCreateSuccess(`✅ Created official ${newOfficialForm.name} with Login ID: ${newOfficialForm.username}`);
      setNotificationStatus(`Generated credentials for ${newOfficialForm.name}!`);
      setTimeout(() => setNotificationStatus(null), 4000);

      // Reset
      setNewOfficialForm({
        name: '',
        role: 'scorer',
        username: '',
        password: generateStrongPassword(),
        phone: '',
        assignedMatch: 'All Tournament Matches',
        tournamentName: myTournaments[0]?.name || session?.tournamentName || '',
      });
      setIsCreatingScorer(false);
    } catch (err: any) {
      setOfficialCreateError(err?.message || 'Error saving official account.');
    } finally {
      setIsSavingOfficial(false);
    }
  };

  const handleDeleteOfficial = async (id: string, name: string) => {
    if (!confirm(`Revoke login access and delete official account for ${name}?`)) return;
    await deleteManagedAccount(id);
    setManagedAccounts((prev) => prev.filter((a) => a.id !== id));
    setNotificationStatus(`Revoked access for ${name}.`);
    setTimeout(() => setNotificationStatus(null), 3000);
  };

  const getReadablePass = (acc: ManagedAccount) =>
    acc.password?.startsWith('sha256:')
      ? 'Encrypted (Tap Reset Pass or use Email OTP)'
      : acc.password || 'Not Set';

  const handleResetOfficialPassword = async (acc: ManagedAccount) => {
    const tempPass = generateStrongPassword();
    const res = await resetPasswordAsync(acc.username, tempPass);
    if (res.success) {
      setManagedAccounts((prev) =>
        prev.map((a) => (a.id === acc.id ? { ...a, password: tempPass } : a))
      );
      setShowPasswordMap((prev) => ({ ...prev, [acc.id]: true }));
      setNotificationStatus(`🔑 Temporary password reset for ${acc.name}: ${tempPass}`);
      setTimeout(() => setNotificationStatus(null), 5000);
    } else {
      setNotificationStatus(`⚠️ Could not reset password: ${res.message || 'Database error'}`);
      setTimeout(() => setNotificationStatus(null), 4000);
    }
  };

  const handleCopyCredentials = (acc: ManagedAccount) => {
    const passText = getReadablePass(acc);
    const text = `🏏 CricketMitra Official ${acc.role === 'umpire' ? 'Umpire' : 'Scorer'} Login Credentials\n\nOfficial Name: ${acc.name}\nRole: ${acc.role.toUpperCase()}\nTournament: ${acc.tournament_name || 'Sarotiya Premier League 2026'}\nAssigned Fixture: ${acc.assigned_match || 'All Matches'}\n\n🔗 Login URL: https://cricketmitra.vercel.app/login\n👤 Email / Mobile: ${acc.username}\n🔑 Password: ${passText}\n\nPlease keep your phone charged for ground scoring operations.`;
    navigator.clipboard.writeText(text);
    setCopiedAccountId(acc.id);
    setTimeout(() => setCopiedAccountId(null), 2500);
    setNotificationStatus(`Copied credentials for ${acc.name} to clipboard!`);
    setTimeout(() => setNotificationStatus(null), 3000);
  };

  const handleShareWhatsApp = (acc: ManagedAccount) => {
    const rawPhone = acc.phone ? acc.phone.replace(/[^0-9]/g, '') : '';
    const phoneParam = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const passText = getReadablePass(acc);
    const msg = `🏏 *CricketMitra - Official ${acc.role === 'umpire' ? 'Umpire' : 'Scorer'} Login Credentials*\n\nHello *${acc.name}*,\nYou have been appointed as Official ${acc.role === 'umpire' ? 'Umpire' : 'Scorer'} for *${acc.tournament_name || 'Sarotiya Premier League 2026'}*.\n\n🔗 *Login Portal:* https://cricketmitra.vercel.app/login\n👤 *Email / Mobile:* ${acc.username}\n🔑 *Password:* ${passText}\n📌 *Assigned Match:* ${acc.assigned_match || 'All Tournament Matches'}\n\nPlease log in from your mobile and keep it ready for match scoring.\nPowered by CricketMitra.`;
    const encoded = encodeURIComponent(msg);
    const waUrl = phoneParam ? `https://wa.me/${phoneParam}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    window.open(waUrl, '_blank');
  };

  const handleEmailCredentials = async (acc: ManagedAccount) => {
    const emailTarget = acc.username?.includes('@') ? acc.username.trim() : '';
    if (!emailTarget) {
      setNotificationStatus(`⚠️ "${acc.username}" is not an email address. Share via WhatsApp or Copy instead.`);
      setTimeout(() => setNotificationStatus(null), 4000);
      return;
    }
    setNotificationStatus(`Sending credentials email to ${emailTarget}...`);
    try {
      const res = await fetch('/api/notifications/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: emailTarget,
          subject: `CricketMitra Scorer Access — ${acc.tournament_name || 'Tournament'}`,
          html: `<div style="font-family:sans-serif;padding:20px;color:#0f172a">
            <h2 style="color:#102D24">CricketMitra Official Scorer Credentials</h2>
            <p>Hello <strong>${acc.name}</strong>,</p>
            <p>You have been assigned as Official Scorer for <strong>${acc.tournament_name || 'CricketMitra Tournament'}</strong> (${acc.assigned_match || 'All Matches'}).</p>
            <div style="background:#F4F7F5;padding:14px;border-radius:10px;border:1px solid #cbd5e1;margin:16px 0">
              <p style="margin:4px 0"><strong>Login Portal:</strong> https://cricketmitra.vercel.app/login</p>
              <p style="margin:4px 0"><strong>Email ID:</strong> ${emailTarget}</p>
              <p style="margin:4px 0"><strong>Password:</strong> ${getReadablePass(acc)}</p>
            </div>
            <p style="font-size:12px;color:#64748b">Sign in via Password or Email OTP on Web or CricketMitra Android App.</p>
          </div>`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success !== false) {
        setNotificationStatus(`✅ Credentials emailed to ${emailTarget}!`);
      } else {
        setNotificationStatus(`⚠️ Email send failed: ${json.error || 'Check Script.new config.'}`);
      }
    } catch {
      setNotificationStatus('⚠️ Network error while sending email.');
    }
    setTimeout(() => setNotificationStatus(null), 4000);
  };

  const handleLogout = () => {
    clearSession();
    window.location.href = '/login';
  };

  const approveTeam = async (id: string) => {
    const target = teamApplications.find((t) => t.id === id);
    if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(id)) {
      try {
        const { error } = await supabase
          .from('tournament_registrations')
          .update({ status: 'approved', payment_status: 'verified' })
          .eq('id', id);
        if (error) {
          setNotificationStatus(`❌ Database Error: Could not approve ${target?.teamName}: ${error.message}`);
          setTimeout(() => setNotificationStatus(null), 5000);
          return;
        }
      } catch (err: any) {
        setNotificationStatus(`❌ Database Error: ${err?.message || 'Unable to reach Supabase.'}`);
        setTimeout(() => setNotificationStatus(null), 5000);
        return;
      }
    }
    const newApprovedCount = teamApplications.filter(
      (t) => t.id === id || t.status === 'approved'
    ).length;
    setTeamApplications((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: 'approved', paymentStatus: 'verified' } : t))
    );
    setMyTournaments((prev) =>
      prev.map((tr, idx) => (idx === 0 ? { ...tr, registeredTeams: newApprovedCount } : tr))
    );
    if (isSupabaseConfigured && supabase && myTournaments[0]?.id && /^[0-9a-f]{8}-/i.test(myTournaments[0].id)) {
      supabase
        .from('tournaments')
        .update({ registered_teams_count: newApprovedCount })
        .eq('id', myTournaments[0].id)
        .then(() => {});
    }
    setNotificationStatus(`✅ Spot Confirmed for ${target?.teamName}! UTR #${target?.utrNumber} verified. Entry approved.`);

    const cleanPhone = (target?.phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const waMsg = `🎉 *CricketMitra Entry Approved!*\nTeam: *${target?.teamName || 'Team'}*\nTournament: *${session?.tournamentName || 'Tournament'}*\nUTR #${target?.utrNumber || 'VERIFIED'} verified.\nYour spot is confirmed! Check fixtures & receipt in your Captain Dashboard.`;
    setWhatsappAlertUrl(
      waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}` : `https://wa.me/?text=${encodeURIComponent(waMsg)}`
    );

    // Dispatch automated confirmation email
    sendTeamStatusUpdateToCaptain(
      (target as any)?.captainEmail || 'cricketmitraofficial@gmail.com',
      target?.teamName || 'Team',
      session?.tournamentName || 'Tournament',
      'approved'
    );

    setTimeout(() => setNotificationStatus(null), 8000);
  };

  const rejectTeam = async (id: string, reason?: string) => {
    const customReason =
      reason ||
      (typeof window !== 'undefined'
        ? window.prompt(
            'Enter Rejection Reason (shown to Team Captain):',
            'Invalid UTR / Payment Verification Failed'
          )
        : 'Incomplete Registration Details / Payment Verification Failed');
    if (customReason === null) return;
    const defaultReason = customReason.trim() || 'Incomplete Registration Details / Payment Verification Failed';
    const target = teamApplications.find((t) => t.id === id);
    if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(id)) {
      try {
        const { error } = await supabase
          .from('tournament_registrations')
          .update({ status: 'rejected', notes: defaultReason })
          .eq('id', id);
        if (error) {
          setNotificationStatus(`❌ Database Error: Could not reject ${target?.teamName}: ${error.message}`);
          setTimeout(() => setNotificationStatus(null), 5000);
          return;
        }
      } catch (err: any) {
        setNotificationStatus(`❌ Database Error: ${err?.message || 'Unable to reach Supabase.'}`);
        setTimeout(() => setNotificationStatus(null), 5000);
        return;
      }
    }
    setTeamApplications((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: 'rejected', rejectionReason: defaultReason } : t))
    );
    setNotificationStatus(`❌ Application rejected for ${target?.teamName}: ${defaultReason}`);

    const cleanPhone = (target?.phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const waMsg = `⚠️ *CricketMitra Entry Update*\nTeam: *${target?.teamName || 'Team'}*\nTournament: *${session?.tournamentName || 'Tournament'}*\nStatus: *REJECTED*\nReason: ${defaultReason}\nPlease contact the Tournament Host or resubmit with valid UTR.`;
    setWhatsappAlertUrl(
      waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}` : `https://wa.me/?text=${encodeURIComponent(waMsg)}`
    );

    // Dispatch automated rejection email alert
    sendTeamStatusUpdateToCaptain(
      (target as any)?.captainEmail || 'cricketmitraofficial@gmail.com',
      target?.teamName || 'Team',
      session?.tournamentName || 'Tournament',
      'rejected',
      defaultReason
    );

    setTimeout(() => setNotificationStatus(null), 8000);
  };

  const handleRegisterHostTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostTeamForm.teamName.trim() || !hostTeamForm.captainName.trim()) return;

    const newApp = {
      id: `app-host-${Date.now()}`,
      teamName: hostTeamForm.teamName.trim(),
      manager: hostTeamForm.captainName.trim(),
      phone: hostTeamForm.captainPhone.trim() || session?.phone || '+91 98765 43210',
      locality: hostTeamForm.locality.trim() || 'Home Club',
      tournament: session?.tournamentName || 'Tournament',
      players: 14,
      status: 'approved',
      utrNumber: 'HOST_CLUB_ENTRY',
      amountPaid: 0,
      totalFee: 0,
      paymentStatus: 'verified',
      localityDeclaration: hostTeamForm.locality.trim() || 'Home Club',
      lbwAccepted: true,
    };

    setTeamApplications((prev) => [newApp, ...prev]);

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('tournament_registrations').insert([
          {
            team_name: hostTeamForm.teamName.trim(),
            captain_name: hostTeamForm.captainName.trim(),
            captain_phone: hostTeamForm.captainPhone.trim() || session?.phone || '+91 98765 43210',
            city_village: hostTeamForm.locality.trim() || 'Home Club',
            utr_number: 'HOST_CLUB_ENTRY',
            payment_method: 'cash',
            amount_paid: 0,
            status: 'approved',
            payment_status: 'verified',
            notes: 'Registered directly by Tournament Host from Dashboard',
          },
        ]);

        await saveManagedAccount({
          role: 'team_manager',
          name: `${hostTeamForm.captainName.trim()} (${hostTeamForm.teamName.trim()})`,
          username: hostTeamForm.captainPhone.replace(/\D/g, '') || `team_${hostTeamForm.teamName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`,
          password: 'Team@2026',
          phone: hostTeamForm.captainPhone.trim() || session?.phone || '+91 98765 43210',
          tournament_name: session?.tournamentName || 'Tournament',
          assigned_match: 'Host Team Captain',
          status: 'active',
        });
      } catch (err) {
        console.warn('Error saving host team from dashboard:', err);
      }
    }

    setHostTeamModalOpen(false);
    setNotificationStatus(`🎉 Host Team "${hostTeamForm.teamName}" added successfully and confirmed for tournament fixtures!`);
    setTimeout(() => setNotificationStatus(null), 4000);
  };

  const assignScorerToFixture = async (fixtureId: string, scorerName: string) => {
    const targetFx = fixtures.find((f) => f.id === fixtureId);
    setFixtures((prev) =>
      prev.map((f) => (f.id === fixtureId ? { ...f, scorer: scorerName } : f))
    );
    if (isSupabaseConfigured && supabase && scorerName !== 'Unassigned') {
      const acc = managedAccounts.find((a) => a.name === scorerName);
      if (acc) {
        const matchLabel = targetFx ? `${targetFx.matchNumber}: ${targetFx.team1} vs ${targetFx.team2}` : fixtureId;
        await supabase
          .from('organizer_managed_accounts')
          .update({ assigned_match: matchLabel })
          .eq('username', acc.username);
        setManagedAccounts((prev) =>
          prev.map((a) => (a.username === acc.username ? { ...a, assigned_match: matchLabel } : a))
        );
      }
    }
    setNotificationStatus(`✅ Assigned ${scorerName} to ${targetFx?.matchNumber || 'fixture'} & synced!`);
    setTimeout(() => setNotificationStatus(null), 3000);
  };

  const triggerScheduleBroadcast = async () => {
    try {
      await fetch('/api/notifications/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'captains@cricketmitra.live',
          subject: 'SPL 2026 Official Fixture & Schedule Announcement',
          title: 'Sarotiya Premier League 2026 - Official Schedule Broadcast',
          message: 'Match schedule announced for all group and playoff matches at Gandhi Maidan, Sarotiya. Please ensure your team arrives 45 minutes before match time.',
          matchUrl: 'https://cricketmitra.vercel.app/dashboard',
        }),
      });
    } catch (e) {}
    setNotificationStatus('Official email alert dispatched from cricketmitraofficial@gmail.com to all team captains!');
    setTimeout(() => setNotificationStatus(null), 5000);
  };

  const handleOpenStartMatch = (fx: any) => {
    setSelectedFixtureToStart({
      id: fx.id,
      matchNumber: fx.matchNumber,
      tournamentName: 'Sarotiya Premier League 2026',
      team1: fx.team1,
      team2: fx.team2,
      date: fx.date,
      venue: fx.venue,
      scorer: fx.scorer,
      status: fx.status,
      overs: 12,
    });
    setStartMatchModalOpen(true);
  };

  const handleMatchLaunched = async (data: any) => {
    setFixtures((prev) =>
      prev.map((f) =>
        f.id === data.fixtureId
          ? {
              ...f,
              status: 'live',
              scorer: data.scorer,
            }
          : f
      )
    );
    if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(data.fixtureId)) {
      await supabase
        .from('matches')
        .update({ status: 'in_progress', updated_at: new Date().toISOString() })
        .eq('id', data.fixtureId);
    }
    setNotificationStatus(
      `🔴 MATCH LIVE! ${data.fixtureId.toUpperCase()}: ${data.battingTeam} vs ${data.bowlingTeam} launched! Scorer: ${data.scorer}`
    );
    setTimeout(() => setNotificationStatus(null), 5000);
  };

  const pendingAppsCount = teamApplications.filter((a) => a.status === 'pending').length;

  const sidebarItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'tournaments', label: 'My Tournaments', icon: Trophy, count: myTournaments.length },
    { id: 'teams', label: 'Team Approvals', icon: Users, count: pendingAppsCount, badgeColor: 'bg-amber-400 text-black' },
    { id: 'fixtures', label: 'Match Schedule', icon: Calendar, count: fixtures.length },
    { id: 'scorers', label: 'Ground Scorers', icon: UserPlus, count: managedAccounts.filter((a) => a.role === 'scorer' && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com').length },
    { id: 'rules', label: 'Tournament Rules', icon: SlidersHorizontal },
    { id: 'budget', label: 'Fees & Ledger', icon: Wallet },
    { id: 'settings', label: 'Tools & Settings', icon: Settings },
  ];

  if (authChecked && (!session || (session.role !== 'organizer' && session.role !== 'admin'))) {
    return (
      <RoleRestrictedNotice
        requiredRole="organizer"
        roleTitle="Tournament Organizer"
        currentSession={session}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col">
      {/* Top Mobile & Desktop Bar */}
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
            <div>
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-sm sm:text-base font-black text-white whitespace-nowrap">{branding.site_name}</span>
                <span className="text-[10px] bg-[#16A36A] text-white font-bold px-1.5 py-0.2 rounded uppercase shrink-0">
                  Organizer
                </span>
              </div>
              <p className="text-[11px] text-emerald-300 font-medium truncate max-w-[140px] sm:max-w-[200px]">
                {session?.tournamentName || session?.name || 'Tournament Organizer'}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(session?.role === 'organizer' || session?.role === 'admin') && (
            <Link
              href="/dashboard/team"
              className="hidden sm:flex items-center gap-1.5 bg-emerald-950 hover:bg-emerald-900 border border-[#16A36A]/50 text-emerald-200 font-bold px-3 py-1.5 rounded-xl transition-colors"
            >
              <span>Team Captain View →</span>
            </Link>
          )}
          <Link
            href="/dashboard/tournaments/new"
            className="hidden sm:flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-3.5 py-1.5 rounded-xl shadow transition-colors"
          >
            <PlusCircle size={14} />
            <span>Create Tournament</span>
          </Link>
          <button
            type="button"
            onClick={() => setEditProfileOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {session?.avatarUrl ? (
              <img src={session.avatarUrl} alt={session.name} className="w-4 h-4 rounded-full object-cover" />
            ) : (
              <UserCheck size={13} />
            )}
            <span>Edit Profile</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-red-600/80 hover:bg-red-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Left Sidebar + Right Content Area */}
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
                Organizer Menu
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

            {sidebarItems.map((item) => {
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
            <div className="text-[10px] font-bold text-slate-400 uppercase">Organizer Status</div>
            <div className="text-emerald-300 font-semibold text-[11px]">
              ✓ Verified Community Organizer<br />
              4 Tournaments Organized
            </div>
            <Link
              href="/"
              className="text-amber-400 hover:underline block text-[11px] font-bold pt-2"
            >
              ← Public Match View
            </Link>
          </div>
        </aside>

        {/* RIGHT CONTENT PANEL */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto overflow-x-hidden">
          {notificationStatus && (
            <div className="sticky top-16 z-30 p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-900 animate-fadeIn">
              <div className="flex items-center gap-2">
                <CheckCircle size={18} className="text-[#16A36A] shrink-0" />
                <span>{notificationStatus}</span>
              </div>
              {whatsappAlertUrl && (
                <a
                  href={whatsappAlertUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#25D366] hover:bg-[#1fb857] text-white font-black px-3 py-1.5 rounded-xl text-[11px] shadow-sm transition-colors"
                >
                  📲 Send WhatsApp Alert to Captain
                </a>
              )}
            </div>
          )}

          {/* 1. OVERVIEW */}
          {activeMenu === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24] tracking-tight">Organizer Dashboard</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Welcome back, <span className="font-bold text-[#102D24]">{session?.name || 'Organizer'}</span>! Manage tournaments, team squads, fixtures &amp; ground scorers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMenu('tournaments')}
                  className="self-start sm:self-auto bg-gradient-to-r from-[#16A36A] to-[#0D8A56] hover:brightness-110 text-white font-black px-4 py-2.5 rounded-2xl text-xs shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  + Manage Tournaments
                </button>
              </div>

              {/* 3-Step Organizer Quick-Start Checklist */}
              <div className="bg-gradient-to-r from-[#102D24] to-[#163D31] text-white rounded-3xl p-4 sm:p-5 border border-[#16A36A]/40 shadow-md">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#F4B942] mb-2">
                  Organizer Quick-Start Guide
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveMenu('tournaments')}
                    className="text-left bg-white/10 hover:bg-white/15 rounded-2xl p-3 border border-white/10 transition-colors cursor-pointer"
                  >
                    <div className="font-black text-emerald-300">1. Publish Tournament</div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5">{myTournaments.length} active • Set rules &amp; prizes</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMenu('teams')}
                    className="text-left bg-white/10 hover:bg-white/15 rounded-2xl p-3 border border-white/10 transition-colors cursor-pointer"
                  >
                    <div className="font-black text-amber-300">2. Approve Teams</div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5">{pendingAppsCount} pending squad reviews</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMenu('fixtures')}
                    className="text-left bg-white/10 hover:bg-white/15 rounded-2xl p-3 border border-white/10 transition-colors cursor-pointer"
                  >
                    <div className="font-black text-white">3. Assign Scorer &amp; Start</div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5">{fixtures.length} scheduled fixtures</div>
                  </button>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Tournaments</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">{myTournaments.length}</div>
                  <div className="text-xs text-emerald-600 font-semibold mt-1">
                    {myTournaments.filter((t) => t.status === 'published' || t.status === 'ongoing').length} Live • {myTournaments.filter((t) => t.status === 'draft').length} Pending
                  </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Applications</div>
                  <div className="text-3xl font-black text-amber-600 mt-1">{pendingAppsCount} New</div>
                  <div className="text-xs text-slate-500 mt-1">Pending Squad Review</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Fixtures</div>
                  <div className="text-3xl font-black text-[#16A36A] mt-1">{fixtures.length} Matches</div>
                  <div className="text-xs text-slate-500 mt-1">1 Match Live Now</div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveMenu('scorers')}
                  className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm text-left hover:border-emerald-400 transition-all cursor-pointer"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase">Ground Scorers</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">
                    {managedAccounts.filter((a) => (a.role === 'scorer' || a.role === 'umpire') && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com').length} Ready
                  </div>
                  <div className="text-xs text-emerald-600 font-semibold mt-1">Manage Logins & Passes →</div>
                </button>
              </div>

              {/* Match Day Action: Next Upcoming Match Launch Card */}
              {fixtures.some((f) => f.status === 'scheduled') && (
                <div className="bg-gradient-to-r from-[#102D24] via-[#0f382c] to-[#166534] text-white p-6 rounded-3xl border border-emerald-700 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded uppercase tracking-wider">
                        Match Day Live Control
                      </span>
                      <span className="text-xs text-emerald-200">
                        {fixtures.find((f) => f.status === 'scheduled')?.matchNumber} • {fixtures.find((f) => f.status === 'scheduled')?.date}
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-white">
                      {fixtures.find((f) => f.status === 'scheduled')?.team1} vs {fixtures.find((f) => f.status === 'scheduled')?.team2}
                    </h3>
                    <p className="text-xs text-emerald-200">
                      📍 {fixtures.find((f) => f.status === 'scheduled')?.venue} • Ground Scorer: <strong>{fixtures.find((f) => f.status === 'scheduled')?.scorer}</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => handleOpenStartMatch(fixtures.find((f) => f.status === 'scheduled'))}
                    className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-6 py-3 rounded-2xl text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-transform active:scale-95 shrink-0"
                  >
                    <Play size={16} className="fill-slate-950" />
                    <span>Start Match</span>
                  </button>
                </div>
              )}

              {/* Quick Actions */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider">
                  Quick Organizer Actions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    onClick={() => setActiveMenu('teams')}
                    className="p-4 bg-amber-50 hover:bg-amber-100 rounded-2xl border border-amber-200 text-left transition-colors"
                  >
                    <Users size={20} className="text-amber-600 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Review Team Entries ({pendingAppsCount})</div>
                    <div className="text-[11px] text-slate-500">Approve squads & UPI UTR</div>
                  </button>

                  <button
                    onClick={() => {
                      const firstT = myTournaments[0];
                      if (firstT) {
                        setSelectedTournamentToShare({
                          name: firstT.name,
                          slug: firstT.slug,
                          venue: firstT.venue,
                          dates: firstT.dates,
                          firstPrize: firstT.firstPrize,
                          entryFee: firstT.entryFee,
                          teamLimit: firstT.teamLimit,
                          contactPhone: session?.phone || '+91 98765 43210',
                          organizerName: session?.name || 'Tournament Committee',
                        });
                        setShareModalOpen(true);
                      }
                    }}
                    className="p-4 bg-emerald-50 hover:bg-emerald-100 rounded-2xl border border-emerald-200 text-left transition-colors"
                  >
                    <Share2 size={20} className="text-[#16A36A] mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Share Registration Flyer</div>
                    <div className="text-[11px] text-slate-500">1-Click WhatsApp & Facebook link</div>
                  </button>

                  <button
                    onClick={() => setActiveMenu('fixtures')}
                    className="p-4 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-200 text-left transition-colors"
                  >
                    <Calendar size={20} className="text-slate-700 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Schedule Fixtures</div>
                    <div className="text-[11px] text-slate-500">Set match dates & times</div>
                  </button>

                  <button
                    onClick={() => setActiveMenu('budget')}
                    className="p-4 bg-blue-50 hover:bg-blue-100 rounded-2xl border border-blue-200 text-left transition-colors"
                  >
                    <Wallet size={20} className="text-blue-600 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Budget &amp; Fee Ledger</div>
                    <div className="text-[11px] text-slate-500">Track entry fees &amp; expenses</div>
                  </button>

                  <Link
                    href="/dashboard/scorer"
                    className="p-4 bg-amber-50 hover:bg-amber-100 rounded-2xl border border-amber-200 text-left transition-colors block"
                  >
                    <Activity size={20} className="text-amber-600 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Open Live Scorer</div>
                    <div className="text-[11px] text-slate-500">Launch ground scoring</div>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* 2. TOURNAMENTS */}
          {activeMenu === 'tournaments' && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">My Managed Tournaments</h2>
                  <p className="text-xs text-slate-500">Host, edit, and configure rules for local competitions.</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setTourneyScope('my')}
                      className={`px-3 py-1.5 rounded-lg ${tourneyScope === 'my' ? 'bg-[#102D24] text-white' : 'text-slate-600'}`}
                    >
                      My Hosted ({myTournaments.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTourneyScope('all')}
                      className={`px-3 py-1.5 rounded-lg ${tourneyScope === 'all' ? 'bg-[#102D24] text-white' : 'text-slate-600'}`}
                    >
                      All ({allPlatformTournaments.length || myTournaments.length})
                    </button>
                  </div>
                  <Link
                    href="/dashboard/tournaments/new"
                    className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow"
                  >
                    <PlusCircle size={14} />
                    <span>+ New Tournament</span>
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(tourneyScope === 'all' && allPlatformTournaments.length > 0 ? allPlatformTournaments : myTournaments).length === 0 && (
                  <div className="col-span-full bg-white p-8 rounded-3xl border border-dashed border-slate-300 text-center space-y-2">
                    <Trophy size={28} className="mx-auto text-[#16A36A]" />
                    <div className="text-base font-black text-[#102D24]">No Tournaments Hosted Yet</div>
                    <p className="text-xs text-slate-500">
                      Click &quot;+ New Tournament&quot; above to launch your first tournament with auto-applied rules.
                    </p>
                  </div>
                )}
                {(tourneyScope === 'all' && allPlatformTournaments.length > 0 ? allPlatformTournaments : myTournaments).map((t) => (
                  <div key={t.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={t.status}
                        onChange={async (e) => {
                          const nextStatus = e.target.value;
                          setMyTournaments((prev) =>
                            prev.map((item) => (item.id === t.id ? { ...item, status: nextStatus } : item))
                          );
                          if (/^[0-9a-f]{8}-/i.test(t.id)) {
                            await updateTournamentStatusInDb(t.id, nextStatus);
                          }
                          setNotificationStatus(`✅ ${t.name} status updated to ${nextStatus.replace('_', ' ').toUpperCase()}`);
                          setTimeout(() => setNotificationStatus(null), 3500);
                        }}
                        className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase border cursor-pointer ${
                          t.status === 'ongoing'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : t.status === 'completed'
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                      >
                        <option value="registration_open">REGISTRATION OPEN</option>
                        <option value="published">PUBLISHED</option>
                        <option value="ongoing">ONGOING</option>
                        <option value="registration_closed">REGISTRATION CLOSED</option>
                        <option value="completed">COMPLETED</option>
                        <option value="draft">PENDING APPROVAL</option>
                        <option value="cancelled">REJECTED</option>
                      </select>
                      <span className="text-xs text-slate-400 font-semibold">{t.dates}</span>
                    </div>

                    <div>
                      <h4 className="text-lg font-black text-[#102D24]">{t.name}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">📍 {t.venue}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-[#F4F7F5] p-3 rounded-2xl text-center text-xs">
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase">Teams</div>
                        <div className="font-bold text-slate-800">{t.registeredTeams}/{t.teamLimit}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase">Format</div>
                        <div className="font-bold text-slate-800">{t.format}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase">1st Prize</div>
                        <div className="font-bold text-amber-700">₹{t.firstPrize.toLocaleString()}</div>
                      </div>
                    </div>

                    <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/tournament/${t.slug}`}
                          className="text-[#102D24] font-bold hover:underline"
                        >
                          Public Page →
                        </Link>
                        <button
                          onClick={() => {
                            setSelectedTournamentToShare({
                              name: t.name,
                              slug: t.slug,
                              venue: t.venue,
                              dates: t.dates,
                              firstPrize: t.firstPrize,
                              entryFee: t.entryFee,
                              teamLimit: t.teamLimit,
                              contactPhone: session?.phone || '+91 98765 43210',
                              organizerName: session?.name || 'Tournament Committee',
                            });
                            setShareModalOpen(true);
                          }}
                          className="bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
                        >
                          <Share2 size={13} />
                          <span>Share</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const origin = typeof window !== 'undefined' ? window.location.origin : 'https://cricketmitra.vercel.app';
                            const flyer = [
                              `🏆 *${t.name}*`,
                              `📍 Venue: ${t.venue}`,
                              `📅 Dates: ${t.dates}`,
                              `🏏 Format: ${t.format} (${rulesPreset.oversPerInnings || 12} Overs • ${rulesPreset.ballType})`,
                              `🥇 1st Prize: ₹${t.firstPrize.toLocaleString('en-IN')}`,
                              `💰 Entry Fee: ₹${t.entryFee.toLocaleString('en-IN')}`,
                              `👥 Team Limit: ${t.teamLimit} Teams`,
                              `📜 Key Rules: Free Hit=${rulesPreset.freeHitOnNoBall ? 'Yes' : 'No'} • Super Over=${rulesPreset.superOver ? 'Yes' : 'No'}`,
                              `🔗 Join Online: ${origin}/tournament/${t.slug}/register`,
                            ].join('\n');
                            navigator.clipboard?.writeText(flyer);
                            const blob = new Blob([flyer], { type: 'text/plain;charset=utf-8' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${t.slug}-rules-flyer.txt`;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                            setNotificationStatus(`📄 Rules & WhatsApp Flyer downloaded & copied for ${t.name}!`);
                            setTimeout(() => setNotificationStatus(null), 4000);
                          }}
                          className="bg-slate-100 hover:bg-slate-200 text-[#102D24] font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 transition-colors"
                        >
                          <span>📄 Rules Flyer</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingTournament(
                              t.raw || {
                                id: t.id,
                                name: t.name,
                                slug: t.slug,
                                venue_name: t.venue,
                                status: t.status,
                                match_type: t.format,
                                ball_type: t.ballType,
                                team_limit: t.teamLimit,
                                entry_fee: t.entryFee,
                                prize_first: t.firstPrize,
                              }
                            )
                          }
                          className="bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1"
                        >
                          <Edit size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => setActiveMenu('teams')}
                          className="bg-[#102D24] text-white font-bold px-3 py-1.5 rounded-xl hover:bg-[#16A36A] transition-colors"
                        >
                          Manage Teams
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Archive / Delete tournament "${t.name}"?`)) return;
                            const ok = await deleteTournamentInDb(t.id);
                            if (ok || !isSupabaseConfigured) {
                              setMyTournaments((prev) => prev.filter((item) => item.id !== t.id));
                              setNotificationStatus(`🗑️ Tournament "${t.name}" archived/deleted.`);
                            } else {
                              setNotificationStatus(`❌ Could not delete "${t.name}" from database.`);
                            }
                            setTimeout(() => setNotificationStatus(null), 3500);
                          }}
                          className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold px-2.5 py-1.5 rounded-xl transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. TEAMS REVIEW & UTR VERIFICATION */}
          {activeMenu === 'teams' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-4">
              <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-[#102D24]">
                    Team Registration & UPI Payment Approvals
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify captain UTR transaction IDs and approve official tournament entry slots.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="bg-amber-100 text-amber-900 font-bold px-2.5 py-1.5 rounded-xl">
                    {teamApplications.filter((a) => a.status === 'pending').length} Pending UTR Verification
                  </span>
                  <button
                    onClick={() => setHostTeamModalOpen(true)}
                    className="bg-[#102D24] hover:bg-[#16A36A] text-white font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors shadow-sm active:scale-95"
                  >
                    <Plus size={14} />
                    <span>Register My Team</span>
                  </button>
                </div>
              </div>

              <div className="px-5 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTeamStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-xl font-bold capitalize transition-colors ${
                        teamStatusFilter === st
                          ? 'bg-[#102D24] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st} (
                      {st === 'all'
                        ? teamApplications.length
                        : teamApplications.filter((a) => a.status === st).length}
                      )
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={teamSearchQuery}
                  onChange={(e) => setTeamSearchQuery(e.target.value)}
                  placeholder="Search team, captain, or UTR..."
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold w-full sm:w-64"
                />
              </div>

              {/* Mobile Card View for Team Approvals (Zero Horizontal Scroll) */}
              <div className="md:hidden p-4 space-y-3">
                {teamApplications
                  .filter((app) => (teamStatusFilter === 'all' ? true : app.status === teamStatusFilter))
                  .filter((app) => {
                    const q = teamSearchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      app.teamName.toLowerCase().includes(q) ||
                      app.manager.toLowerCase().includes(q) ||
                      (app.utrNumber || '').toLowerCase().includes(q)
                    );
                  })
                  .map((app) => (
                    <div key={app.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-black text-[#102D24] text-sm truncate">{app.teamName}</div>
                          <div className="text-[11px] text-slate-500">Captain: {app.manager} ({app.phone})</div>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase whitespace-nowrap shrink-0 ${
                            app.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : app.status === 'rejected'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {app.status === 'approved' ? 'Confirmed' : app.status === 'rejected' ? 'Rejected' : 'Pending'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="font-mono font-bold text-slate-900 bg-white border border-slate-200 px-2 py-0.5 rounded break-all">
                          UTR #{app.utrNumber}
                        </span>
                        <span className="text-emerald-700 font-bold">Paid ₹{app.amountPaid} / ₹{app.totalFee}</span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        📍 {app.localityDeclaration} • {app.players} Players
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/70">
                        {app.status === 'pending' && (
                          <>
                            <button
                              onClick={() => approveTeam(app.id)}
                              className="flex-1 bg-[#16A36A] hover:bg-emerald-600 text-white font-bold py-2 px-3 rounded-xl text-xs whitespace-nowrap active:scale-95 transition-all"
                            >
                              Verify &amp; Approve
                            </button>
                            <button
                              onClick={() => rejectTeam(app.id, 'Invalid UTR / Incomplete Details')}
                              className="flex-1 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold py-2 px-3 rounded-xl text-xs border border-amber-200 whitespace-nowrap active:scale-95 transition-all"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingTeamApp({ ...app })}
                          className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold py-2 px-3 rounded-xl text-xs border border-blue-200 whitespace-nowrap"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete registration for "${app.teamName}"?`)) return;
                            if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(app.id)) {
                              await supabase.from('tournament_registrations').delete().eq('id', app.id);
                            }
                            setTeamApplications((prev) => prev.filter((item) => item.id !== app.id));
                            setNotificationStatus(`🗑️ Team "${app.teamName}" deleted.`);
                            setTimeout(() => setNotificationStatus(null), 3500);
                          }}
                          className="flex-1 bg-red-50 hover:bg-red-100 text-red-700 font-bold py-2 px-3 rounded-xl text-xs border border-red-200 whitespace-nowrap"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F7F5] text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3.5">Team & Captain</th>
                      <th className="px-4 py-3.5">Payment & UPI UTR</th>
                      <th className="px-4 py-3.5">City / Region & Rules</th>
                      <th className="px-4 py-3.5">Squad</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Organizer Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teamApplications
                      .filter((app) =>
                        teamStatusFilter === 'all' ? true : app.status === teamStatusFilter
                      )
                      .filter((app) => {
                        const q = teamSearchQuery.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          app.teamName.toLowerCase().includes(q) ||
                          app.manager.toLowerCase().includes(q) ||
                          (app.utrNumber || '').toLowerCase().includes(q)
                        );
                      })
                      .map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-4">
                          <div className="font-bold text-[#102D24] text-sm">{app.teamName}</div>
                          <div className="text-slate-500 text-[11px]">
                            Captain: <strong className="text-slate-800">{app.manager}</strong> ({app.phone})
                          </div>
                        </td>

                        <td className="px-4 py-4 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[11px] break-all max-w-[180px]">
                              UTR #{app.utrNumber}
                            </span>
                            {app.paymentStatus === 'verified' ? (
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded whitespace-nowrap">
                                Paid ₹{app.amountPaid} ✓
                              </span>
                            ) : (
                              <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded whitespace-nowrap">
                                ₹{app.amountPaid} Pending ⏳
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400">Total Fee: ₹{app.totalFee}</div>
                        </td>

                        <td className="px-4 py-4 space-y-1">
                          <div className="text-[#102D24] font-bold text-[11px] flex items-center gap-1">
                            <span>📍</span>
                            <span>{app.localityDeclaration}</span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Ground Rules: <span className="text-emerald-700 font-bold">Fair Play Agreed ✓</span>
                          </div>
                        </td>

                        <td className="px-4 py-4 font-bold text-slate-700">
                          {app.players} Players
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                              app.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : app.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {app.status === 'approved'
                              ? 'Spot Confirmed'
                              : app.status === 'rejected'
                              ? 'Rejected'
                              : 'Pending'}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-right space-x-1.5 whitespace-nowrap">
                          {app.status === 'pending' && (
                            <>
                              <button
                                onClick={() => approveTeam(app.id)}
                                className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-sm active:scale-95 transition-all"
                                title="Verify UTR and Confirm Entry Spot"
                              >
                                Verify UTR & Approve
                              </button>
                              <button
                                onClick={() =>
                                  rejectTeam(
                                    app.id,
                                    'Invalid UTR / Payment Not Received or Incomplete Details'
                                  )
                                }
                                className="bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold px-2.5 py-1.5 rounded-lg text-xs border border-amber-200 active:scale-95 transition-all"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingTeamApp({ ...app })}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold px-2.5 py-1.5 rounded-lg text-xs border border-blue-200 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Delete registration for "${app.teamName}"?`)) return;
                              if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(app.id)) {
                                await supabase.from('tournament_registrations').delete().eq('id', app.id);
                              }
                              setTeamApplications((prev) => prev.filter((item) => item.id !== app.id));
                              setNotificationStatus(`🗑️ Team "${app.teamName}" deleted.`);
                              setTimeout(() => setNotificationStatus(null), 3500);
                            }}
                            className="bg-red-50 hover:bg-red-100 text-red-700 font-bold px-2.5 py-1.5 rounded-lg text-xs border border-red-200 cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. FIXTURES & TOURNAMENT BRACKET */}
          {activeMenu === 'fixtures' && (
            <div className="space-y-6">
              {/* Auto-Fixture Generator from Approved Teams */}
              <div className="bg-gradient-to-br from-[#102D24] to-[#0f382c] text-white rounded-3xl p-6 border border-emerald-800 shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-[#F4B942] text-[#102D24] px-2.5 py-0.5 rounded-full">
                      1-Click Auto Scheduler
                    </span>
                    <h3 className="text-lg font-black mt-1.5">
                      Auto-Generate Fixtures from Approved Teams
                    </h3>
                    <p className="text-xs text-emerald-200">
                      {teamApplications.filter((a) => a.status === 'approved').length} approved teams ready. Default tournament rules ({rulesPreset.oversPerInnings || 12} overs, {rulesPreset.ballType}) auto-apply.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-emerald-200 mb-1">
                      Bracket Format
                    </label>
                    <select
                      value={fixtureGenFormat}
                      onChange={(e) => setFixtureGenFormat(e.target.value as 'knockout' | 'league')}
                      className="w-full px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-700 text-xs font-bold text-white"
                    >
                      <option value="knockout">Knockout Bracket (Adjacent Pairs)</option>
                      <option value="league">Round-Robin League (All Play All)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-emerald-200 mb-1">
                      Default Ground / Venue
                    </label>
                    <input
                      type="text"
                      value={fixtureGenVenue}
                      onChange={(e) => setFixtureGenVenue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-700 text-xs font-bold text-white"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={async () => {
                        const approved = teamApplications.filter((a) => a.status === 'approved');
                        if (approved.length < 2) {
                          setNotificationStatus('⚠️ Need at least 2 approved teams to auto-generate fixtures.');
                          setTimeout(() => setNotificationStatus(null), 4000);
                          return;
                        }
                        const generated: typeof fixtures = [];
                        const baseDate = new Date();
                        if (fixtureGenFormat === 'knockout') {
                          for (let i = 0; i + 1 < approved.length; i += 2) {
                            const d = new Date(baseDate.getTime() + (generated.length + 1) * 86400000);
                            generated.push({
                              id: `fx-auto-${Date.now()}-${i}`,
                              matchNumber: `Match ${fixtures.length + generated.length + 1}`,
                              team1: approved[i].teamName,
                              team2: approved[i + 1].teamName,
                              venue: fixtureGenVenue || 'Main Ground',
                              date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
                              scorer: 'Unassigned',
                              status: 'scheduled',
                            });
                          }
                        } else {
                          for (let i = 0; i < approved.length; i++) {
                            for (let j = i + 1; j < approved.length; j++) {
                              const d = new Date(baseDate.getTime() + (generated.length + 1) * 86400000);
                              generated.push({
                                id: `fx-auto-${Date.now()}-${i}-${j}`,
                                matchNumber: `Match ${fixtures.length + generated.length + 1}`,
                                team1: approved[i].teamName,
                                team2: approved[j].teamName,
                                venue: fixtureGenVenue || 'Main Ground',
                                date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
                                scorer: 'Unassigned',
                                status: 'scheduled',
                              });
                            }
                          }
                        }

                        // Persist auto-generated fixtures to Supabase matches table when configured
                        let savedCount = 0;
                        if (isSupabaseConfigured && supabase) {
                          const activeTournId = myTournaments[0]?.id || 'c1111111-1111-1111-1111-111111111111';
                          const ids = await createFixturesInDb(
                            activeTournId,
                            generated.map((g, idx) => ({
                              matchNumber: fixtures.length + idx + 1,
                              roundName: g.matchNumber,
                              teamAName: g.team1,
                              teamBName: g.team2,
                              venue: g.venue,
                              matchDate: new Date(baseDate.getTime() + (idx + 1) * 86400000).toISOString(),
                              overs: rulesPreset.oversPerInnings || 12,
                              ballType: rulesPreset.ballType || 'green_tennis',
                            }))
                          );
                          ids.forEach((id, idx) => {
                            if (id && generated[idx]) {
                              generated[idx].id = id;
                              savedCount++;
                            }
                          });
                        }

                        setFixtures((prev) => [...prev, ...generated]);
                        setNotificationStatus(
                          savedCount > 0
                            ? `✅ Auto-generated & saved ${savedCount} ${fixtureGenFormat.toUpperCase()} fixtures to Supabase!`
                            : `✅ Auto-generated ${generated.length} ${fixtureGenFormat.toUpperCase()} fixtures from ${approved.length} approved teams!`
                        );
                        setTimeout(() => setNotificationStatus(null), 5000);
                      }}
                      className="w-full bg-[#16A36A] hover:bg-emerald-500 text-white font-black py-2.5 px-4 rounded-xl text-xs shadow active:scale-95 transition-all"
                    >
                      ⚡ Auto-Generate Fixtures ({teamApplications.filter((a) => a.status === 'approved').length} Teams)
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const activeTournId = myTournaments[0]?.id || 'c1111111-1111-1111-1111-111111111111';
                        const standingsRows = await getStandings(activeTournId).catch(() => []);
                        const sourceEntries =
                          standingsRows && standingsRows.length >= 2
                            ? standingsRows.map((s: any) => ({
                                team_id: s.team_id,
                                team_name: s.team_name,
                                points: s.points || 0,
                                net_run_rate: Number(s.net_run_rate || 0),
                                won: s.won || 0,
                              }))
                            : teamApplications
                                .filter((a) => a.status === 'approved')
                                .map((a, idx) => ({
                                  team_id: a.id,
                                  team_name: a.teamName,
                                  points: 0,
                                  net_run_rate: 0,
                                  won: 0,
                                  rank: idx + 1,
                                }));

                        const koFixtures = generateKnockoutFixtures(sourceEntries);
                        if (koFixtures.length === 0) {
                          setNotificationStatus('⚠️ Need at least 2 teams in standings/approved list to generate Knockouts.');
                          setTimeout(() => setNotificationStatus(null), 4000);
                          return;
                        }

                        const baseDate = new Date();
                        const mapped = koFixtures.map((kf, idx) => ({
                          id: `fx-ko-${Date.now()}-${idx}`,
                          matchNumber: kf.round_name,
                          team1: kf.team_a_name,
                          team2: kf.team_b_name,
                          venue: fixtureGenVenue || 'Main Ground',
                          date: new Date(baseDate.getTime() + (idx + 1) * 86400000).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          }),
                          scorer: 'Unassigned',
                          status: 'scheduled',
                        }));

                        if (isSupabaseConfigured && supabase) {
                          const ids = await createFixturesInDb(
                            activeTournId,
                            mapped.map((g, idx) => ({
                              matchNumber: fixtures.length + idx + 1,
                              roundName: g.matchNumber,
                              teamAName: g.team1,
                              teamBName: g.team2,
                              venue: g.venue,
                              matchDate: new Date(baseDate.getTime() + (idx + 1) * 86400000).toISOString(),
                              overs: rulesPreset.oversPerInnings || 12,
                              ballType: rulesPreset.ballType || 'green_tennis',
                            }))
                          );
                          ids.forEach((id, idx) => {
                            if (id && mapped[idx]) mapped[idx].id = id;
                          });
                        }

                        setFixtures((prev) => [...prev, ...mapped]);
                        setNotificationStatus(`🏆 Generated ${mapped.length} Knockout Playoffs (Semi-Finals & Final) from Standings!`);
                        setTimeout(() => setNotificationStatus(null), 5000);
                      }}
                      className="w-full mt-2 bg-amber-400 hover:bg-amber-300 text-[#102D24] font-black py-2 px-4 rounded-xl text-xs shadow active:scale-95 transition-all"
                    >
                      🏆 Generate Semi-Finals &amp; Final from Standings
                    </button>
                  </div>
                </div>
              </div>

              <BulkFixtureImporter
                onImport={async (rows) => {
                  const imported = rows.map((r, i) => ({
                    id: `fx-csv-${Date.now()}-${i}`,
                    matchNumber: `Match ${fixtures.length + i + 1}`,
                    team1: r.team1,
                    team2: r.team2,
                    venue: r.venue,
                    date: r.date,
                    scorer: 'Unassigned',
                    status: 'scheduled',
                  }));
                  if (isSupabaseConfigured && supabase) {
                    const activeTournId = myTournaments[0]?.id || 'c1111111-1111-1111-1111-111111111111';
                    const ids = await createFixturesInDb(
                      activeTournId,
                      imported.map((g, idx) => ({
                        matchNumber: fixtures.length + idx + 1,
                        roundName: g.matchNumber,
                        teamAName: g.team1,
                        teamBName: g.team2,
                        venue: g.venue || 'Main Ground',
                        matchDate: g.date || new Date().toISOString(),
                        overs: rulesPreset.oversPerInnings || 12,
                        ballType: rulesPreset.ballType || 'green_tennis',
                      }))
                    );
                    ids.forEach((id, idx) => {
                      if (id && imported[idx]) imported[idx].id = id;
                    });
                  }
                  setFixtures((prev) => [...prev, ...imported]);
                  setNotificationStatus(`✅ Imported & saved ${imported.length} CSV fixture(s) to Supabase!`);
                  setTimeout(() => setNotificationStatus(null), 4000);
                }}
              />

              {/* Scorer Ground Allocation Box */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-lg font-black text-[#102D24]">Assigned Match Scorers</h3>
                    <p className="text-xs text-slate-500">Ensure each fixture has a certified digital scorer at the ground.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const activeTournId = myTournaments[0]?.id || '11111111-1111-1111-1111-111111111111';
                        const standingsRows = await getStandings(activeTournId).catch(() => []);
                        const teamsForBracket =
                          standingsRows && standingsRows.length >= 2
                            ? standingsRows.map((s: any) => ({
                                team_id: s.team_id,
                                team_name: s.team_name,
                                points: s.points || 0,
                                net_run_rate: s.net_run_rate || 0,
                              }))
                            : [
                                { team_id: 't-1', team_name: 'Group A #1', points: 6, net_run_rate: 1.2 },
                                { team_id: 't-2', team_name: 'Group B #2', points: 4, net_run_rate: 0.8 },
                                { team_id: 't-3', team_name: 'Group B #1', points: 6, net_run_rate: 1.0 },
                                { team_id: 't-4', team_name: 'Group A #2', points: 4, net_run_rate: 0.4 },
                              ];
                        const bracket = generateKnockoutFixtures(teamsForBracket);
                        setFixtures((prev) => [
                          ...prev,
                          ...bracket.map((b, idx) => ({
                            id: `ko-${Date.now()}-${idx}`,
                            matchNumber: b.round_name,
                            team1: b.team_a_name,
                            team2: b.team_b_name,
                            venue: organizerGroundName,
                            date: 'Knockout Day',
                            scorer: 'Unassigned',
                            status: 'scheduled' as const,
                          })),
                        ]);
                        setNotificationStatus(`🏆 Generated ${bracket.length} Knockout Fixtures (Semi-Finals + Final) from Standings!`);
                        setTimeout(() => setNotificationStatus(null), 4000);
                      }}
                      className="bg-amber-500 hover:bg-amber-400 text-[#102D24] text-xs font-black px-3.5 py-2 rounded-xl shadow transition-colors cursor-pointer"
                    >
                      🏆 Auto-Generate Knockouts
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDisputeMatchName(fixtures[0] ? `${fixtures[0].team1} vs ${fixtures[0].team2}` : '');
                        setDisputeModalOpen(true);
                      }}
                      className="bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-xs font-bold px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
                    >
                      ⚠️ Log Fair-Play Incident
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="bg-slate-100 hover:bg-slate-200 text-[#102D24] text-xs font-bold px-4 py-2 rounded-xl border border-slate-300 transition-colors cursor-pointer"
                    >
                      Print A4 Schedule
                    </button>
                    <button
                      onClick={triggerScheduleBroadcast}
                    className="bg-[#102D24] hover:bg-[#16A36A] text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5"
                  >
                    <Mail size={14} />
                    <span>Broadcast Schedule via Email</span>
                  </button>
                    <button
                      type="button"
                      onClick={() => {
                        const captainList = teamApplications
                          .filter((t) => t.status === 'approved' && t.phone)
                          .map((t) => `• ${t.teamName} (${t.manager}: ${t.phone})`)
                          .join('\n');
                        const scheduleLines = fixtures
                          .slice(0, 8)
                          .map((fx) => `${fx.matchNumber}: ${fx.team1} vs ${fx.team2} (${fx.date} • ${fx.venue})`)
                          .join('\n');
                        const msg = encodeURIComponent(
                          `🏏 *${organizerClubName} — Official Captains Schedule Notice*\n\n${scheduleLines || 'Fixtures updated on CricketMitra!'}\n\n${captainList ? `Approved Captains:\n${captainList}\n\n` : ''}Check live scores & rules on CricketMitra!`
                        );
                        window.open(`https://wa.me/?text=${msg}`, '_blank');
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageCircle size={14} />
                      <span>WhatsApp All Captains</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {fixtures.map((fx) => (
                    <div key={fx.id} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#16A36A]">{fx.matchNumber}</span>
                          <span className="text-slate-400">• {fx.date}</span>
                          {fx.status === 'live' ? (
                            <span className="bg-red-600 text-white font-black px-2 py-0.5 rounded text-[10px] animate-pulse">
                              ● LIVE SCORING
                            </span>
                          ) : (
                            <span className="bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded text-[10px] uppercase">
                              {fx.status}
                            </span>
                          )}
                        </div>
                        <h4 className="font-black text-sm text-[#102D24] mt-0.5">{fx.team1} vs {fx.team2}</h4>
                        <div className="text-slate-500">📍 {fx.venue} • Assigned Scorer: <strong className="text-slate-800">{fx.scorer}</strong></div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {fx.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => handleOpenStartMatch(fx)}
                            className="bg-[#16A36A] hover:bg-emerald-600 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow active:scale-95 transition-all"
                          >
                            <Play size={13} className="fill-white" />
                            <span>Start Match</span>
                          </button>
                        )}

                        {fx.status === 'live' && (
                          <>
                            <Link
                              href={`/scorer/${fx.id}`}
                              className="bg-red-600 hover:bg-red-700 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow active:scale-95 transition-all"
                            >
                              <Activity size={13} />
                              <span>Scorer Console →</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                const overlayUrl = `https://cricketmitra.vercel.app/match/${fx.id}/overlay?transparent=1`;
                                navigator.clipboard?.writeText(overlayUrl);
                                setNotificationStatus('📺 YouTube Live Overlay URL copied! Paste into PRISM Live Studio or OBS Browser Source.');
                                setTimeout(() => setNotificationStatus(null), 4000);
                              }}
                              className="bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <span>📺 YouTube Overlay</span>
                            </button>
                          </>
                        )}

                        {fx.status === 'completed' && (
                          <>
                            <Link
                              href={`/match/${fx.id}`}
                              className="bg-[#102D24] hover:bg-[#16A36A] text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow active:scale-95 transition-all"
                            >
                              <Trophy size={13} />
                              <span>View Scorecard →</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => window.open(`/match/${fx.id}`, '_blank')}
                              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3 py-2 rounded-xl text-xs cursor-pointer"
                            >
                              🖨️ Print / PDF
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setQrPosterFixture({
                              id: fx.id,
                              title: `${fx.team1} vs ${fx.team2}`,
                              venue: fx.venue,
                              date: fx.date,
                            })
                          }
                          className="bg-slate-100 hover:bg-slate-200 text-[#102D24] font-bold px-3 py-2 rounded-xl text-xs cursor-pointer"
                          title="Printable QR Poster for Ground Spectators"
                        >
                          📱 QR Poster
                        </button>

                        <select
                          value={fx.scorer}
                          onChange={(e) => assignScorerToFixture(fx.id, e.target.value)}
                          className="px-2.5 py-2 rounded-xl border border-slate-300 font-bold bg-white text-xs text-[#102D24]"
                        >
                          <option value="Unassigned">Assign Official / Scorer...</option>
                          {managedAccounts
                            .filter((a) => a.role === 'scorer' || a.role === 'umpire')
                            .map((sc) => (
                              <option key={sc.id} value={sc.name}>
                                {sc.role === 'umpire' ? 'Umpire' : 'Scorer'}: {sc.name} ({sc.username})
                              </option>
                            ))}
                        </select>

                        {fx.status === 'scheduled' && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                const newDate = window.prompt('Enter new Match Date (e.g. 2026-12-15 or 15 Dec 2026):', fx.date);
                                if (!newDate) return;
                                const newVenue = window.prompt('Enter Ground / Venue:', fx.venue);
                                if (!newVenue) return;
                                setFixtures((prev) =>
                                  prev.map((item) =>
                                    item.id === fx.id ? { ...item, date: newDate.trim(), venue: newVenue.trim() } : item
                                  )
                                );
                                if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(fx.id)) {
                                  await supabase
                                    .from('matches')
                                    .update({ match_date: newDate.trim(), venue: newVenue.trim() })
                                    .eq('id', fx.id);
                                }
                                setNotificationStatus(`📅 Rescheduled ${fx.matchNumber} to ${newDate.trim()} (${newVenue.trim()})`);
                                setTimeout(() => setNotificationStatus(null), 4000);
                              }}
                              className="px-2.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs"
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Delete ${fx.matchNumber} (${fx.team1} vs ${fx.team2})?`)) return;
                                setFixtures((prev) => prev.filter((item) => item.id !== fx.id));
                                if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(fx.id)) {
                                  await supabase.from('matches').delete().eq('id', fx.id);
                                }
                                setNotificationStatus(`🗑️ Deleted fixture ${fx.matchNumber}.`);
                                setTimeout(() => setNotificationStatus(null), 3000);
                              }}
                              className="px-2.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. SCORERS & OFFICIALS MANAGEMENT */}
          {activeMenu === 'scorers' && (
            <div className="space-y-6">
              {/* Header Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      Tournament Host Control
                    </span>
                    <span className="text-xs text-slate-400 font-semibold">
                      {session?.tournamentName || 'Sarotiya Premier League 2026'}
                    </span>
                  </div>
                  <h2 className="text-2xl font-black text-[#102D24]">Official Scorers & Ground Umpires</h2>
                  <p className="text-xs text-slate-500 max-w-2xl">
                    Create unique Login IDs and Passwords for ground scorers and umpires. Scorers can log in from mobile at <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700 font-bold">/login</code> to operate live ball-by-ball scoring.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSavingOfficial(true);
                      fetchRemoteManagedAccounts().then((remote) => {
                        if (remote && remote.length > 0) setManagedAccounts(remote);
                        setIsSavingOfficial(false);
                        setNotificationStatus('Cloud officials synced from Supabase PostgreSQL!');
                        setTimeout(() => setNotificationStatus(null), 3000);
                      });
                    }}
                    className="p-2.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold flex items-center gap-1.5 transition-colors"
                    title="Refresh from cloud database"
                  >
                    <RefreshCw size={14} className={isSavingOfficial ? 'animate-spin' : ''} />
                    <span className="hidden sm:inline">Sync Cloud</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const officials = managedAccounts.filter((a) => (a.role === 'scorer' || a.role === 'umpire') && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com');
                      if (officials.length === 0) {
                        setNotificationStatus('⚠️ No Scorers or Umpires found yet. Create one first.');
                        setTimeout(() => setNotificationStatus(null), 3000);
                        return;
                      }
                      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://cricketmitra.vercel.app';
                      const passText = [
                        '==============================================',
                        `   CRICKETMITRA OFFICIAL GROUND PASSES (${session?.tournamentName || 'Tournament'})`,
                        '==============================================',
                        ...officials.map((o, idx) =>
                          [
                            `#${idx + 1} ${o.role.toUpperCase()} PASS`,
                            `   Name          : ${o.name}`,
                            `   Login ID      : ${o.username}`,
                            `   Assigned Match: ${o.assigned_match || 'Ground Official'}`,
                            `   Portal Login  : ${origin}/login`,
                            '----------------------------------------------',
                          ].join('\n')
                        ),
                      ].join('\n');
                      navigator.clipboard?.writeText(passText);
                      const blob = new Blob([passText], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `CricketMitra-Official-Ground-Passes.txt`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      setNotificationStatus(`🪪 Bulk Ground Passes (${officials.length} Officials) downloaded & copied!`);
                      setTimeout(() => setNotificationStatus(null), 4000);
                    }}
                    className="bg-[#102D24] hover:bg-slate-800 text-white font-bold px-3.5 py-2.5 rounded-2xl text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                  >
                    <span>🪪 Bulk Ground Passes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewOfficialForm({
                        name: '',
                        role: 'scorer',
                        username: '',
                        password: generateStrongPassword(),
                        phone: '',
                        assignedMatch: 'All Tournament Matches',
                        tournamentName: myTournaments[0]?.name || session?.tournamentName || '',
                      });
                      setOfficialCreateError(null);
                      setOfficialCreateSuccess(null);
                      setIsCreatingScorer(true);
                    }}
                    className="bg-[#16A36A] hover:bg-emerald-600 text-white font-black px-4 py-2.5 rounded-2xl text-xs flex items-center gap-2 shadow-md transition-all active:scale-95"
                  >
                    <UserPlus size={16} />
                    <span>+ Create Scorer Login</span>
                  </button>
                </div>
              </div>

              {/* Status alerts */}
              {officialCreateSuccess && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fadeIn">
                  <CheckCircle size={18} className="text-[#16A36A] shrink-0" />
                  <span>{officialCreateSuccess}</span>
                </div>
              )}
              {officialCreateError && (
                <div className="p-4 bg-red-50 border border-red-200 text-red-900 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fadeIn">
                  <AlertCircle size={18} className="text-red-600 shrink-0" />
                  <span>{officialCreateError}</span>
                </div>
              )}

              {/* CREATE OFFICIAL MODAL / FORM CARD */}
              {isCreatingScorer && (
                <div className="bg-gradient-to-br from-emerald-50/70 via-white to-[#F4F7F5] rounded-3xl p-6 border-2 border-[#16A36A]/30 shadow-lg space-y-5 animate-fadeIn">
                  <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[#16A36A] text-white flex items-center justify-center font-bold">
                        <Key size={16} />
                      </div>
                      <div>
                        <h3 className="font-black text-lg text-[#102D24]">Generate Official Login Credentials</h3>
                        <p className="text-[11px] text-slate-500">Provide login credentials for your tournament scorer or umpire</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCreatingScorer(false)}
                      className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <form onSubmit={handleCreateOfficial} className="space-y-4">
                    {/* Role Selection (Ground Scorer only) */}
                    <div>
                      <label className="block text-xs font-black text-[#102D24] mb-1.5">Official Role</label>
                      <div className="p-3 rounded-2xl border bg-[#102D24] text-white border-[#102D24] shadow-sm">
                        <div className="text-xs font-black">Ground Scorer</div>
                        <div className="text-[10px] mt-0.5 text-emerald-300">
                          Live Ball-by-Ball Ground Scoring Official
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Name */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Official Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={newOfficialForm.name}
                          onChange={(e) => handleOfficialNameChange(e.target.value)}
                          placeholder="Enter scorer full name"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16A36A] bg-white font-medium"
                        />
                      </div>

                      {/* Phone Number */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          WhatsApp Mobile Number <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={newOfficialForm.phone}
                          onChange={(e) => setNewOfficialForm((prev) => ({ ...prev, phone: e.target.value }))}
                          placeholder="Enter 10-digit mobile number"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16A36A] bg-white font-medium"
                        />
                      </div>

                      {/* Email ID */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Email ID <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="email"
                            required
                            value={newOfficialForm.username}
                            onChange={(e) => setNewOfficialForm((prev) => ({ ...prev, username: e.target.value.toLowerCase().trim() }))}
                            placeholder="Enter scorer email address"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16A36A] bg-white font-mono font-bold"
                          />
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Used by the official to log in at /login
                        </p>
                      </div>

                      {/* Password */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-slate-700">
                            Password <span className="text-red-500">*</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => setNewOfficialForm((prev) => ({ ...prev, password: generateStrongPassword() }))}
                            className="text-[11px] font-bold text-[#16A36A] hover:underline"
                          >
                            🎲 Generate New
                          </button>
                        </div>
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={newOfficialForm.password}
                            onChange={(e) => setNewOfficialForm((prev) => ({ ...prev, password: e.target.value }))}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16A36A] bg-white font-mono font-bold"
                          />
                        </div>
                      </div>

                      {/* Assigned Match (Live Fixtures & Approved Teams only) */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Fixture</label>
                        <select
                          value={newOfficialForm.assignedMatch}
                          onChange={(e) => setNewOfficialForm((prev) => ({ ...prev, assignedMatch: e.target.value }))}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16A36A] bg-white font-medium"
                        >
                          <option value="All Tournament Matches">All Tournament Matches</option>
                          {fixtures.map((f) => {
                            const label = `${f.matchNumber ? `${f.matchNumber}: ` : ''}${f.team1} vs ${f.team2}`;
                            return (
                              <option key={f.id} value={label}>
                                {label}
                              </option>
                            );
                          })}
                          {teamApplications
                            .filter((a) => a.status === 'approved')
                            .map((a) => (
                              <option key={`approved-${a.id}`} value={`Team: ${a.teamName}`}>
                                Approved Team: {a.teamName}
                              </option>
                            ))}
                        </select>
                        {fixtures.length === 0 && (
                          <p className="text-[10px] text-slate-400 mt-1">
                            Tip: Schedule fixtures in Match Schedule to assign specific matches.
                          </p>
                        )}
                      </div>

                      {/* Tournament Name */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Tournament</label>
                        {myTournaments.length > 0 ? (
                          <select
                            value={newOfficialForm.tournamentName || myTournaments[0]?.name || ''}
                            onChange={(e) => setNewOfficialForm((prev) => ({ ...prev, tournamentName: e.target.value }))}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16A36A] bg-white font-medium"
                          >
                            {myTournaments.map((t) => (
                              <option key={t.id} value={t.name}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            placeholder="Enter tournament name"
                            value={newOfficialForm.tournamentName}
                            onChange={(e) => setNewOfficialForm((prev) => ({ ...prev, tournamentName: e.target.value }))}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16A36A] bg-white font-medium"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setIsCreatingScorer(false)}
                        className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-100 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingOfficial}
                        className="bg-[#102D24] hover:bg-[#16A36A] text-white font-black px-6 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
                      >
                        {isSavingOfficial ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          <Check size={14} />
                        )}
                        <span>Save & Activate Credentials</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* KPI Summary Bar */}
              {(() => {
                const scorerOfficials = managedAccounts.filter((a) => a.role === 'scorer' && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com');
                return (
                  <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Ground Scorers</div>
                  <div className="text-2xl font-black text-emerald-700 mt-0.5">{scorerOfficials.length}</div>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Active Passes</div>
                  <div className="text-2xl font-black text-[#102D24] mt-0.5">
                    {scorerOfficials.filter((a) => a.status === 'active').length}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Assigned Matches</div>
                  <div className="text-2xl font-black text-blue-700 mt-0.5">
                    {scorerOfficials.filter((a) => a.assigned_match && a.assigned_match !== 'Live Scorer').length}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Live Sync</div>
                  <div className="text-xs font-black text-emerald-600 mt-2 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Cloud Connected</span>
                  </div>
                </div>
              </div>

              {/* Officials Cards Grid */}
              <div className="space-y-3">
                <h3 className="text-sm font-black text-[#102D24] uppercase tracking-wider">
                  Active Ground Scorers ({scorerOfficials.length})
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {scorerOfficials.map((acc) => {
                    const isVisible = showPasswordMap[acc.id];
                    const isCopied = copiedAccountId === acc.id;
                    const roleBadgeColor =
                      acc.role === 'umpire'
                        ? 'bg-blue-100 text-blue-800'
                        : acc.role === 'organizer'
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-emerald-100 text-emerald-800';

                    return (
                      <div
                        key={acc.id}
                        className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between space-y-4 hover:border-emerald-300 transition-all"
                      >
                        <div className="space-y-3">
                          {/* Header info */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-[#102D24] font-black text-sm flex items-center justify-center border border-slate-200">
                                {acc.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <h4 className="font-black text-sm text-[#102D24] leading-tight">{acc.name}</h4>
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider inline-block mt-0.5 ${roleBadgeColor}`}>
                                  {acc.role === 'umpire' ? 'Umpire' : acc.role === 'organizer' ? 'Host/Organizer' : 'Scorer'}
                                </span>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              Active
                            </span>
                          </div>

                          {/* Contact & Match info */}
                          <div className="bg-[#F4F7F5] rounded-2xl p-3 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between text-slate-500">
                              <span>Phone:</span>
                              <strong className="text-slate-800 font-mono">{acc.phone || 'N/A'}</strong>
                            </div>
                            <div className="flex items-center justify-between text-slate-500">
                              <span>Assigned:</span>
                              <strong className="text-emerald-700 text-right truncate max-w-[160px]">
                                {acc.assigned_match || 'All Matches'}
                              </strong>
                            </div>
                            {acc.tournament_name && (
                              <div className="flex items-center justify-between text-slate-500 border-t border-slate-200 pt-1 text-[11px]">
                                <span>Event:</span>
                                <span className="font-semibold text-slate-700 truncate max-w-[160px]">{acc.tournament_name}</span>
                              </div>
                            )}
                          </div>

                          {/* Credentials Box */}
                          <div className="p-3 bg-emerald-950 text-white rounded-2xl space-y-2 text-xs">
                            <div className="text-[10px] font-black uppercase text-amber-300 tracking-wider flex items-center justify-between">
                              <span>Login Credentials</span>
                              <span className="text-[9px] text-emerald-400">Portal: /login</span>
                            </div>

                            <div className="flex items-center justify-between font-mono bg-emerald-900/60 px-2.5 py-1.5 rounded-xl text-[11px]">
                              <span className="text-emerald-200">ID:</span>
                              <strong className="text-white select-all">{acc.username}</strong>
                            </div>

                            <div className="flex items-center justify-between font-mono bg-emerald-900/60 px-2.5 py-1.5 rounded-xl text-[11px] gap-2">
                              <span className="text-emerald-200 shrink-0">Pass:</span>
                              {acc.password?.startsWith('sha256:') ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-emerald-300 text-[10px] font-sans font-bold">Encrypted</span>
                                  <button
                                    type="button"
                                    onClick={() => handleResetOfficialPassword(acc)}
                                    className="bg-amber-400 hover:bg-amber-300 text-[#102D24] font-sans font-black px-2 py-0.5 rounded text-[10px] cursor-pointer whitespace-nowrap"
                                  >
                                    Reset Pass
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 min-w-0">
                                  <strong className="text-amber-300 select-all truncate">
                                    {isVisible ? acc.password : '••••••••'}
                                  </strong>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShowPasswordMap((prev) => ({
                                        ...prev,
                                        [acc.id]: !prev[acc.id],
                                      }))
                                    }
                                    className="text-emerald-400 hover:text-white p-0.5 shrink-0"
                                    title={isVisible ? 'Hide Password' : 'Show Password'}
                                  >
                                    {isVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => handleShareWhatsApp(acc)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-2.5 rounded-xl text-xs flex items-center justify-center gap-1 shadow-sm transition-colors"
                              title="Send credentials to official via WhatsApp"
                            >
                              <MessageCircle size={13} />
                              <span>WhatsApp</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEmailCredentials(acc)}
                              className="bg-[#102D24] hover:bg-emerald-900 text-white font-bold py-2 px-2.5 rounded-xl text-xs flex items-center justify-center gap-1 shadow-sm transition-colors"
                              title="Email credentials directly via Script.new"
                            >
                              <Mail size={13} />
                              <span>Email</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyCredentials(acc)}
                              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2 px-2.5 rounded-xl text-xs flex items-center justify-center gap-1 transition-colors"
                            >
                              {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                              <span>{isCopied ? 'Copied!' : 'Copy'}</span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            {acc.role === 'scorer' && (
                              <Link
                                href="/dashboard/scorer"
                                className="text-[11px] font-bold text-emerald-700 hover:underline flex items-center gap-1"
                              >
                                <span>Preview Console</span>
                                <ArrowRight size={12} />
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteOfficial(acc.id, acc.name)}
                              className="text-[11px] font-bold text-red-500 hover:text-red-700 ml-auto flex items-center gap-1 transition-colors"
                            >
                              <Trash2 size={12} />
                              <span>Revoke Access</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Instructions Guide Card */}
              <div className="bg-[#102D24] text-white rounded-3xl p-6 border border-emerald-800 shadow-md space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={20} className="text-[#16A36A]" />
                  <h3 className="font-black text-base text-white">How Official Login Works on CricketMitra</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs pt-1">
                  <div className="bg-emerald-950/60 p-4 rounded-2xl border border-emerald-800/60 space-y-1">
                    <div className="font-black text-amber-300">1. Organizer Generates ID</div>
                    <p className="text-emerald-200 text-[11px]">
                      The tournament host creates a unique Scorer or Umpire username and password above.
                    </p>
                  </div>
                  <div className="bg-emerald-950/60 p-4 rounded-2xl border border-emerald-800/60 space-y-1">
                    <div className="font-black text-amber-300">2. Share on WhatsApp</div>
                    <p className="text-emerald-200 text-[11px]">
                      Click &quot;WhatsApp&quot; on any official&apos;s card to deliver their credentials directly to their phone.
                    </p>
                  </div>
                  <div className="bg-emerald-950/60 p-4 rounded-2xl border border-emerald-800/60 space-y-1">
                    <div className="font-black text-amber-300">3. Scorer Logs In</div>
                    <p className="text-emerald-200 text-[11px]">
                      The scorer navigates to <code className="bg-emerald-900 px-1 py-0.5 rounded text-amber-200">/login</code> on mobile and enters their ID & Password.
                    </p>
                  </div>
                  <div className="bg-emerald-950/60 p-4 rounded-2xl border border-emerald-800/60 space-y-1">
                    <div className="font-black text-amber-300">4. Live Ground Scoring</div>
                    <p className="text-emerald-200 text-[11px]">
                      They are immediately routed to the live match console with offline SQLite caching enabled.
                    </p>
                  </div>
                </div>
              </div>
              </>
              );
              })()}
            </div>
          )}

          {/* 6. RULES & MATCH PRESETS */}
          {activeMenu === 'rules' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-xl font-black text-[#102D24]">Tournament Rules & Match Formats</h2>
                  <p className="text-xs text-slate-500">
                    Configure local tennis, tape-ball, or leather match presets for fair and dispute-free play.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[6, 8, 10, 12, 15, 20, 50].map((ov) => (
                    <button
                      key={ov}
                      type="button"
                      onClick={() => {
                        setRulesPreset({
                          ...rulesPreset,
                          oversPerInnings: ov,
                          maxOversPerBowler: Math.max(1, Math.ceil(ov / 5)),
                          powerplayOvers: Math.max(1, Math.floor(ov * 0.3)),
                        });
                        setNotificationStatus(`${ov}-Over format selected!`);
                        setTimeout(() => setNotificationStatus(null), 2500);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        rulesPreset.oversPerInnings === ov
                          ? 'bg-[#102D24] text-[#F4B942] border-[#102D24]'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {ov} Ov
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
                {/* Ball Type */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="font-bold text-slate-700 block">Match Ball Category</label>
                  <select
                    value={rulesPreset.ballType}
                    onChange={(e) => setRulesPreset({ ...rulesPreset, ballType: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white text-slate-900"
                  >
                    <option value="green_tennis">Green Heavy Tennis</option>
                    <option value="red_tennis">Red Tennis</option>
                    <option value="leather">Official Red/White Leather Ball</option>
                  </select>
                  <p className="text-[11px] text-slate-500">Determines bounce dynamics and field boundary limits.</p>
                </div>

                {/* Overs Per Innings (Full Custom Control) */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="font-bold text-slate-700 block">Overs Per Innings (Any Custom Overs)</label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={rulesPreset.oversPerInnings}
                    onChange={(e) => {
                      const overs = Math.max(1, Math.min(90, Number(e.target.value) || 1));
                      setRulesPreset({
                        ...rulesPreset,
                        oversPerInnings: overs,
                        maxOversPerBowler: Math.max(1, Math.ceil(overs / 5)),
                        powerplayOvers: Math.max(1, Math.floor(overs * 0.3)),
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white text-slate-900"
                  />
                  <p className="text-[11px] text-slate-500">Enter any overs (e.g. 5, 6, 8, 10, 12, 16, 20, 50).</p>
                </div>

                {/* Bowler Quota */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="font-bold text-slate-700 block">Max Overs Per Bowler</label>
                  <input
                    type="number"
                    min={1}
                    max={rulesPreset.oversPerInnings}
                    value={rulesPreset.maxOversPerBowler}
                    onChange={(e) => setRulesPreset({ ...rulesPreset, maxOversPerBowler: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white text-slate-900"
                  />
                  <p className="text-[11px] text-slate-500">Prevents single bowler dominance.</p>
                </div>

                {/* Powerplay Overs */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="font-bold text-slate-700 block">Powerplay Overs (Mandatory)</label>
                  <input
                    type="number"
                    min={1}
                    max={Math.floor(rulesPreset.oversPerInnings / 2)}
                    value={rulesPreset.powerplayOvers}
                    onChange={(e) => setRulesPreset({ ...rulesPreset, powerplayOvers: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white text-slate-900"
                  />
                  <p className="text-[11px] text-slate-500">Only 2 fielders allowed outside 30-yard circle.</p>
                </div>

                {/* Free Hit & Extras Toggle */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="font-bold text-slate-700 block">Free Hit on Foot/Height No-Ball</label>
                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rulesPreset.freeHitOnNoBall}
                        onChange={(e) => setRulesPreset({ ...rulesPreset, freeHitOnNoBall: e.target.checked })}
                        className="w-4 h-4 text-emerald-600 rounded"
                      />
                      <span>Active</span>
                    </label>
                    <label className="flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rulesPreset.superOver}
                        onChange={(e) => setRulesPreset({ ...rulesPreset, superOver: e.target.checked })}
                        className="w-4 h-4 text-emerald-600 rounded"
                      />
                      <span>Super Over on Tie</span>
                    </label>
                  </div>
                </div>

                {/* Box Boundary & Last Man Batting */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="font-bold text-slate-700 block">Local Ground Constraints</label>
                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rulesPreset.boxBoundaryRule}
                        onChange={(e) => setRulesPreset({ ...rulesPreset, boxBoundaryRule: e.target.checked })}
                        className="w-4 h-4 text-emerald-600 rounded"
                      />
                      <span>Box Boundary (School Ground)</span>
                    </label>
                  </div>
                  <p className="text-[11px] text-slate-500">Direct hit to wall counts as 1 or 2 runs based on agreement.</p>
                </div>
              </div>

              {/* System-Enforced Governance & Entry Rules (All in One Place) */}
              <div className="p-5 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-4">
                <div>
                  <h3 className="text-sm font-black text-[#102D24]">System-Enforced Governance &amp; Registration Rules</h3>
                  <p className="text-[11px] text-slate-500">
                    Manage all tournament entry, re-entry, fair-play, and approval rules from one place.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-[#102D24]">1. Defeated Team Re-Entry Allowed?</span>
                      <select
                        value={allowReentrySetting ? 'yes' : 'no'}
                        onChange={(e) => setAllowReentrySetting(e.target.value === 'yes')}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-xs"
                      >
                        <option value="no">No (Strict Knockout)</option>
                        <option value="yes">Yes (Re-Entry Allowed)</option>
                      </select>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      अगर &apos;No&apos; है तो हारने के बाद कोई भी टीम दोबारा रजिस्टर नहीं कर पाएगी।
                    </p>
                  </div>

                  <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-[#102D24]">2. Multi-Team Player Rule</span>
                      <select
                        value={allowMultiTeamPlayerSetting ? 'yes' : 'no'}
                        onChange={(e) => setAllowMultiTeamPlayerSetting(e.target.value === 'yes')}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-xs"
                      >
                        <option value="no">Disallow (1 Player = 1 Team)</option>
                        <option value="yes">Allow Multiple Teams</option>
                      </select>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Disallow होने पर एक खिलाड़ी एक ही टूर्नामेंट में 2 टीमों से नहीं खेल सकता।
                    </p>
                  </div>

                  <label className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <div className="font-black text-[#102D24]">Auto-Approve Team Registrations</div>
                      <div className="text-[11px] text-slate-500">Skip manual UTR approval if enabled</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoApproveTeams}
                      onChange={(e) => setAutoApproveTeams(e.target.checked)}
                      className="w-4 h-4 text-[#16A36A] rounded"
                    />
                  </label>

                  <label className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <div className="font-black text-[#102D24]">Allow Ground Cash Payment</div>
                      <div className="text-[11px] text-slate-500">Teams can pay remaining balance at toss</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={allowGroundCash}
                      onChange={(e) => setAllowGroundCash(e.target.checked)}
                      className="w-4 h-4 text-[#16A36A] rounded"
                    />
                  </label>
                </div>
              </div>

              {/* Full Tournament Ground Rules Checklist (All 14 Bilingual Rules) */}
              <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-[#102D24]">
                      All Ground &amp; Match Rules ({selectedDashboardRuleIds.length} active)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Tick or untick any rule (English + Hindi) and click Save All Rules to apply immediately.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDashboardRuleIds(DASHBOARD_RULES_CATALOG.map((r) => r.id))}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-emerald-700 text-xs font-bold cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDashboardRuleIds(DASHBOARD_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id))}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                    >
                      Reset Default
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const picked = DASHBOARD_RULES_CATALOG.filter((r) => selectedDashboardRuleIds.includes(r.id));
                        const enRules = picked.map((r, i) => `${i + 1}. ${r.en}`);
                        const hiRules = picked.map((r, i) => `${i + 1}. ${r.hi}`);
                        const activeTourn = myTournaments[0];
                        if (activeTourn && isSupabaseConfigured && supabase) {
                          await supabase
                            .from('tournaments')
                            .update({
                              overs: rulesPreset.oversPerInnings,
                              ball_type: rulesPreset.ballType,
                              rules: enRules,
                              prize_details: {
                                allow_team_reentry: allowReentrySetting,
                                allow_multi_team_player: allowMultiTeamPlayerSetting,
                                max_overs_per_bowler: rulesPreset.maxOversPerBowler,
                                last_man_batting: rulesPreset.lastManBatting,
                                super_over_on_tie: rulesPreset.superOver,
                                free_hit_rule: rulesPreset.freeHitOnNoBall,
                                rules_hindi: hiRules,
                              },
                              updated_at: new Date().toISOString(),
                            })
                            .eq('id', activeTourn.id);
                        }
                        if (typeof window !== 'undefined') {
                          localStorage.setItem(
                            'cricketmitra_organizer_settings',
                            JSON.stringify({
                              clubName: organizerClubName,
                              groundName: organizerGroundName,
                              contactPhone: organizerContactPhone,
                              contactEmail: organizerContactEmail,
                              upiId: organizerUpiId,
                              upiName: organizerUpiName,
                              autoApproveTeams,
                              allowReentrySetting,
                              allowMultiTeamPlayerSetting,
                              allowGroundCash,
                              selectedDashboardRuleIds,
                            })
                          );
                        }
                        setNotificationStatus('All tournament rules & governance settings saved!');
                        setTimeout(() => setNotificationStatus(null), 3000);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#16A36A] text-white text-xs font-black cursor-pointer"
                    >
                      Save All Rules
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {DASHBOARD_RULES_CATALOG.map((rule, idx) => {
                    const checked = selectedDashboardRuleIds.includes(rule.id);
                    return (
                      <label
                        key={rule.id}
                        className={`flex items-start gap-2.5 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-white border-emerald-300 text-[#102D24]'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedDashboardRuleIds((prev) =>
                              checked ? prev.filter((id) => id !== rule.id) : [...prev, rule.id]
                            )
                          }
                          className="mt-0.5 w-4 h-4 rounded text-[#16A36A] focus:ring-[#16A36A]"
                        />
                        <div className="flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-black leading-snug">
                              {idx + 1}. {rule.en}
                            </span>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black ${
                                checked ? 'bg-[#16A36A] text-white' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {checked ? 'Yes' : 'No'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-snug">{rule.hi}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 7. BUDGET & LEDGER */}
          {activeMenu === 'budget' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-xl font-black text-[#102D24]">Tournament Cash & Expense Ledger</h2>
                  <p className="text-xs text-slate-500">
                    Transparent financial bookkeeping for entry fees, sponsor funds, ground logistics, and prize payouts.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const rows = [
                        ['Type', 'Title / Team', 'Category / Status', 'Amount (INR)'],
                        ...teamApplications.map((a) => [
                          'Team Entry',
                          a.teamName,
                          a.status.toUpperCase(),
                          String(a.amountPaid || 0),
                        ]),
                        ...sponsorList.map((s) => ['Sponsor', s.sponsor, s.tier || 'Confirmed', String(s.amount || 0)]),
                        ...expensesList.map((e) => ['Expense', e.title, e.category, `-${e.amount || 0}`]),
                      ];
                      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = `cricket-mitra-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
                      link.click();
                      URL.revokeObjectURL(url);
                      setNotificationStatus('Ledger CSV downloaded!');
                      setTimeout(() => setNotificationStatus(null), 3000);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Export CSV Statement
                  </button>
                </div>
              </div>

              {/* Live Entry Fee Collection Summary from Registered Teams */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#102D24] to-[#0f382c] text-white grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 block">
                    Live Team Entry Collections
                  </span>
                  <div className="text-xl font-black text-[#F4B942]">
                    ₹{teamApplications.filter((a) => a.status === 'approved').reduce((sum, a) => sum + (a.amountPaid || 0), 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-emerald-200">
                    {teamApplications.filter((a) => a.status === 'approved').length} Approved Teams Verified
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 block">
                    Pending Advance / UTR Check
                  </span>
                  <div className="text-xl font-black text-white">
                    ₹{teamApplications.filter((a) => a.status === 'pending').reduce((sum, a) => sum + (a.amountPaid || 0), 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-emerald-200">
                    {teamApplications.filter((a) => a.status === 'pending').length} Applications Awaiting Approval
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 block">
                    Expected Remaining Balance
                  </span>
                  <div className="text-xl font-black text-emerald-300">
                    ₹{teamApplications.filter((a) => a.status !== 'rejected').reduce((sum, a) => sum + Math.max(0, (a.totalFee || 0) - (a.amountPaid || 0)), 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-emerald-200">
                    Collectible at Toss / Match Day
                  </span>
                </div>
              </div>

              {/* Financial Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">Entry Fees Collected</span>
                  <div className="text-2xl font-black text-[#16A36A] mt-1">
                    ₹{teamApplications.filter(a => a.status === 'approved').reduce((a, c) => a + (c.amountPaid || 0), 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-emerald-700 font-semibold">
                    {teamApplications.filter(a => a.status === 'approved').length} of {teamApplications.length} teams approved
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-950">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">Sponsor Inflows</span>
                  <div className="text-2xl font-black text-blue-700 mt-1">
                    ₹{sponsorList.reduce((a, c) => a + c.amount, 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-blue-700 font-semibold">{sponsorList.length} local sponsors</span>
                </div>

                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-950">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 block">Total Expenses</span>
                  <div className="text-2xl font-black text-red-600 mt-1">
                    ₹{expensesList.reduce((a, c) => a + c.amount, 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-red-700 font-semibold">{expensesList.length} expense line items</span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-emerald-500/30 text-white">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">Net Surplus in Hand</span>
                  <div className="text-2xl font-black text-emerald-300 mt-1">
                    ₹{(
                      teamApplications.filter(a => a.status === 'approved').reduce((a, c) => a + (c.amountPaid || 0), 0) +
                      sponsorList.reduce((a, c) => a + c.amount, 0) -
                      expensesList.reduce((a, c) => a + c.amount, 0)
                    ).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-slate-300 font-semibold">Allocated for Champion Prizes</span>
                </div>
              </div>

              {/* Two Column Breakdown: Entry Fees & Expenses */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                {/* Team Entry Fee Ledger */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center justify-between">
                    <span>Team Entry Fee Ledger (Live)</span>
                    <span className="text-xs text-amber-600 font-semibold">
                      ₹{teamApplications.filter(a => a.status === 'pending').reduce((a, c) => a + (c.amountPaid || 0), 0).toLocaleString('en-IN')} Pending
                    </span>
                  </h3>
                  <div className="space-y-2">
                    {teamApplications.length === 0 ? (
                      <div className="p-4 rounded-xl bg-white border border-dashed border-slate-300 text-center text-slate-500">
                        No team registrations recorded yet.
                      </div>
                    ) : (
                      teamApplications.map((app) => (
                        <div key={app.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900 block">{app.teamName}</span>
                            <span className="text-[11px] text-slate-500">
                              Captain: {app.manager} • UTR: {app.utrNumber || 'N/A'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-800">
                              ₹{(app.amountPaid || 0).toLocaleString('en-IN')}/₹{(app.totalFee || 0).toLocaleString('en-IN')}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              app.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : app.status === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-800'
                            }`}>
                              {app.status}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Tournament Expenses List */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center justify-between">
                    <span>Tournament Expenses Breakdown</span>
                    <button
                      type="button"
                      onClick={() => {
                        const title = window.prompt('Expense description (e.g., Tennis Balls, Umpire Fee):');
                        if (!title || !title.trim()) return;
                        const amountStr = window.prompt('Amount in INR (numbers only):');
                        const amount = Number(amountStr);
                        if (!amount || isNaN(amount) || amount <= 0) return;
                        setExpensesList((prev) => [
                          ...prev,
                          { id: `exp_${Date.now()}`, title: title.trim(), amount, category: 'Ground Expense' },
                        ]);
                        setNotificationStatus(`Added expense: ${title.trim()} (₹${amount})`);
                        setTimeout(() => setNotificationStatus(null), 3000);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#102D24] text-white text-[11px] font-bold cursor-pointer"
                    >
                      + Add Expense
                    </button>
                  </h3>
                  <div className="space-y-2">
                    {expensesList.length === 0 ? (
                      <div className="p-4 rounded-xl bg-white border border-dashed border-slate-300 text-center text-slate-500">
                        No expenses added yet. Click &ldquo;+ Add Expense&rdquo; to log ground costs.
                      </div>
                    ) : (
                      expensesList.map((expense) => (
                        <div key={expense.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900 block">{expense.title}</span>
                            <span className="text-[10px] text-slate-500 uppercase">{expense.category}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-red-600">-₹{expense.amount.toLocaleString('en-IN')}</span>
                            <button
                              type="button"
                              onClick={() => setExpensesList((prev) => prev.filter((item) => item.id !== expense.id))}
                              className="text-[10px] text-slate-400 hover:text-red-600 font-bold cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AUCTION TAB */}
          {activeMenu === 'auction' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600">
                    <Gavel className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-[#102D24]">Live IPL-Style Player Auction Stage</h2>
                    <p className="text-xs text-slate-500">
                      Live bidding podium, team purse allocations, and real-time squad acquisitions.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setAuctionModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow active:scale-95 flex items-center gap-2"
                >
                  <Gavel size={14} />
                  <span>Launch Live Auction Stage</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Participating Clubs</span>
                  <div className="text-2xl font-black text-[#102D24]">4 Clubs</div>
                  <span className="text-slate-500 text-[11px]">₹50,000 purse per team</span>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Registered Auction Pool</span>
                  <div className="text-2xl font-black text-[#16A36A]">48 Players</div>
                  <span className="text-slate-500 text-[11px]">Base price from ₹1,000</span>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Auction Status</span>
                  <div className="text-2xl font-black text-amber-600">Ready to Bid</div>
                  <span className="text-slate-500 text-[11px]">Stage online & synchronized</span>
                </div>
              </div>
            </div>
          )}

          {/* SPONSORS TAB */}
          {activeMenu === 'sponsors' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-[#102D24]">Local Business Sponsor Kit & Certificates</h2>
                    <p className="text-xs text-slate-500">
                      Generate official sponsorship proposals for local market shops and frameable certificates of honor.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSponsorModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white font-bold text-xs transition-all shadow flex items-center gap-2"
                >
                  <Award size={14} />
                  <span>Open Sponsor Proposal Kit</span>
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between">
                <div>
                  <span className="font-bold text-sm block">Mahagama & Sarotiya Market Sponsorship Outreach</span>
                  <p className="text-slate-600 mt-0.5">Title Partner (₹25k), Powered-By (₹15k), and Match Ball (₹5k) templates ready for instant export.</p>
                </div>
              </div>
            </div>
          )}

          {/* DLS TAB */}
          {activeMenu === 'dls' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600">
                    <CloudRain className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-[#102D24]">Rain DLS Revised Target Calculator</h2>
                    <p className="text-xs text-slate-500">
                      Mathematically accurate, dispute-free revised target calculations for rain-interrupted matches.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setRainDlsModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-all shadow flex items-center gap-2"
                >
                  <CloudRain size={14} />
                  <span>Calculate Revised Target</span>
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex items-center justify-between">
                <div>
                  <span className="font-bold text-sm block">Standard T10/T16/T20 Rain Curtailment Algorithm</span>
                  <p className="text-slate-600 mt-0.5">Calculates required targets for both between-innings curtailment and mid-chase stoppages.</p>
                </div>
              </div>
            </div>
          )}

          {/* 8. AI PRESS & UMPIRE BOT */}
          {activeMenu === 'ai_tools' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-[#102D24]">AI Match Press & Umpire Assistant Suite</h2>
                    <p className="text-xs text-slate-500">
                      Automated press release writer for Hindi/English newspapers and instant rulebook dispute assistant.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                {/* Press Release Card */}
                <div className="p-5 rounded-2xl bg-purple-50/60 border border-purple-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-sm text-purple-950">AI Newspaper Press Release Generator</span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-200 text-purple-900 font-bold text-[10px]">
                      Hindi & English
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Instantly draft publication-ready press releases for local dailies (Dainik Jagran, Prabhat Khabar, Hindustan) with official match quotes and top performer highlights.
                  </p>
                  <button
                    onClick={() => setAiReportModalOpen(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-all shadow active:scale-95"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Launch AI Press Release Writer</span>
                  </button>
                </div>

                {/* Umpire Assistant Card */}
                <div className="p-5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-sm text-blue-950">Umpire Mitra Rulebook AI</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-200 text-blue-900 font-bold text-[10px]">
                      Dispute Resolver
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Resolve heated ground disagreements on bowler quotas, school box boundary rules, no-ball free hits, or super overs in seconds with official citations.
                  </p>
                  <button
                    onClick={() => setAiUmpireModalOpen(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all shadow active:scale-95"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Open Umpire Mitra Assistant</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 9. WHATSAPP & ALERTS HUB */}
          {activeMenu === 'whatsapp' && (
            <HostWhatsAppManager
              tournamentName={session?.tournamentName || 'Sarotiya Premier League 2026'}
              hostName={session?.name || 'Tournament Host'}
              hostPhone={session?.phone || '+91 98765 43210'}
              organizerClub={session?.tournamentName || 'Sarotiya Youth Club'}
              slug="spl-2026"
            />
          )}

          {/* 9. COMPREHENSIVE ORGANIZER SETTINGS */}
          {activeMenu === 'settings' && (
            <div className="space-y-6">
              {/* Organizer Utility Tools Quick Shortcuts */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
                <h3 className="text-sm font-black text-[#102D24] uppercase tracking-wider">
                  Organizer Utility Tools (1-Click Launch)
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  {[
                    { id: 'whatsapp', label: '📲 WhatsApp QR & Alerts' },
                    { id: 'dls', label: '🌧️ Rain DLS Calculator' },
                    { id: 'toss_room', label: '🪙 3D Ground Toss' },
                    { id: 'sponsors', label: '🤝 Sponsor Deck' },
                    { id: 'prize_kit', label: '🏆 Prize Kit & Honors' },
                    { id: 'auction', label: '🔨 Player Auction' },
                    { id: 'ai_tools', label: '✨ AI Match Tools' },
                  ].map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActiveMenu(tool.id as any)}
                      className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 font-bold text-[#102D24] transition-colors cursor-pointer"
                    >
                      {tool.label}
                    </button>
                  ))}
                </div>
              </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Tournament Organizer Settings</h2>
                  <p className="text-xs text-slate-500">
                    Configure official club contacts, default match rules, payment settlement, and tournament governance policies.
                  </p>
                </div>
                {settingsSuccessNotice && (
                  <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-emerald-700" />
                    <span>Organizer Settings Saved!</span>
                  </span>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSettingsSuccessNotice(true);
                  setTimeout(() => setSettingsSuccessNotice(false), 3000);
                }}
                className="space-y-6 text-xs"
              >
                {/* 1. Club & Venue Profile */}
                <div className="space-y-3">
                  <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 size={16} className="text-[#16A36A]" />
                    <span>Club Identity & Home Grounds</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Club / Association Name</label>
                      <input
                        type="text"
                        value={organizerClubName}
                        onChange={(e) => setOrganizerClubName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Registered Home Ground / Venue</label>
                      <input
                        type="text"
                        value={organizerGroundName}
                        onChange={(e) => setOrganizerGroundName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Organizer Official WhatsApp Mobile</label>
                      <input
                        type="tel"
                        value={organizerContactPhone}
                        onChange={(e) => setOrganizerContactPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                      <p className="text-[10px] text-slate-400 mt-0.5">Used for captain notices and Baileys QR alerts.</p>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Official Contact Email</label>
                      <input
                        type="email"
                        value={organizerContactEmail}
                        onChange={(e) => setOrganizerContactEmail(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Tournament Governance Rules Defaults */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck size={16} className="text-amber-600" />
                    <span>Governance Rules & System Enforcement</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-[#F4F7F5] p-3.5 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">Auto-Approve Teams</div>
                        <div className="text-[10px] text-slate-400">Accept entries automatically</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={autoApproveTeams}
                        onChange={(e) => setAutoApproveTeams(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>

                    <div className="bg-[#F4F7F5] p-3.5 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">Allow Team Re-Entry</div>
                        <div className="text-[10px] text-slate-400">Eliminated teams wildcard entry</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={allowReentrySetting}
                        onChange={(e) => setAllowReentrySetting(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>

                    <div className="bg-[#F4F7F5] p-3.5 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">Multi-Team Player Rule</div>
                        <div className="text-[10px] text-slate-400">Single player in multiple teams</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={allowMultiTeamPlayerSetting}
                        onChange={(e) => setAllowMultiTeamPlayerSetting(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. UPI Settlement & Entry Fee Collection */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                    <CreditCard size={16} className="text-purple-600" />
                    <span>UPI Settlement & Entry Fee Collection</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Organizer UPI ID</label>
                      <input
                        type="text"
                        value={organizerUpiId}
                        onChange={(e) => setOrganizerUpiId(e.target.value)}
                        placeholder="e.g. cricketclub@upi"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Payee / Account Name</label>
                      <input
                        type="text"
                        value={organizerUpiName}
                        onChange={(e) => setOrganizerUpiName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div className="bg-[#F4F7F5] p-3 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">Allow Ground Cash</div>
                        <div className="text-[10px] text-slate-400">Teams can settle fee on ground</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={allowGroundCash}
                        onChange={(e) => setAllowGroundCash(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    className="bg-[#102D24] hover:bg-emerald-900 text-white font-black px-6 py-2.5 rounded-xl text-xs shadow active:scale-95 transition-all cursor-pointer"
                  >
                    Save Organizer Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const backup = {
                        clubName: organizerClubName,
                        ground: organizerGroundName,
                        contact: organizerContactPhone,
                        tournaments: myTournaments,
                        exportedAt: new Date().toISOString(),
                      };
                      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backup, null, 2));
                      const downloadAnchor = document.createElement('a');
                      downloadAnchor.setAttribute('href', dataStr);
                      downloadAnchor.setAttribute('download', `${organizerClubName.replace(/\s+/g, '_')}_tournaments.json`);
                      document.body.appendChild(downloadAnchor);
                      downloadAnchor.click();
                      downloadAnchor.remove();
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Export Tournament Records (JSON)
                  </button>
                </div>
              </form>
            </div>

            {/* Account Security: Change Password */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-black text-[#102D24]">Account Security: Change Password</h3>
                <p className="text-xs text-slate-500">
                  Update your password for <span className="font-mono font-bold text-[#102D24]">{session?.email || session?.loginId}</span> without logging out.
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

          {/* 10. PRIZE CEREMONY & DREAM XI */}
          {activeMenu === 'prize_kit' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-xl font-black text-[#102D24]">Tournament Honors, Dream XI & Giant Cheque Kit</h2>
                  <p className="text-xs text-slate-500">Generate official tournament Dream Playing XI and giant dummy cheques for presentation stage.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrizeKitModalOpen(true)}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow active:scale-95 transition-all self-start sm:self-auto"
                >
                  <Award size={16} />
                  <span>Open Dream XI & Prize Cheque Kit</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 space-y-3">
                  <span className="text-2xl">🏆</span>
                  <h3 className="font-black text-sm text-emerald-950">Official Dream Playing XI</h3>
                  <p className="text-xs text-slate-600">
                    Mathematically picks the best 11 players of the tournament (Top Batsmen, All-rounders, Wicketkeeper, Bowlers, Purple & Orange Cap holders).
                  </p>
                  <button
                    type="button"
                    onClick={() => setPrizeKitModalOpen(true)}
                    className="text-xs font-bold text-emerald-800 underline flex items-center gap-1"
                  >
                    View Dream XI Squad & Print Poster →
                  </button>
                </div>

                <div className="p-5 rounded-2xl border-2 border-amber-200 bg-amber-50/50 space-y-3">
                  <span className="text-2xl">💳</span>
                  <h3 className="font-black text-sm text-amber-950">Giant Stage Presentation Cheque</h3>
                  <p className="text-xs text-slate-600">
                    A4 and landscape printable bank cheque with tournament header, President signature, prize amount (e.g. ₹21,000/-), and payee team name.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPrizeKitModalOpen(true)}
                    className="text-xs font-bold text-amber-900 underline flex items-center gap-1"
                  >
                    Customize & Print Dummy Cheque →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 11. GROUND COIN TOSS ROOM */}
          {activeMenu === 'toss_room' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-xl font-black text-[#102D24]">Ground Digital Coin Toss Room</h2>
                  <p className="text-xs text-slate-500">Conduct fair pre-match coin flips in front of both team captains and umpires.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTossModalOpen(true)}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-black px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow active:scale-95 transition-all self-start sm:self-auto"
                >
                  <Coins size={16} />
                  <span>Launch 3D Coin Toss Arena</span>
                </button>
              </div>

              <div className="p-6 bg-gradient-to-br from-slate-900 to-[#102D24] text-white rounded-2xl text-center space-y-3">
                <span className="text-4xl block">🪙</span>
                <h3 className="text-lg font-black text-amber-300">Official Ground Coin Toss</h3>
                <p className="text-xs text-emerald-200 max-w-md mx-auto">
                  Fair randomized coin toss with animated 3D spin, Heads/Tails selection, Bat/Bowl decision, and instant WhatsApp match day broadcast copy.
                </p>
                <button
                  type="button"
                  onClick={() => setTossModalOpen(true)}
                  className="mt-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-6 py-2.5 rounded-xl shadow active:scale-95 transition-all inline-flex items-center gap-2"
                >
                  <Coins size={15} />
                  <span>Spin Coin for Match 7 (SSK vs Godda)</span>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Spectator QR Poster Modal */}
      {qrPosterFixture && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl border-2 border-[#102D24]">
            <div className="text-[11px] font-black uppercase tracking-widest text-[#16A36A]">
              Scan For Live Match Scorecard
            </div>
            <h3 className="text-xl font-black text-[#102D24]">{qrPosterFixture.title}</h3>
            <p className="text-xs text-slate-500">📍 {qrPosterFixture.venue} • {qrPosterFixture.date}</p>
            <div className="flex justify-center py-2">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                  `https://cricketmitra.vercel.app/match/${qrPosterFixture.id}`
                )}`}
                alt="Live Match QR Code"
                width={220}
                height={220}
                className="rounded-2xl border border-slate-200 p-2 bg-white"
              />
            </div>
            <p className="text-[11px] font-mono text-slate-500 break-all">
              cricketmitra.vercel.app/match/{qrPosterFixture.id}
            </p>
            <div className="flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setQrPosterFixture(null)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-[#102D24] text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                🖨️ Print Poster
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fair-Play / Dispute Incident Modal */}
      {disputeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-[#102D24]">Match Referee / Fair-Play Incident Log</h3>
            <p className="text-xs text-slate-500">
              Record walk-offs, rule disputes, or disciplinary incidents with an immutable timestamp in Supabase.
            </p>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                placeholder="Match title (e.g. Team A vs Team B)"
                value={disputeMatchName}
                onChange={(e) => setDisputeMatchName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                placeholder="Team / Player Involved"
                value={disputeTeamName}
                onChange={(e) => setDisputeTeamName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
              <textarea
                rows={3}
                placeholder="Describe incident & organizer decision (e.g. Match awarded after walk-off)..."
                value={disputeDetails}
                onChange={(e) => setDisputeDetails(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDisputeModalOpen(false)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={disputeSaving || !disputeDetails.trim()}
                onClick={async () => {
                  setDisputeSaving(true);
                  if (isSupabaseConfigured && supabase) {
                    await supabase.from('audit_logs').insert([
                      {
                        action: 'FAIR_PLAY_INCIDENT',
                        entity_type: 'match',
                        entity_id: disputeMatchName.trim() || 'Tournament Match',
                        details: {
                          actor: session?.name || 'Organizer',
                          team: disputeTeamName.trim(),
                          summary: disputeDetails.trim(),
                        },
                      },
                    ]);
                  }
                  setDisputeSaving(false);
                  setDisputeModalOpen(false);
                  setDisputeDetails('');
                  setNotificationStatus('⚠️ Fair-Play Incident logged to official tournament audit trail.');
                  setTimeout(() => setNotificationStatus(null), 4000);
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                {disputeSaving ? 'Logging...' : 'Save Incident Log'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Poster & WhatsApp Graphic Modal */}
      <MatchPosterModal
        isOpen={posterModalOpen}
        onClose={() => setPosterModalOpen(false)}
        tournamentName={myTournaments[0]?.name || session?.tournamentName || 'CricketMitra Tournament'}
        matchTitle={fixtures[0] ? `${fixtures[0].team1} vs ${fixtures[0].team2}` : 'Upcoming Match'}
        locality={myTournaments[0]?.venue || organizerGroundName || 'Tournament Ground'}
      />

      {/* Official Digital Player ID Pass Modal */}
      <PlayerIdCardModal
        isOpen={playerIdModalOpen}
        onClose={() => setPlayerIdModalOpen(false)}
      />

      {/* AI Match Press Release Modal */}
      <AiMatchReportModal
        isOpen={aiReportModalOpen}
        onClose={() => setAiReportModalOpen(false)}
      />

      {/* AI Umpire Mitra Rule Resolver Modal */}
      <AiUmpireBotModal
        isOpen={aiUmpireModalOpen}
        onClose={() => setAiUmpireModalOpen(false)}
      />

      {/* IPL-Style Live Player Auction Room Modal */}
      <AuctionRoomModal
        isOpen={auctionModalOpen}
        onClose={() => setAuctionModalOpen(false)}
        tournamentName={myTournaments[0]?.name || session?.tournamentName || 'CricketMitra Tournament'}
      />

      {/* Local Sponsor Proposal & Certificate Modal */}
      <SponsorPitchModal
        isOpen={sponsorModalOpen}
        onClose={() => setSponsorModalOpen(false)}
        tournamentName={myTournaments[0]?.name || session?.tournamentName || 'CricketMitra Tournament'}
        organizerName={organizerClubName || session?.name || 'Tournament Organizer'}
      />

      {/* Rain DLS Revised Target Modal */}
      <RainDlsModal
        isOpen={rainDlsModalOpen}
        onClose={() => setRainDlsModalOpen(false)}
        initialOriginalOvers={rulesPreset.oversPerInnings || 10}
        initialTeam1Score={120}
        initialTeam1Wickets={4}
      />

      {/* Tournament Dream XI & Giant Dummy Cheque Modal */}
      <DreamTeamAndPrizeChequeModal
        isOpen={prizeKitModalOpen}
        onClose={() => setPrizeKitModalOpen(false)}
        tournamentName={myTournaments[0]?.name || session?.tournamentName || 'CricketMitra Tournament'}
        organizerName={organizerClubName || session?.name || 'Tournament Organizer'}
      />

      {/* Ground 3D Digital Coin Toss Modal */}
      <DigitalTossModal
        isOpen={tossModalOpen}
        onClose={() => setTossModalOpen(false)}
        team1Name={fixtures[0]?.team1 || teamApplications.filter((a) => a.status === 'approved')[0]?.teamName || 'Team A'}
        team2Name={fixtures[0]?.team2 || teamApplications.filter((a) => a.status === 'approved')[1]?.teamName || 'Team B'}
        matchTitle={myTournaments[0]?.name || session?.tournamentName || 'Tournament Coin Toss'}
      />

      {/* Official Ground Match Launch Wizard Modal */}
      <StartMatchModal
        isOpen={startMatchModalOpen}
        onClose={() => setStartMatchModalOpen(false)}
        fixture={selectedFixtureToStart}
        approvedTeams={teamApplications.filter((a) => a.status === 'approved').map((a) => a.teamName)}
        onMatchStarted={handleMatchLaunched}
      />

      {/* Host Team Registration Modal */}
      {hostTeamModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#16A36A] flex items-center justify-center">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#102D24]">Register Host Team</h3>
                  <p className="text-xs text-slate-500">Add your club team directly into tournament fixtures</p>
                </div>
              </div>
              <button
                onClick={() => setHostTeamModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRegisterHostTeam} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Team Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter team name"
                  value={hostTeamForm.teamName}
                  onChange={(e) => setHostTeamForm({ ...hostTeamForm, teamName: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#16A36A] font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Short Code / Abbr
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    placeholder="e.g. SSK"
                    value={hostTeamForm.shortName}
                    onChange={(e) => setHostTeamForm({ ...hostTeamForm, shortName: e.target.value.toUpperCase() })}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#16A36A] font-medium uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Home City / Town
                  </label>
                  <input
                    type="text"
                    placeholder="Enter city or locality"
                    value={hostTeamForm.locality}
                    onChange={(e) => setHostTeamForm({ ...hostTeamForm, locality: e.target.value })}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#16A36A] font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Captain / Manager Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter captain full name"
                    value={hostTeamForm.captainName}
                    onChange={(e) => setHostTeamForm({ ...hostTeamForm, captainName: e.target.value })}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#16A36A] font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Captain Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="Enter 10-digit mobile number"
                    value={hostTeamForm.captainPhone}
                    onChange={(e) => setHostTeamForm({ ...hostTeamForm, captainPhone: e.target.value })}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#16A36A] font-medium"
                  />
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-start gap-2">
                <span className="text-emerald-600 font-bold">ℹ️</span>
                <span>
                  As the tournament host, your team is auto-approved with entry fee waived. The team manager can login with phone/password to manage the squad at <code>/dashboard/team</code>.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setHostTeamModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#16A36A] hover:bg-emerald-600 transition-colors shadow-sm"
                >
                  Add Team to Tournament
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tournament Registration Share Modal (WhatsApp & Facebook in Hindi & English) */}
      <TournamentShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        tournament={selectedTournamentToShare}
      />

      {/* Mobile-First Sticky Bottom Action Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#102D24] border-t border-emerald-800 px-2 py-1.5 flex items-center justify-around text-[10px] font-bold text-emerald-200 shadow-2xl">
        {[
          { id: 'overview', label: 'Overview', icon: LayoutDashboard },
          { id: 'tournaments', label: 'Tourneys', icon: Trophy },
          { id: 'teams', label: 'Approvals', icon: Users },
          { id: 'fixtures', label: 'Schedule', icon: Calendar },
          { id: 'scorers', label: 'Scorers', icon: UserPlus },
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
      {editingTeamApp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingTeamApp.teamName?.trim()) return;
              if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(editingTeamApp.id)) {
                await supabase
                  .from('tournament_registrations')
                  .update({
                    team_name: editingTeamApp.teamName.trim(),
                    captain_name: editingTeamApp.manager?.trim() || '',
                    captain_phone: editingTeamApp.phone?.trim() || '',
                    utr_number: editingTeamApp.utrNumber?.trim() || '',
                    amount_paid: Number(editingTeamApp.amountPaid) || 0,
                    status: editingTeamApp.status === 'pending' ? 'pending_approval' : editingTeamApp.status,
                  })
                  .eq('id', editingTeamApp.id);
              }
              setTeamApplications((prev) =>
                prev.map((item) => (item.id === editingTeamApp.id ? { ...item, ...editingTeamApp } : item))
              );
              setNotificationStatus(`✅ Team "${editingTeamApp.teamName}" updated!`);
              setTimeout(() => setNotificationStatus(null), 3500);
              setEditingTeamApp(null);
            }}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-base font-black text-[#102D24]">Edit Team Registration</h3>
              <button type="button" onClick={() => setEditingTeamApp(null)} className="text-slate-500 font-bold">✕</button>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Team Name *</label>
              <input
                type="text"
                required
                value={editingTeamApp.teamName || ''}
                onChange={(e) => setEditingTeamApp({ ...editingTeamApp, teamName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Captain Name</label>
                <input
                  type="text"
                  value={editingTeamApp.manager || ''}
                  onChange={(e) => setEditingTeamApp({ ...editingTeamApp, manager: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Phone</label>
                <input
                  type="text"
                  value={editingTeamApp.phone || ''}
                  onChange={(e) => setEditingTeamApp({ ...editingTeamApp, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 mb-1">UTR Number</label>
                <input
                  type="text"
                  value={editingTeamApp.utrNumber || ''}
                  onChange={(e) => setEditingTeamApp({ ...editingTeamApp, utrNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Amount Paid (₹)</label>
                <input
                  type="number"
                  value={editingTeamApp.amountPaid ?? 0}
                  onChange={(e) => setEditingTeamApp({ ...editingTeamApp, amountPaid: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Approval Status</label>
              <select
                value={editingTeamApp.status || 'pending'}
                onChange={(e) => setEditingTeamApp({ ...editingTeamApp, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingTeamApp(null)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#16A36A] text-white font-black">Save Team</button>
            </div>
          </form>
        </div>
      )}
      {editingTournament && (
        <TournamentEditModal
          tournament={editingTournament}
          isAdmin={false}
          onClose={() => setEditingTournament(null)}
          onSaved={(updated) => {
            setMyTournaments((prev) =>
              prev.map((item) =>
                item.id === editingTournament.id
                  ? {
                      ...item,
                      name: updated.name || item.name,
                      venue: updated.venue_name || item.venue,
                      status: updated.status || item.status,
                      format: updated.match_type || updated.format || item.format,
                      ballType: updated.ball_type || item.ballType,
                      teamLimit: updated.team_limit ?? item.teamLimit,
                      entryFee: Number(updated.entry_fee ?? item.entryFee),
                      firstPrize: Number(updated.prize_first ?? item.firstPrize),
                      dates: `${updated.start_date || ''} – ${updated.end_date || ''}`,
                      raw: updated,
                    }
                  : item
              )
            );
            setEditingTournament(null);
            setNotificationStatus(`✅ Tournament "${updated.name}" updated successfully!`);
            setTimeout(() => setNotificationStatus(null), 3500);
          }}
        />
      )}
    </div>
  );
}
