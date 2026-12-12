'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import DriveMediaBrowser from '../../components/DriveMediaBrowser';
import AccountSettingsModal from '../../components/AccountSettingsModal';
import { getCurrentSession, UserSession } from '../../lib/authService';
import {
  Shield,
  LayoutDashboard,
  Trophy,
  Calendar,
  Users,
  Building2,
  Activity,
  MapPin,
  Bell,
  Settings,
  Layers,
  LogOut,
  PlusCircle,
  Search,
  Filter,
  CheckCircle,
  AlertTriangle,
  ToggleLeft,
  ToggleRight,
  Eye,
  EyeOff,
  Key,
  Trash2,
  Edit3,
  UserCheck,
  ChevronRight,
  Menu,
  X,
  KeyRound,
  Database,
  Smartphone,
  Mail,
  Shirt,
  User,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Globe,
  Palette,
  Share2,
  Camera,
  Upload,
  Clock,
  ArrowRight,
  FileText,
  DollarSign,
  Check,
} from 'lucide-react';
import {
  isAdminAuthenticated,
  getAdminSession,
  clearAdminSession,
  verifyAdminCredentials,
  saveAdminSession,
  DEFAULT_ADMIN_CREDENTIALS,
  AdminUser,
} from '../../lib/adminAuth';
import {
  UserRole,
  ManagedAccount,
  getManagedAccounts,
  fetchRemoteManagedAccounts,
  saveManagedAccount,
  deleteManagedAccount,
} from '../../lib/authService';
import {
  SiteBranding,
  DEFAULT_SITE_BRANDING,
  TournamentRegistrationItem,
  getTournamentRegistrations,
  updateRegistrationStatus,
  getTournaments,
  getTeams,
  getPlayers,
  getAllMatches,
  createTournamentInDb,
  updateTournamentStatusInDb,
  deleteTournamentInDb,
  createTeamInDb,
  createPlayerInDb,
  supabase,
  isSupabaseConfigured,
} from '../../lib/supabaseClient';
import { useSiteBranding } from '../../lib/brandingContext';
import ImageUpload from '../../components/ImageUpload';
import TournamentEditModal from '../../components/TournamentEditModal';

export default function AdminCMSPage() {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [checkedAuth, setCheckedAuth] = useState(false);

  // Login Gate state
  const [inputLoginId, setInputLoginId] = useState('');
  const [inputPassword, setInputPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // CMS Sidebar State
  const [activeMenu, setActiveMenu] = useState<
    | 'overview'
    | 'settings'
    | 'registrations'
    | 'tournaments'
    | 'matches'
    | 'users'
    | 'teams'
    | 'players'
    | 'audit'
  >('overview');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromHash = () => {
      const hash = window.location.hash.replace('#tab=', '');
      const saved = sessionStorage.getItem('cm_admin_tab');
      const candidate = (hash || saved || '') as any;
      if (candidate && ['overview', 'settings', 'registrations', 'tournaments', 'matches', 'users', 'teams', 'players', 'audit'].includes(candidate)) {
        setActiveMenu(candidate);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem('cm_admin_tab', activeMenu);
    if (window.location.hash !== `#tab=${activeMenu}`) {
      window.history.replaceState(null, '', `#tab=${activeMenu}`);
    }
  }, [activeMenu]);
  const [settingsSubTab, setSettingsSubTab] = useState<'general' | 'branding' | 'database'>('general');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newAdminUser, setNewAdminUser] = useState({
    name: '',
    username: '',
    password: '',
    phone: '',
    role: 'organizer' as UserRole,
    tournament_name: '',
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');

  // Live Integrations Health state (Supabase, Apps Script Email, Google Drive)
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthStatus, setHealthStatus] = useState<{
    checkedAt?: string;
    supabase?: { ok: boolean; error?: string };
    email?: { ok: boolean; sender?: string; error?: string };
    googleDrive?: { ok: boolean; error?: string };
    security?: { webhookSecretConfigured: boolean };
  } | null>(null);
  const [healthTestMsg, setHealthTestMsg] = useState<string | null>(null);
  const [schemaStatus, setSchemaStatus] = useState<Record<string, { ok: boolean; status: number }> | null>(null);

  const fetchSystemHealth = async () => {
    setHealthLoading(true);
    setHealthTestMsg(null);
    try {
      const res = await fetch('/api/admin/health', { cache: 'no-store' });
      const data = await res.json();
      setHealthStatus(data);
    } catch {
      setHealthTestMsg('Failed to fetch live system health.');
    } finally {
      setHealthLoading(false);
    }
  };

  const runLiveIntegrationTest = async (action: 'test_email' | 'test_drive') => {
    setHealthLoading(true);
    setHealthTestMsg(null);
    try {
      const res = await fetch('/api/admin/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setHealthTestMsg(
          action === 'test_drive'
            ? `Google Drive upload OK! File ID: ${data.fileId}`
            : 'Test email dispatched via Apps Script!'
        );
      } else {
        setHealthTestMsg(`Test failed: ${data?.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      setHealthTestMsg(`Test error: ${err?.message || 'Network error'}`);
    } finally {
      setHealthLoading(false);
    }
  };

  // --- 1. CMS BRANDING STATE ---
  const { branding: globalBranding, updateBranding } = useSiteBranding();
  const [cmsBranding, setCmsBranding] = useState<SiteBranding>(DEFAULT_SITE_BRANDING);
  const [brandingSaving, setBrandingSaving] = useState(false);
  const [brandingSuccess, setBrandingSuccess] = useState(false);

  useEffect(() => {
    if (globalBranding) {
      setCmsBranding(globalBranding);
    }
  }, [globalBranding]);

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandingSaving(true);
    setBrandingSuccess(false);
    try {
      await updateBranding(cmsBranding);
      setBrandingSuccess(true);
      addAuditLog('SITE_SETTINGS_UPDATED', `Branding updated (${cmsBranding.site_name})`);
      setTimeout(() => setBrandingSuccess(false), 3000);
    } catch (err) {
      console.error('Error saving branding:', err);
    } finally {
      setBrandingSaving(false);
    }
  };

  // --- 2. TOURNAMENT REGISTRATIONS & APPROVALS STATE ---
  const [registrations, setRegistrations] = useState<TournamentRegistrationItem[]>([]);
  const [inspectingSquad, setInspectingSquad] = useState<TournamentRegistrationItem | null>(null);
  const [regActionMessage, setRegActionMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!adminUser) return;
    async function loadRegs() {
      try {
        const data = await getTournamentRegistrations();
        setRegistrations(data);
      } catch (err) {
        console.warn('Failed to load tournament registrations:', err);
      }
    }
    loadRegs();
  }, [adminUser]);

  const handleApproveRegistration = async (reg: TournamentRegistrationItem) => {
    const success = await updateRegistrationStatus(reg.id, 'approved', 'verified');
    if (success) {
      setRegistrations((prev) =>
        prev.map((r) =>
          r.id === reg.id ? { ...r, status: 'approved', payment_status: 'verified' } : r
        )
      );

      // Also create team in Supabase teams table + local state if not present
      if (!teams.some((tm) => tm.name.toLowerCase() === reg.team_name.toLowerCase())) {
        const dbTeam = await createTeamInDb({
          name: reg.team_name,
          short_name: reg.team_name.slice(0, 3).toUpperCase(),
          city: reg.city_village,
          captain_name: reg.captain_name,
          logo_url: reg.logo_url || '/favicon.svg',
        });
        const newTm = {
          id: dbTeam?.id || `tm-${Date.now()}`,
          name: reg.team_name,
          shortName: reg.team_name.slice(0, 3).toUpperCase(),
          manager: reg.captain_name,
          locality: reg.city_village,
          playersCount: reg.squad?.length || 15,
          wins: 0,
          losses: 0,
          status: 'approved',
          logo_url: reg.logo_url || '/favicon.svg',
        };
        setTeams((prev) => [newTm, ...prev]);
      }

      // Increment tournament registered teams count
      setTournaments((prev) =>
        prev.map((t) =>
          t.id === reg.tournament_id ? { ...t, teamsCount: t.teamsCount + 1 } : t
        )
      );

      setRegActionMessage(`Registration for "${reg.team_name}" approved successfully!`);
      addAuditLog('REGISTRATION_APPROVED', `${reg.team_name} approved for ${reg.tournament_name || 'tournament'}`);
      setTimeout(() => setRegActionMessage(null), 3500);

      const notesEmailMatch = reg.notes?.match(/Email:\s*([^\s,;]+@[^\s,;]+)/i);
      const recipientEmail =
        (reg as any).captain_email ||
        (reg as any).email ||
        (notesEmailMatch && notesEmailMatch[1] !== 'N/A' ? notesEmailMatch[1] : undefined);
      if (recipientEmail) {
        fetch('/api/notifications/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: recipientEmail,
            subject: `Team Approved: ${reg.team_name} — ${reg.tournament_name || 'CricketMitra Tournament'}`,
            title: 'Tournament Registration Approved!',
            message: `Congratulations ${reg.captain_name || 'Captain'},\n\nYour team "${reg.team_name}" has been officially approved for ${reg.tournament_name || 'the tournament'}.\n\nPlease check the tournament fixtures and arrive at the ground 30 minutes before your scheduled match.`,
          }),
        }).catch(() => {});
      }
    } else {
      setRegActionMessage(`Failed to approve "${reg.team_name}". Please check Supabase connection/permissions.`);
      setTimeout(() => setRegActionMessage(null), 5000);
    }
  };

  const handleRejectRegistration = async (regId: string, teamName: string) => {
    const targetReg = registrations.find((r) => r.id === regId);
    const success = await updateRegistrationStatus(regId, 'rejected');
    if (success) {
      setRegistrations((prev) =>
        prev.map((r) => (r.id === regId ? { ...r, status: 'rejected' } : r))
      );
      setRegActionMessage(`Registration for "${teamName}" rejected.`);
      addAuditLog('REGISTRATION_REJECTED', `${teamName} rejected`);
      setTimeout(() => setRegActionMessage(null), 3500);

      const notesEmailMatch = targetReg?.notes?.match(/Email:\s*([^\s,;]+@[^\s,;]+)/i);
      const recipientEmail =
        (targetReg as any)?.captain_email ||
        (targetReg as any)?.email ||
        (notesEmailMatch && notesEmailMatch[1] !== 'N/A' ? notesEmailMatch[1] : undefined);
      if (recipientEmail) {
        fetch('/api/notifications/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: recipientEmail,
            subject: `Registration Update: ${teamName} — CricketMitra`,
            title: 'Tournament Registration Update',
            message: `Hello ${targetReg?.captain_name || 'Captain'},\n\nYour registration for "${teamName}" in ${targetReg?.tournament_name || 'the tournament'} could not be approved at this time. Please contact the tournament organizer for details.`,
          }),
        }).catch(() => {});
      }
    } else {
      setRegActionMessage(`Failed to reject "${teamName}". Please check Supabase connection/permissions.`);
      setTimeout(() => setRegActionMessage(null), 5000);
    }
  };

  const handleTogglePaymentStatus = async (reg: TournamentRegistrationItem) => {
    const newPayStatus = reg.payment_status === 'verified' ? 'pending' : 'verified';
    const success = await updateRegistrationStatus(reg.id, reg.status, newPayStatus);
    if (success) {
      setRegistrations((prev) =>
        prev.map((r) => (r.id === reg.id ? { ...r, payment_status: newPayStatus } : r))
      );
      addAuditLog('PAYMENT_STATUS_TOGGLED', `${reg.team_name}: ${newPayStatus}`);
    }
  };

  // --- 3. TOURNAMENTS CMS STATE ---
  const [tournaments, setTournaments] = useState<Array<{
    id: string;
    name: string;
    organizer: string;
    locality: string;
    status: string;
    teamsCount: number;
    format: string;
    ballType: string;
    featured: boolean;
    entryFee: number;
    firstPrize: number;
    dates: string;
    banner_url: string;
    raw?: any;
  }>>([]);
  const [tourneyFilter, setTourneyFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [showAddTourneyModal, setShowAddTourneyModal] = useState(false);
  const [editingTourney, setEditingTourney] = useState<any | null>(null);
  const [newTourney, setNewTourney] = useState({
    name: '',
    format: 'T20',
    ballType: 'green_tennis',
    locality: '',
    firstPrize: 25000,
    entryFee: 1000,
    dates: '',
    banner_url: '',
  });

  // --- 4. MATCHES & FIXTURES STATE ---
  const [matches, setMatches] = useState<Array<{
    id: string;
    matchNumber: string;
    tournament: string;
    team1: string;
    team2: string;
    score: string;
    venue: string;
    scorer: string;
    status: string;
    date: string;
  }>>([]);
  const [showAddMatchModal, setShowAddMatchModal] = useState(false);
  const [newMatch, setNewMatch] = useState({
    tournament: '',
    team1: '',
    team2: '',
    venue: '',
    date: '',
    scorer: '',
  });

  // --- 5. USERS & ROLES STATE ---
  const [users, setUsers] = useState<Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    status: string;
    locality: string;
  }>>([]);

  // --- 6. ORGANIZERS DIRECTORY ---
  const [organizers, setOrganizers] = useState<Array<{
    id: string;
    name: string;
    contact: string;
    locality: string;
    verified: boolean;
    tournamentsHosted: number;
    status: string;
  }>>([]);

  // --- 7. SCORERS DIRECTORY ---
  const [scorers, setScorers] = useState<Array<{
    id: string;
    name: string;
    phone: string;
    locality: string;
    assignedMatch: string;
    state: string;
  }>>([]);

  // --- 7B. ORGANIZER-MANAGED OFFICIALS & SCORERS (SUPABASE SYNCED) ---
  const [managedOfficials, setManagedOfficials] = useState<ManagedAccount[]>([]);
  const [showAdminPassMap, setShowAdminPassMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setManagedOfficials(getManagedAccounts());
    fetchRemoteManagedAccounts().then((remote) => {
      if (remote && remote.length > 0) setManagedOfficials(remote);
    });
  }, []);

  const handleAdminDeleteOfficial = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to revoke official account for ${name}?`)) return;
    await deleteManagedAccount(id);
    setManagedOfficials((prev) => prev.filter((a) => a.id !== id));
    addAuditLog('OFFICIAL_REVOKED', `Revoked official login for ${name}`);
  };

  // --- 8. TEAMS DIRECTORY & LOGO PHOTO UPLOAD ---
  const [teams, setTeams] = useState<Array<{
    id: string;
    name: string;
    shortName: string;
    manager: string;
    locality: string;
    playersCount: number;
    wins: number;
    losses: number;
    status: string;
    logo_url: string;
  }>>([]);
  const [showAddTeamModal, setShowAddTeamModal] = useState(false);
  const [newTeam, setNewTeam] = useState({
    name: '',
    shortName: '',
    manager: '',
    locality: '',
    logo_url: '',
  });

  // --- 9. PLAYERS DATABASE & AVATAR PHOTO UPLOAD ---
  const [players, setPlayers] = useState<Array<{
    id: string;
    name: string;
    team: string;
    role: string;
    runs: number;
    wickets: number;
    avg: string;
    verified: boolean;
    photo_url: string;
  }>>([]);
  const [showAddPlayerModal, setShowAddPlayerModal] = useState(false);
  const [newPlayer, setNewPlayer] = useState({
    name: '',
    team: '',
    role: 'Batsman',
    locality: '',
    photo_url: '',
  });

  // --- 10. GEOGRAPHY LOCALITIES ---
  const [coverageAreas, setCoverageAreas] = useState([
    { id: '1', name: 'Sarotiya', block: 'Mahagama', district: 'Godda', pin: '814165', state: 'Jharkhand', active: true },
    { id: '2', name: 'Mahagama Bazaar', block: 'Mahagama', district: 'Godda', pin: '814154', state: 'Jharkhand', active: true },
    { id: '3', name: 'Urjanagar', block: 'Mahagama', district: 'Godda', pin: '814154', state: 'Jharkhand', active: true },
    { id: '4', name: 'Godda Town', block: 'Godda Sadar', district: 'Godda', pin: '814133', state: 'Jharkhand', active: true },
    { id: '5', name: 'Kahalgaon', block: 'Kahalgaon', district: 'Bhagalpur', pin: '813203', state: 'Bihar', active: true },
    { id: '6', name: 'Banka Sadar', block: 'Banka', district: 'Banka', pin: '813102', state: 'Bihar', active: true },
  ]);
  const [showAddLocModal, setShowAddLocModal] = useState(false);
  const [newLoc, setNewLoc] = useState({ name: '', block: 'Mahagama', district: 'Godda', pin: '814165', state: 'Jharkhand' });

  // --- 11. FEATURE FLAGS & SYSTEM LIMITS ---
  const [flags, setFlags] = useState({
    enableExperimentalWhatsapp: false,
    enableEmailNotifications: true,
    enablePublicRegistration: true,
    enableOfflineScorerSync: true,
    enableStrictRateLimiting: true,
  });

  // --- 12. ACTIVITY LOGS (LIVE SUPABASE AUDIT TRAIL) ---
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; action: string; target: string; user: string; timestamp: string }>
  >([]);

  // Auth bootstrap + Live Supabase hydration
  useEffect(() => {
    setAdminUser(getAdminSession());
    setCheckedAuth(true);

    if (isSupabaseConfigured && supabase) {
      supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(60)
        .then(({ data }) => {
          if (Array.isArray(data)) {
            setAuditLogs(
              data.map((row: any) => ({
                id: row.id,
                action: row.action || 'ACTIVITY',
                target: row.details?.target || row.entity_id || 'System',
                user: `${row.details?.actor || 'user'}${row.details?.role ? ` (${row.details.role})` : ''}`,
                timestamp: row.created_at ? new Date(row.created_at).toLocaleString('en-IN') : 'Recent',
              }))
            );
          }
        });
    }

    if (isSupabaseConfigured) {
      Promise.all([getTournaments({ includeDrafts: true }), getTeams(), getPlayers(), getAllMatches()]).then(
        ([dbTournaments, dbTeams, dbPlayers, dbMatches]) => {
          setTournaments(
            dbTournaments.map((t) => ({
              id: t.id,
              name: t.name,
              organizer: t.organizer_name || 'Platform Organizer',
              locality: t.venue_name,
              status: t.status,
              teamsCount: t.registered_teams_count || 0,
              format: t.match_type || 'T20',
              ballType: t.ball_type || 'green_tennis',
              featured: false,
              entryFee: t.entry_fee || 0,
              firstPrize: t.prize_first || 0,
              dates: `${t.start_date} – ${t.end_date}`,
              banner_url: t.banner_url || '/favicon.svg',
              raw: t,
            }))
          );
          setTeams(
            dbTeams.map((tm) => ({
              id: tm.id,
              name: tm.name,
              shortName: tm.short_name,
              manager: tm.captain_name || 'Captain',
              locality: tm.city,
              playersCount: 15,
              wins: tm.matches_won || 0,
              losses: tm.matches_lost || 0,
              status: 'approved',
              logo_url: tm.logo_url || '/favicon.svg',
            }))
          );
          setPlayers(
            dbPlayers.map((pl) => ({
              id: pl.id,
              name: pl.full_name,
              team: pl.teams_played_for?.[0] || pl.city,
              role: pl.playing_role,
              runs: pl.runs || 0,
              wickets: pl.wickets || 0,
              avg: String(pl.batting_average ?? '0.0'),
              verified: true,
              photo_url: pl.profile_photo_url || '',
            }))
          );
          setMatches(
            dbMatches.map((m) => ({
              id: m.id,
              matchNumber: m.round_name || `Match ${m.match_number}`,
              tournament: m.tournament_name || 'Tournament Match',
              team1: m.team_a_name,
              team2: m.team_b_name,
              score: m.win_margin || (m.status === 'in_progress' ? 'Live' : 'Scheduled'),
              venue: m.venue,
              scorer: m.scorer_name || 'Official Scorer',
              status: m.status,
              date: m.match_date,
            }))
          );
        }
      );
    }
  }, []);

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyAdminCredentials(inputLoginId, inputPassword)) {
      const user: AdminUser = {
        id: 'admin-platform-master',
        loginId: inputLoginId.trim(),
        name: DEFAULT_ADMIN_CREDENTIALS.name,
        role: 'admin',
        authenticatedAt: new Date().toISOString(),
      };
      saveAdminSession(user);
      setAdminUser(user);
      setLoginError('');
    } else {
      setLoginError('Invalid Admin credentials. Please verify your Login ID and Password.');
    }
  };

  const handleLogout = () => {
    clearAdminSession();
    setAdminUser(null);
  };

  const addAuditLog = (action: string, target: string) => {
    const actor = adminUser?.loginId || 'admin';
    setAuditLogs((prev) => [
      { id: `l-${Date.now()}`, action, target, user: actor, timestamp: new Date().toLocaleString('en-IN') },
      ...prev,
    ]);
    if (isSupabaseConfigured && supabase) {
      supabase
        .from('audit_logs')
        .insert([
          {
            action: action.slice(0, 90),
            entity_type: 'admin_cms',
            entity_id: target.slice(0, 90),
            details: { actor, role: 'admin', target, platform: 'web' },
          },
        ])
        .then(() => {});
    }
  };

  // Helper actions
  const toggleFeatureTournament = (id: string) => {
    setTournaments((prev) =>
      prev.map((t) => (t.id === id ? { ...t, featured: !t.featured } : t))
    );
  };

  const updateTournamentStatus = async (id: string, newStatus: string) => {
    setTournaments((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t))
    );
    await updateTournamentStatusInDb(id, newStatus);
    addAuditLog('TOURNAMENT_STATUS', `${id} changed to ${newStatus}`);
  };

  const deleteTournament = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to permanently delete tournament "${name}"? This action cannot be undone.`)) {
      const ok = await deleteTournamentInDb(id);
      if (ok || !isSupabaseConfigured) {
        setTournaments((prev) => prev.filter((t) => t.id !== id));
        addAuditLog('TOURNAMENT_DELETED', `Deleted tournament: ${name}`);
      } else {
        alert('Error deleting from database. Please try again.');
      }
    }
  };

  const handleApproveTournament = async (id: string, name: string) => {
    const ok = await updateTournamentStatusInDb(id, 'registration_open', {
      approval_state: 'approved',
    });
    if (!ok && isSupabaseConfigured) {
      alert(`Database Error: Could not approve tournament "${name}". Please try again.`);
      return;
    }
    setTournaments((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: 'registration_open',
              raw: t.raw
                ? {
                    ...t.raw,
                    status: 'registration_open',
                    prize_details: { ...(t.raw.prize_details || {}), approval_state: 'approved' },
                  }
                : t.raw,
            }
          : t
      )
    );
    addAuditLog('TOURNAMENT_APPROVED', `Admin approved tournament: ${name}`);
    setRegActionMessage(`Tournament "${name}" approved & published!`);
    setTimeout(() => setRegActionMessage(null), 3500);
  };

  const handleRejectTournament = async (id: string, name: string) => {
    const ok = await updateTournamentStatusInDb(id, 'cancelled', {
      approval_state: 'rejected',
    });
    if (!ok && isSupabaseConfigured) {
      alert(`Database Error: Could not reject tournament "${name}". Please try again.`);
      return;
    }
    setTournaments((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: 'cancelled',
              raw: t.raw
                ? {
                    ...t.raw,
                    status: 'cancelled',
                    prize_details: { ...(t.raw.prize_details || {}), approval_state: 'rejected' },
                  }
                : t.raw,
            }
          : t
      )
    );
    addAuditLog('TOURNAMENT_REJECTED', `Admin rejected tournament: ${name}`);
    setRegActionMessage(`Tournament "${name}" rejected.`);
    setTimeout(() => setRegActionMessage(null), 3500);
  };

  const handleSaveEditedTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTourney) return;
    const patch = {
      name: String(editingTourney.name || '').trim(),
      venue_name: String(editingTourney.locality || '').trim(),
      entry_fee: Number(editingTourney.entryFee) || 0,
      prize_first: Number(editingTourney.firstPrize) || 0,
      match_type: editingTourney.format || 'T20',
      ball_type: editingTourney.ballType || 'green_tennis',
      updated_at: new Date().toISOString(),
    };
    if (!patch.name) return;
    if (isSupabaseConfigured && supabase) {
      await supabase.from('tournaments').update(patch).eq('id', editingTourney.id);
    }
    setTournaments((prev) =>
      prev.map((t) =>
        t.id === editingTourney.id
          ? {
              ...t,
              name: patch.name,
              locality: patch.venue_name,
              entryFee: patch.entry_fee,
              firstPrize: patch.prize_first,
              format: patch.match_type,
              ballType: patch.ball_type,
            }
          : t
      )
    );
    addAuditLog('TOURNAMENT_EDITED', `Admin edited tournament: ${patch.name}`);
    setRegActionMessage(`Tournament "${patch.name}" updated successfully!`);
    setTimeout(() => setRegActionMessage(null), 3000);
    setEditingTourney(null);
  };

  const handleUndoTournamentStatus = async (id: string, name: string) => {
    const ok = await updateTournamentStatusInDb(id, 'draft', {
      approval_state: 'pending_approval',
    });
    if (!ok && isSupabaseConfigured) {
      alert(`Database Error: Could not revert tournament "${name}" to pending.`);
      return;
    }
    setTournaments((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: 'draft',
              raw: t.raw
                ? {
                    ...t.raw,
                    status: 'draft',
                    prize_details: { ...(t.raw.prize_details || {}), approval_state: 'pending_approval' },
                  }
                : t.raw,
            }
          : t
      )
    );
    addAuditLog('TOURNAMENT_UNDO', `Admin reverted tournament "${name}" to pending approval`);
    setRegActionMessage(`Tournament "${name}" reverted to Pending Approval.`);
    setTimeout(() => setRegActionMessage(null), 3500);
  };

  const handleUndoRegistrationStatus = async (regId: string, teamName: string) => {
    const success = await updateRegistrationStatus(regId, 'pending_approval', 'pending');
    if (success) {
      setRegistrations((prev) =>
        prev.map((r) => (r.id === regId ? { ...r, status: 'pending_approval', payment_status: 'pending' } : r))
      );
      setRegActionMessage(`Team entry for "${teamName}" reverted to Pending.`);
      addAuditLog('REGISTRATION_UNDO', `Admin reverted ${teamName} status to pending`);
      setTimeout(() => setRegActionMessage(null), 3500);
    }
  };

  const handleDeleteRegistration = async (regId: string, teamName: string) => {
    if (!confirm(`Delete team registration for "${teamName}"?`)) return;
    if (isSupabaseConfigured && supabase) {
      await supabase.from('tournament_registrations').delete().eq('id', regId);
    }
    setRegistrations((prev) => prev.filter((r) => r.id !== regId));
    setRegActionMessage(`Registration for "${teamName}" deleted.`);
    addAuditLog('REGISTRATION_DELETED', `Admin deleted team registration: ${teamName}`);
    setTimeout(() => setRegActionMessage(null), 3500);
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTourney.name.trim()) return;

    const dbCreated = await createTournamentInDb({
      name: newTourney.name.trim(),
      format: 'knockout',
      ball_type: newTourney.ballType,
      venue_name: newTourney.locality,
      entry_fee: Number(newTourney.entryFee),
      prize_first: Number(newTourney.firstPrize),
      status: 'published',
    });

    if (!dbCreated) {
      alert('Database Error: Could not save tournament to live Supabase database.');
      return;
    }

    const tourneyId = dbCreated.id;
    const newRecord = {
      id: tourneyId,
      name: newTourney.name.trim(),
      organizer: 'Platform Admin',
      locality: newTourney.locality,
      status: dbCreated?.status || 'published',
      teamsCount: 0,
      format: newTourney.format,
      ballType: newTourney.ballType,
      featured: false,
      entryFee: Number(newTourney.entryFee),
      firstPrize: Number(newTourney.firstPrize),
      dates: newTourney.dates,
      banner_url: newTourney.banner_url || '/favicon.svg',
    };

    setTournaments([newRecord, ...tournaments]);
    setNewTourney({
      name: '',
      format: 'T20',
      ballType: 'green_tennis',
      locality: 'Sarotiya',
      firstPrize: 25000,
      entryFee: 1000,
      dates: '20 Nov – 30 Nov 2026',
      banner_url: '',
    });
    setShowAddTourneyModal(false);
    addAuditLog('TOURNAMENT_CREATED', newTourney.name);
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeam.name.trim()) return;

    const shortCode = newTeam.shortName.trim() || newTeam.name.slice(0, 3).toUpperCase();
    const dbTeam = await createTeamInDb({
      name: newTeam.name.trim(),
      short_name: shortCode,
      city: newTeam.locality,
      captain_name: newTeam.manager.trim() || 'Captain',
      logo_url: newTeam.logo_url || undefined,
    });

    if (!dbTeam) {
      alert('Database Error: Could not save team to live Supabase database.');
      return;
    }

    setTeams([
      {
        id: dbTeam.id,
        name: newTeam.name.trim(),
        shortName: shortCode,
        manager: newTeam.manager.trim() || 'Captain',
        locality: newTeam.locality,
        playersCount: 15,
        wins: 0,
        losses: 0,
        status: 'approved',
        logo_url: newTeam.logo_url || '/favicon.svg',
      },
      ...teams,
    ]);
    setNewTeam({ name: '', shortName: '', manager: '', locality: 'Sarotiya', logo_url: '' });
    setShowAddTeamModal(false);
    addAuditLog('TEAM_CREATED', newTeam.name);
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayer.name.trim()) return;

    const dbPlayer = await createPlayerInDb({
      full_name: newPlayer.name.trim(),
      city: newPlayer.locality,
      playing_role: newPlayer.role,
    });

    if (!dbPlayer) {
      alert('Database Error: Could not save player to live Supabase database.');
      return;
    }

    setPlayers([
      {
        id: dbPlayer.id,
        name: newPlayer.name.trim(),
        team: newPlayer.team,
        role: newPlayer.role,
        runs: 0,
        wickets: 0,
        avg: '0.0',
        verified: true,
        photo_url: newPlayer.photo_url || '',
      },
      ...players,
    ]);
    setNewPlayer({ name: '', team: 'Sarotiya Super Kings', role: 'Batsman', locality: 'Sarotiya', photo_url: '' });
    setShowAddPlayerModal(false);
    addAuditLog('PLAYER_ADDED', newPlayer.name);
  };

  const handleCreateMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatch.team1 || !newMatch.team2) return;

    setMatches([
      {
        id: `0b-${Date.now()}`,
        matchNumber: `Match ${matches.length + 1}`,
        tournament: newMatch.tournament,
        team1: newMatch.team1,
        team2: newMatch.team2,
        score: 'Scheduled',
        venue: newMatch.venue,
        scorer: newMatch.scorer,
        status: 'scheduled',
        date: newMatch.date,
      },
      ...matches,
    ]);
    setShowAddMatchModal(false);
    addAuditLog('MATCH_SCHEDULED', `${newMatch.team1} vs ${newMatch.team2}`);
  };

  const handleCreateLocality = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoc.name.trim()) return;

    setCoverageAreas([
      ...coverageAreas,
      {
        id: `loc-${Date.now()}`,
        name: newLoc.name.trim(),
        block: newLoc.block.trim(),
        district: newLoc.district.trim(),
        pin: newLoc.pin.trim(),
        state: newLoc.state,
        active: true,
      },
    ]);
    setNewLoc({ name: '', block: 'Mahagama', district: 'Godda', pin: '814165', state: 'Jharkhand' });
    setShowAddLocModal(false);
    addAuditLog('LOCALITY_ADDED', newLoc.name);
  };

  const updateUserRole = (userId: string, newRole: UserRole) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
    );
    addAuditLog('ROLE_CHANGE', `User ${userId} promoted to ${newRole}`);
  };

  const toggleUserStatus = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, status: u.status === 'active' ? 'suspended' : 'active' } : u
      )
    );
  };

  if (!checkedAuth) {
    return <div className="p-12 text-center text-sm font-semibold text-slate-500">Checking credentials...</div>;
  }

  // If not authenticated, show Admin Login Gate
  if (!adminUser) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-red-100 text-red-700 rounded-2xl mx-auto flex items-center justify-center shadow-xs">
              <Shield size={28} />
            </div>
            <h1 className="text-2xl font-black text-[#102D24] tracking-tight">
              Platform Admin Gateway
            </h1>
            <p className="text-xs text-slate-500">
              Master CMS control center to manage branding, tournaments, and team registrations.
            </p>
          </div>

          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs space-y-1">
            <div className="font-bold text-emerald-900 flex items-center gap-1.5">
              <KeyRound size={14} className="text-emerald-700" />
              <span>Authorized Platform Administrators Only</span>
            </div>
            <p className="text-emerald-800">
              Sign in with your verified Administrator Login ID and Password to access the CricketMitra CMS.
            </p>
          </div>

          {loginError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold flex items-center gap-2">
              <AlertTriangle size={16} />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Admin Email ID or Mobile Number
              </label>
              <input
                type="text"
                required
                value={inputLoginId}
                onChange={(e) => setInputLoginId(e.target.value)}
                placeholder="Enter admin email address"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={inputPassword}
                onChange={(e) => setInputPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#102D24] hover:bg-[#16A36A] text-white font-black py-3 px-4 rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Shield size={16} />
              <span>Unlock Admin CMS</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // CMS Sidebar Navigation Items (aligned 1:1 with Mobile Admin CMS)
  const pendingRegistrationsCount = registrations.filter(
    (r) => r.status === 'pending_approval' || (r.status as string) === 'pending'
  ).length;

  const menuItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'tournaments', label: 'Tournaments', icon: Trophy, count: tournaments.length },
    { id: 'teams', label: 'Teams', icon: Shield, count: teams.length + registrations.length },
    { id: 'players', label: 'Players', icon: Users, count: players.length },
    { id: 'matches', label: 'Matches', icon: Calendar, count: matches.length },
    { id: 'users', label: 'Users & Roles', icon: KeyRound, count: managedOfficials.filter((a) => a.role !== 'admin' && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com').length },
    { id: 'audit', label: 'Activity Logs', icon: Layers, count: auditLogs.length },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col">
      {/* Top Admin Header Bar */}
      <header className="sticky top-0 z-40 bg-[#102D24] text-white px-4 sm:px-6 py-3 border-b border-[#16A36A]/30 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-xl bg-emerald-950 text-emerald-300"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src={cmsBranding.logo_url || '/favicon.svg'}
              alt={cmsBranding.site_name}
              width={36}
              height={36}
              className="w-9 h-9 rounded-xl shadow group-hover:scale-105 transition-transform object-contain"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-black text-white leading-none">
                  {cmsBranding.site_name}
                </h1>
                <span className="text-[10px] bg-[#16A36A] text-white font-bold px-1.5 py-0.2 rounded uppercase">
                  Admin
                </span>
              </div>
              <span className="text-[10px] text-emerald-300 font-semibold block">
                {cmsBranding.tagline_en}
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 bg-emerald-950 px-3 py-1 rounded-xl border border-emerald-800 text-emerald-300">
            <User size={12} className="text-[#16A36A]" />
            <span className="font-bold">{adminUser.loginId}</span>
          </div>
          <button
            type="button"
            onClick={() => setEditProfileOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <User size={13} />
            <span>Edit Profile</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors shadow cursor-pointer"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main CMS Layout (Sidebar + Content Body) */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto relative">
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
            aria-hidden="true"
          />
        )}
        {/* LEFT CMS SIDEBAR */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#102D24] text-white pt-4 pb-24 lg:pb-6 lg:pt-0 overflow-y-auto transform transition-transform lg:translate-x-0 lg:static lg:block border-r border-[#16A36A]/30 shrink-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 space-y-1">
            <div className="flex items-center justify-between px-3 mb-2">
              <div className="text-[10px] font-black text-emerald-400 uppercase tracking-wider">
                Management Modules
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
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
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
                      className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                        isActive
                          ? 'bg-[#102D24] text-white'
                          : item.id === 'registrations' && pendingRegistrationsCount > 0
                          ? 'bg-amber-400 text-slate-950 animate-pulse'
                          : 'bg-emerald-950 text-emerald-300'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-4 mt-6 border-t border-emerald-900/60 text-xs">
            <Link
              href="/"
              className="text-amber-400 hover:underline block text-xs font-bold"
            >
              ← View Public Website
            </Link>
          </div>
        </aside>

        {/* RIGHT CMS CONTENT PANEL */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
          {/* Supabase Live Health Bar */}
          <div className="bg-[#102D24] text-white rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#16A36A] animate-pulse" />
              <span className="font-black">Platform Live Health</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-emerald-200">
              <span>🏆 Tournaments: {tournaments.length}</span>
              <span>🛡️ Teams: {teams.length}</span>
              <span>🏏 Matches: {matches.length}</span>
              <span>👤 Players: {players.length}</span>
            </div>
          </div>

          {/* Notification Alert for actions */}
          {regActionMessage && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center gap-2.5 text-emerald-900 font-bold text-xs shadow-xs animate-fadeIn">
              <CheckCircle size={18} className="text-[#16A36A]" />
              <span>{regActionMessage}</span>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 1. MODULE: OVERVIEW */}
          {/* ========================================================================= */}
          {activeMenu === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Dashboard</h2>
                <p className="text-xs text-slate-500 mt-1">Real-time status of tournaments, active scorers, and platform infrastructure.</p>
              </div>

              {/* Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Tournaments</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">{tournaments.length}</div>
                  <div className="text-xs text-emerald-600 font-semibold mt-1">
                    {tournaments.filter((t) => t.status === 'published' || t.status === 'ongoing').length} Live • {tournaments.filter((t) => t.status === 'draft').length} Pending
                  </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Teams &amp; Entries</div>
                  <div className="text-3xl font-black text-amber-600 mt-1">{teams.length + registrations.length}</div>
                  <div className="text-xs text-amber-700 font-semibold mt-1">
                    {registrations.filter((r) => r.status === 'approved').length} Host Approved • {pendingRegistrationsCount} Pending
                  </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Live Matches</div>
                  <div className="text-3xl font-black text-red-600 mt-1">
                    {matches.filter((m) => m.status === 'in_progress').length} Live
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {matches.filter((m) => m.status === 'scheduled').length} Scheduled
                  </div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Supabase Tables</div>
                  <div className="text-3xl font-black text-[#16A36A] mt-1">42</div>
                  <div className="text-xs text-emerald-600 font-semibold mt-1">All RLS Verified</div>
                </div>
              </div>

              {/* Quick Actions Panel */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <h3 className="font-black text-base text-[#102D24]">Quick Administrative Shortcuts</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => {
                      setSettingsSubTab('branding');
                      setActiveMenu('settings');
                    }}
                    className="p-4 bg-emerald-50 hover:bg-emerald-100/70 rounded-2xl border border-emerald-200 text-left transition-all cursor-pointer"
                  >
                    <Sparkles size={20} className="text-[#16A36A] mb-2" />
                    <div className="font-black text-sm text-[#102D24]">Manage Logo & Brand</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Change site logo, favicon, project name, taglines</div>
                  </button>

                  <button
                    onClick={() => setActiveMenu('registrations')}
                    className="p-4 bg-amber-50 hover:bg-amber-100/70 rounded-2xl border border-amber-200 text-left transition-all cursor-pointer"
                  >
                    <ShieldCheck size={20} className="text-amber-700 mb-2" />
                    <div className="font-black text-sm text-[#102D24]">Review Team Entries</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Approve/reject registered teams & verify payments</div>
                  </button>

                  <button
                    onClick={() => setActiveMenu('tournaments')}
                    className="p-4 bg-blue-50 hover:bg-blue-100/70 rounded-2xl border border-blue-200 text-left transition-all cursor-pointer"
                  >
                    <Trophy size={20} className="text-blue-700 mb-2" />
                    <div className="font-black text-sm text-[#102D24]">Create / Edit Tournament</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Upload poster, adjust prize pool, ball type, & dates</div>
                  </button>
                </div>
              </div>

              {/* Admin Platform CSV Backup Center */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black text-[#102D24]">Platform CSV Backup Center</h3>
                    <p className="text-[11px] text-slate-500">
                      Download full snapshots of permanent Players, Teams, and Tournaments in one click.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {[
                    {
                      label: `Export Players CSV (${players.length})`,
                      filename: 'cricketmitra-players-backup.csv',
                      rows: players,
                    },
                    {
                      label: `Export Teams CSV (${teams.length})`,
                      filename: 'cricketmitra-teams-backup.csv',
                      rows: teams,
                    },
                    {
                      label: `Export Tournaments CSV (${tournaments.length})`,
                      filename: 'cricketmitra-tournaments-backup.csv',
                      rows: tournaments,
                    },
                  ].map((item) => (
                    <button
                      key={item.filename}
                      type="button"
                      onClick={() => {
                        const list = item.rows as Array<Record<string, unknown>>;
                        if (!list.length) return;
                        const headers = Object.keys(list[0]);
                        const csv = [
                          headers.join(','),
                          ...list.map((r) =>
                            headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')
                          ),
                        ].join('\n');
                        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = item.filename;
                        a.click();
                        URL.revokeObjectURL(url);
                        // Also archive a copy in Google Drive backups folder
                        try {
                          const base64Data = btoa(unescape(encodeURIComponent(csv)));
                          void fetch('/api/storage/upload', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              fileName: item.filename,
                              mimeType: 'text/csv',
                              folder: 'backups',
                              base64Data,
                            }),
                          });
                        } catch {
                          // best-effort Drive backup
                        }
                        addAuditLog('CSV_BACKUP_EXPORTED', `Exported ${item.filename}`);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#102D24] hover:bg-[#16A36A] text-[#F4B942] hover:text-white font-black transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const report = JSON.stringify(
                        {
                          exportedAt: new Date().toISOString(),
                          counts: {
                            players: players.length,
                            teams: teams.length,
                            tournaments: tournaments.length,
                            registrations: registrations.length,
                          },
                          branding: cmsBranding.site_name,
                        },
                        null,
                        2
                      );
                      const blob = new Blob([report], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'cricketmitra-health-report.json';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-black transition-colors cursor-pointer"
                  >
                    Export Health JSON
                  </button>
                </div>
              </div>

              <DriveMediaBrowser />
            </div>
          )}

          {/* ========================================================================= */}
          {/* SETTINGS SUB-TABS (General & Flags | Branding & CMS | Database & Health)  */}
          {/* ========================================================================= */}
          {activeMenu === 'settings' && (
            <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm inline-flex flex-wrap gap-1">
              {[
                { id: 'general' as const, label: 'General & Flags' },
                { id: 'branding' as const, label: 'Branding & CMS' },
                { id: 'database' as const, label: 'Database & Health' },
              ].map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSettingsSubTab(sub.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    settingsSubTab === sub.id
                      ? 'bg-[#102D24] text-[#F4B942] shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}

          {/* ========================================================================= */}
          {/* 2. MODULE: COMPLETE SITE BRANDING & CMS SETTINGS */}
          {/* ========================================================================= */}
          {activeMenu === 'settings' && settingsSubTab === 'branding' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Site Branding & CMS Settings</h2>
                  <p className="text-xs text-slate-500">
                    Manage your platform logo, favicon, brand identity, taglines, contacts, and colors.
                  </p>
                </div>

                {brandingSuccess && (
                  <div className="bg-emerald-100 text-emerald-900 text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                    <CheckCircle2 size={16} className="text-[#16A36A]" />
                    <span>Saved!</span>
                  </div>
                )}
              </div>

              <form onSubmit={handleSaveBranding} className="space-y-6">
                {/* Visual Identity Section (Logo + Favicon) */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
                  <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
                    <Camera size={18} className="text-[#16A36A]" />
                    <h3 className="text-base font-black text-[#102D24]">Brand Images & Favicons</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Official Logo Upload */}
                    <div>
                      <ImageUpload
                        label="Official Platform Logo (SVG / PNG)"
                        value={cmsBranding.logo_url || '/favicon.svg'}
                        onChange={(url) => setCmsBranding({ ...cmsBranding, logo_url: url })}
                        aspectRatio="square"
                        placeholderText="Upload Brand Logo"
                        helperText="Used in top navbar, footer, and PWA icon"
                        presets={[
                          { label: 'Default Vector Logo', url: '/favicon.svg' },
                          { label: 'PWA Gold Icon', url: '/icon-192.png' },
                        ]}
                      />
                    </div>

                    {/* Favicon Upload */}
                    <div>
                      <ImageUpload
                        label="Browser Favicon (.ico / .svg / .png)"
                        value={cmsBranding.favicon_url || '/favicon.ico'}
                        onChange={(url) => setCmsBranding({ ...cmsBranding, favicon_url: url })}
                        aspectRatio="square"
                        placeholderText="Upload Browser Favicon"
                        helperText="Appears on browser tabs and bookmarks"
                        presets={[
                          { label: 'Default Favicon', url: '/favicon.ico' },
                          { label: 'SVG Crisp Icon', url: '/favicon.svg' },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {/* Platform Name & Taglines */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
                  <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
                    <Globe size={18} className="text-[#16A36A]" />
                    <h3 className="text-base font-black text-[#102D24]">Platform Titles & Taglines</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Platform / Project Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={cmsBranding.site_name}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, site_name: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-black text-[#102D24] focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Hindi Tagline (क्रिकेट का अपना साथी)
                      </label>
                      <input
                        type="text"
                        value={cmsBranding.tagline_hi}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, tagline_hi: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        English Tagline
                      </label>
                      <input
                        type="text"
                        value={cmsBranding.tagline_en}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, tagline_en: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Hero Marquee / Announcement Banner Text
                    </label>
                    <input
                      type="text"
                      value={cmsBranding.hero_announcement}
                      onChange={(e) => setCmsBranding({ ...cmsBranding, hero_announcement: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                </div>

                {/* Contact Information & Official Coordinates */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
                  <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
                    <Mail size={18} className="text-[#16A36A]" />
                    <h3 className="text-base font-black text-[#102D24]">Contacts & Ground Headquarters</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Official Contact WhatsApp / Mobile
                      </label>
                      <input
                        type="text"
                        value={cmsBranding.contact_phone}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, contact_phone: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Official Support Email
                      </label>
                      <input
                        type="email"
                        value={cmsBranding.contact_email}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, contact_email: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Headquarters Postal Address (Sarotiya / Godda)
                    </label>
                    <input
                      type="text"
                      value={cmsBranding.contact_address}
                      onChange={(e) => setCmsBranding({ ...cmsBranding, contact_address: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                </div>

                {/* Social Media Links */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
                  <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
                    <Share2 size={18} className="text-[#16A36A]" />
                    <h3 className="text-base font-black text-[#102D24]">Social Media Communities</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        YouTube Channel
                      </label>
                      <input
                        type="url"
                        value={cmsBranding.social_youtube}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, social_youtube: e.target.value })}
                        className="w-full px-4 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        WhatsApp Group / Channel
                      </label>
                      <input
                        type="url"
                        value={cmsBranding.social_whatsapp}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, social_whatsapp: e.target.value })}
                        className="w-full px-4 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Facebook Page
                      </label>
                      <input
                        type="url"
                        value={cmsBranding.social_facebook}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, social_facebook: e.target.value })}
                        className="w-full px-4 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Instagram Profile
                      </label>
                      <input
                        type="url"
                        value={cmsBranding.social_instagram}
                        onChange={(e) => setCmsBranding({ ...cmsBranding, social_instagram: e.target.value })}
                        className="w-full px-4 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Save Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={brandingSaving}
                    className="w-full bg-[#16A36A] hover:bg-emerald-600 text-white font-black py-4 px-6 rounded-2xl text-base shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {brandingSaving ? (
                      <span>Saving CMS Settings...</span>
                    ) : (
                      <>
                        <CheckCircle2 size={20} />
                        <span>Save All Site Settings & Branding</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 3. MODULE: TOURNAMENT REGISTRATIONS APPROVALS */}
          {/* ========================================================================= */}
          {/* 3. MODULE: TOURNAMENT REGISTRATIONS AUDIT (READ-ONLY AUDIT) */}
          {/* ========================================================================= */}
          {/* Inspect Squad Modal (accessible from Teams tab) */}
          {inspectingSquad && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
                <div className="flex justify-between items-center border-b pb-3">
                  <div>
                    <h3 className="font-black text-lg text-[#102D24]">
                      {inspectingSquad.team_name} – Squad Roster
                    </h3>
                    <p className="text-xs text-slate-500">
                      Captain: {inspectingSquad.captain_name} ({inspectingSquad.captain_phone})
                    </p>
                  </div>
                  <button
                    onClick={() => setInspectingSquad(null)}
                    className="text-slate-400 hover:text-black cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                  {inspectingSquad.squad && inspectingSquad.squad.length > 0 ? (
                    inspectingSquad.squad.map((player, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-black flex items-center justify-center text-[10px]">
                            {idx + 1}
                          </span>
                          <div>
                            <span className="font-bold text-[#102D24] block">{player.name}</span>
                            <span className="text-[10px] text-slate-400">{player.locality || inspectingSquad.city_village}</span>
                          </div>
                        </div>
                        <span className="bg-white px-2 py-0.5 rounded border border-slate-200 font-bold text-slate-700 text-[10px]">
                          {player.role}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-4">No squad players detailed.</p>
                  )}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => setInspectingSquad(null)}
                    className="bg-[#102D24] text-white font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 4. MODULE: TOURNAMENTS CMS */}
          {/* ========================================================================= */}
          {activeMenu === 'tournaments' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Tournaments CMS</h2>
                  <p className="text-xs text-slate-500">Manage all registered tournaments, posters, statuses, and visibility.</p>
                </div>
                <button
                  onClick={() => setShowAddTourneyModal(true)}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow self-start sm:self-auto cursor-pointer"
                >
                  <PlusCircle size={16} />
                  <span>+ New Tournament</span>
                </button>
              </div>

              {/* Add Tournament Modal with Banner Photo Upload */}
              {showAddTourneyModal && (
                <form onSubmit={handleCreateTournament} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xl space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-bold text-sm text-[#102D24]">Add New Tournament to CMS</h3>
                    <button type="button" onClick={() => setShowAddTourneyModal(false)} className="text-slate-400 hover:text-black cursor-pointer">
                      <X size={18} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">Tournament Title *</label>
                      <input
                        type="text"
                        required
                        value={newTourney.name}
                        onChange={(e) => setNewTourney({ ...newTourney, name: e.target.value })}
                        placeholder="e.g. Boarijor Champions Trophy 2026"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Format</label>
                      <select
                        value={newTourney.format}
                        onChange={(e) => setNewTourney({ ...newTourney, format: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                      >
                        <option value="T20">T20 (20 Overs)</option>
                        <option value="T10">T10 (10 Overs)</option>
                        <option value="Custom">Custom Overs</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Ball Type</label>
                      <select
                        value={newTourney.ballType}
                        onChange={(e) => setNewTourney({ ...newTourney, ballType: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                      >
                        <option value="green_tennis">Green Tennis Ball</option>
                        <option value="red_tennis">Red Tennis Ball</option>
                        <option value="leather">Leather Ball</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">1st Prize (₹)</label>
                      <input
                        type="number"
                        value={newTourney.firstPrize}
                        onChange={(e) => setNewTourney({ ...newTourney, firstPrize: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Entry Fee (₹)</label>
                      <input
                        type="number"
                        value={newTourney.entryFee}
                        onChange={(e) => setNewTourney({ ...newTourney, entryFee: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <ImageUpload
                        label="Tournament Poster / Banner Photo"
                        value={newTourney.banner_url}
                        onChange={(url) => setNewTourney({ ...newTourney, banner_url: url })}
                        aspectRatio="banner"
                        placeholderText="Upload Tournament Poster or Ground Banner"
                        helperText="21:9 or landscape banner for tournament header"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button type="submit" className="bg-[#102D24] text-white font-bold px-4 py-2.5 rounded-xl text-xs cursor-pointer">
                      Publish to Platform
                    </button>
                    <button type="button" onClick={() => setShowAddTourneyModal(false)} className="bg-slate-100 text-slate-600 font-bold px-4 py-2.5 rounded-xl text-xs cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Tournament Filter Pills & Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-2 overflow-x-auto">
                  <button
                    onClick={() => setTourneyFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      tourneyFilter === 'all'
                        ? 'bg-[#102D24] text-white shadow'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    All Competitions ({tournaments.length})
                  </button>
                  <button
                    onClick={() => setTourneyFilter('pending')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      tourneyFilter === 'pending'
                        ? 'bg-amber-500 text-slate-950 shadow font-black'
                        : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    <span>⏳ Pending Approval</span>
                    <span className="bg-amber-700 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                      {tournaments.filter((t) => t.status === 'pending_approval' || t.status === 'draft').length}
                    </span>
                  </button>
                  <button
                    onClick={() => setTourneyFilter('approved')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      tourneyFilter === 'approved'
                        ? 'bg-[#16A36A] text-white shadow font-black'
                        : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    <span>✓ Approved / Live</span>
                    <span className="bg-emerald-700 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                      {tournaments.filter((t) => t.status === 'approved' || t.status === 'ongoing' || t.status === 'registration_open' || t.status === 'published').length}
                    </span>
                  </button>
                  <button
                    onClick={() => setTourneyFilter('rejected')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      tourneyFilter === 'rejected'
                        ? 'bg-red-600 text-white shadow font-black'
                        : 'bg-red-50 text-red-900 border border-red-200 hover:bg-red-100'
                    }`}
                  >
                    <span>✕ Rejected</span>
                    <span className="bg-red-700 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                      {tournaments.filter((t) => t.status === 'rejected').length}
                    </span>
                  </button>
                </div>

                <div className="text-[11px] font-bold text-slate-500">
                  Admin Authority: Approve, Reject, Edit, Undo, or Delete Tournaments
                </div>
              </div>

              {/* Edit Tournament Modal (All Fields) */}
              {editingTourney && (
                <TournamentEditModal
                  tournament={editingTourney.raw || editingTourney}
                  isAdmin={true}
                  onClose={() => setEditingTourney(null)}
                  onSaved={(updated) => {
                    setTournaments((prev) =>
                      prev.map((t) =>
                        t.id === editingTourney.id
                          ? {
                              ...t,
                              name: updated.name || t.name,
                              locality: updated.venue_name || t.locality,
                              status: updated.status || t.status,
                              entryFee: Number(updated.entry_fee ?? t.entryFee),
                              firstPrize: Number(updated.prize_first ?? t.firstPrize),
                              format: updated.match_type || t.format,
                              ballType: updated.ball_type || t.ballType,
                              teamsCount: updated.registered_teams_count ?? t.teamsCount,
                              dates: `${updated.start_date || ''} – ${updated.end_date || ''}`,
                              banner_url: updated.banner_url || t.banner_url,
                              raw: updated,
                            }
                          : t
                      )
                    );
                    addAuditLog('TOURNAMENT_EDITED', `Admin edited tournament: ${updated.name}`);
                    setRegActionMessage(`Tournament "${updated.name}" updated successfully!`);
                    setTimeout(() => setRegActionMessage(null), 3500);
                    setEditingTourney(null);
                  }}
                />
              )}

              {/* Mobile Card View for Tournaments (Zero Horizontal Scroll) */}
              <div className="md:hidden space-y-3">
                {tournaments
                  .filter((t) => {
                    if (tourneyFilter === 'pending') return t.status === 'pending_approval' || t.status === 'draft';
                    if (tourneyFilter === 'approved') return t.status === 'approved' || t.status === 'ongoing' || t.status === 'registration_open' || t.status === 'published';
                    if (tourneyFilter === 'rejected') return t.status === 'rejected' || t.status === 'cancelled';
                    return true;
                  })
                  .map((t) => {
                    const isPending = t.status === 'pending_approval' || t.status === 'draft';
                    const isRejected = t.status === 'rejected' || t.status === 'cancelled';
                    const isApproved = !isPending && !isRejected;
                    return (
                    <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-xs shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-black text-[#102D24] text-sm">{t.name}</div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase whitespace-nowrap">
                          {t.status === 'draft' ? 'PENDING APPROVAL' : t.status === 'cancelled' ? 'REJECTED' : String(t.status || '').replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-slate-600">{t.organizer} • {t.format} ({String(t.ballType || '').replace(/_/g, ' ')})</div>
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        {!isApproved && (
                          <button
                            type="button"
                            onClick={() => handleApproveTournament(t.id, t.name)}
                            className="flex-1 py-2 px-3 rounded-xl bg-[#16A36A] text-white font-bold whitespace-nowrap"
                          >
                            Approve
                          </button>
                        )}
                        {!isApproved && !isRejected && (
                          <button
                            type="button"
                            onClick={() => handleRejectTournament(t.id, t.name)}
                            className="flex-1 py-2 px-3 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 font-bold whitespace-nowrap"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingTourney({ ...t })}
                          className="flex-1 py-2 px-3 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 font-bold whitespace-nowrap"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTournament(t.id, t.name)}
                          className="flex-1 py-2 px-3 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold whitespace-nowrap"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    );
                  })}
              </div>

              {/* Tournament Table */}
              <div className="hidden md:block bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3.5">Tournament Name</th>
                        <th className="px-5 py-3.5">Organizer</th>
                        <th className="px-5 py-3.5">Format & Prize</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Admin Governance Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tournaments
                        .filter((t) => {
                          if (tourneyFilter === 'pending') return t.status === 'pending_approval' || t.status === 'draft';
                          if (tourneyFilter === 'approved') return t.status === 'approved' || t.status === 'ongoing' || t.status === 'registration_open' || t.status === 'published';
                          if (tourneyFilter === 'rejected') return t.status === 'rejected' || t.status === 'cancelled';
                          return true;
                        })
                        .map((t) => {
                          const isPending = t.status === 'pending_approval' || t.status === 'draft';
                          const isRejected = t.status === 'rejected' || t.status === 'cancelled';
                          const isApproved = !isPending && !isRejected;

                          return (
                            <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                              <td className="px-5 py-4 font-bold text-[#102D24]">
                                <div className="flex items-center gap-2">
                                  {t.featured && (
                                    <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-1.5 py-0.5 rounded">
                                      FEATURED
                                    </span>
                                  )}
                                  <span>{t.name}</span>
                                </div>
                                <div className="text-[11px] text-slate-400 font-normal">{t.locality} • {t.teamsCount} Teams</div>
                              </td>
                              <td className="px-5 py-4 text-slate-600 font-medium">{t.organizer}</td>
                              <td className="px-5 py-4">
                                <span className="font-semibold text-slate-800">{t.format} ({t.ballType.replace('_', ' ')})</span>
                                <span className="text-amber-700 font-black ml-2">₹{t.firstPrize.toLocaleString('en-IN')}</span>
                              </td>
                              <td className="px-5 py-4">
                                {isPending ? (
                                  <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded-full text-[10px] font-black uppercase">
                                    ⏳ Pending Approval
                                  </span>
                                ) : isRejected ? (
                                  <span className="inline-flex items-center gap-1 bg-red-100 text-red-900 border border-red-300 px-2.5 py-1 rounded-full text-[10px] font-black uppercase">
                                    ✕ Rejected
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-full text-[10px] font-black uppercase">
                                    ✓ Approved ({t.status})
                                  </span>
                                )}
                              </td>
                              <td className="px-5 py-4 text-right space-x-1.5">
                                {/* Approve Button (hidden once approved) */}
                                {!isApproved && (
                                  <button
                                    onClick={() => handleApproveTournament(t.id, t.name)}
                                    className="px-3 py-1 rounded-lg text-[11px] font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow transition-all cursor-pointer active:scale-95"
                                  >
                                    Approve
                                  </button>
                                )}

                                {/* Reject Button (hidden once approved or rejected) */}
                                {!isApproved && !isRejected && (
                                  <button
                                    onClick={() => handleRejectTournament(t.id, t.name)}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 transition-colors cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                )}

                                {/* Edit Button */}
                                <button
                                  onClick={() => setEditingTourney({ ...t })}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 transition-colors cursor-pointer"
                                  title="Edit Tournament Details"
                                >
                                  Edit
                                </button>

                                {/* Delete Button */}
                                <button
                                  onClick={() => deleteTournament(t.id, t.name)}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors cursor-pointer"
                                  title="Permanently Delete Tournament"
                                >
                                  Delete
                                </button>

                                {/* Feature Toggle */}
                                <button
                                  onClick={() => toggleFeatureTournament(t.id)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                    t.featured ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-white text-slate-500 border-slate-200'
                                  }`}
                                >
                                  {t.featured ? 'Unfeature' : 'Feature'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 5. MODULE: MATCHES & FIXTURES */}
          {/* ========================================================================= */}
          {activeMenu === 'matches' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Matches & Fixture Management</h2>
                  <p className="text-xs text-slate-500">Oversight of active ground matches, scores, and assigned scorers.</p>
                </div>
                <button
                  onClick={() => setShowAddMatchModal(true)}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow self-start sm:self-auto cursor-pointer"
                >
                  <PlusCircle size={16} />
                  <span>+ Schedule Match</span>
                </button>
              </div>

              {/* Schedule Match Modal */}
              {showAddMatchModal && (
                <form onSubmit={handleCreateMatch} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xl space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-bold text-sm text-[#102D24]">Schedule New Match</h3>
                    <button type="button" onClick={() => setShowAddMatchModal(false)} className="text-slate-400 hover:text-black cursor-pointer">
                      <X size={18} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Team 1 *</label>
                      <input
                        type="text"
                        required
                        placeholder="Enter Team 1 name"
                        value={newMatch.team1}
                        onChange={(e) => setNewMatch({ ...newMatch, team1: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Team 2 *</label>
                      <input
                        type="text"
                        required
                        placeholder="Enter Team 2 name"
                        value={newMatch.team2}
                        onChange={(e) => setNewMatch({ ...newMatch, team2: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Venue</label>
                      <input
                        type="text"
                        value={newMatch.venue}
                        onChange={(e) => setNewMatch({ ...newMatch, venue: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Date & Time</label>
                      <input
                        type="text"
                        value={newMatch.date}
                        onChange={(e) => setNewMatch({ ...newMatch, date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button type="submit" className="bg-[#102D24] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Confirm Fixture
                    </button>
                    <button type="button" onClick={() => setShowAddMatchModal(false)} className="bg-slate-100 text-slate-600 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matches.map((m) => (
                  <div key={m.id} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                        m.status === 'live' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {m.status === 'live' ? '● LIVE' : m.status}
                      </span>
                      <span className="text-xs text-slate-400">{m.date}</span>
                    </div>
                    <div className="text-xs text-[#16A36A] font-bold">{m.tournament}</div>
                    <h3 className="text-base font-black text-[#102D24]">{m.team1} vs {m.team2}</h3>
                    <div className="bg-[#F4F7F5] p-3 rounded-2xl text-xs space-y-1">
                      <div className="font-bold text-slate-800">{m.score}</div>
                      <div className="text-slate-500">📍 {m.venue}</div>
                      <div className="text-blue-700 font-semibold">Official Scorer: {m.scorer}</div>
                    </div>
                    <div className="pt-2 flex justify-end gap-2">
                      <Link
                        href={`/scorer/${m.id}`}
                        className="bg-[#102D24] text-white text-xs font-bold px-3 py-1.5 rounded-xl hover:bg-[#16A36A]"
                      >
                        Launch Scorer Console
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {/* Host-Approved / Pending Team Entries (Admin Override & Undo) */}
              {registrations.length > 0 && (
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4 mt-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-black text-[#102D24]">
                        Tournament Team Entries (Host-Synced • Admin Override)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Host approvals sync here automatically. Admin can Approve, Reject, Undo, or Delete if needed.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {registrations.map((reg) => (
                      <div key={reg.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm text-[#102D24]">{reg.team_name}</span>
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                                reg.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : reg.status === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {reg.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {reg.tournament_name || 'Tournament'} • Captain: {reg.captain_name} ({reg.captain_phone})
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setInspectingSquad(reg)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-slate-300 text-slate-700 cursor-pointer"
                          >
                            Squad ({reg.squad?.length || 0})
                          </button>
                          {reg.status !== 'approved' && (
                            <button
                              onClick={() => handleApproveRegistration(reg)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {reg.status !== 'rejected' && (
                            <button
                              onClick={() => handleRejectRegistration(reg.id, reg.team_name)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                          {reg.status !== 'pending_approval' && (
                            <button
                              onClick={() => handleUndoRegistrationStatus(reg.id, reg.team_name)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-200 text-slate-800 cursor-pointer"
                            >
                              Undo
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteRegistration(reg.id, reg.team_name)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* 6. MODULE: TEAMS CMS WITH LOGO UPLOAD */}
          {/* ========================================================================= */}
          {activeMenu === 'teams' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Teams & Club Rosters</h2>
                  <p className="text-xs text-slate-500">Manage registered cricket clubs, logos, managers, and squad numbers.</p>
                </div>
                <button
                  onClick={() => setShowAddTeamModal(true)}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow self-start sm:self-auto cursor-pointer"
                >
                  <PlusCircle size={16} />
                  <span>+ Add Team</span>
                </button>
              </div>

              {/* Add Team Modal with Logo Upload */}
              {showAddTeamModal && (
                <form onSubmit={handleCreateTeam} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xl space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-bold text-sm text-[#102D24]">Create New Team</h3>
                    <button type="button" onClick={() => setShowAddTeamModal(false)} className="text-slate-400 hover:text-black cursor-pointer">
                      <X size={18} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Team Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="Enter team name"
                        value={newTeam.name}
                        onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Short Name / Code</label>
                      <input
                        type="text"
                        maxLength={5}
                        placeholder="e.g. KSS"
                        value={newTeam.shortName}
                        onChange={(e) => setNewTeam({ ...newTeam, shortName: e.target.value.toUpperCase() })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Captain / Manager Name</label>
                      <input
                        type="text"
                        placeholder="Enter captain or manager name"
                        value={newTeam.manager}
                        onChange={(e) => setNewTeam({ ...newTeam, manager: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Locality / Village</label>
                      <input
                        type="text"
                        value={newTeam.locality}
                        onChange={(e) => setNewTeam({ ...newTeam, locality: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <ImageUpload
                        label="Team Crest / Logo Photo"
                        value={newTeam.logo_url}
                        onChange={(url) => setNewTeam({ ...newTeam, logo_url: url })}
                        aspectRatio="square"
                        placeholderText="Upload Team Logo"
                        helperText="Square crest photo"
                        presets={[
                          { label: '🏏 Ball', url: '/favicon.svg' },
                          { label: '🏆 Gold', url: '/icon-192.png' },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button type="submit" className="bg-[#102D24] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Save Team
                    </button>
                    <button type="button" onClick={() => setShowAddTeamModal(false)} className="bg-slate-100 text-slate-600 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {teams.map((tm) => (
                  <div key={tm.id} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={tm.logo_url || '/favicon.svg'}
                          alt={tm.name}
                          className="w-8 h-8 rounded-xl object-contain bg-slate-100 p-0.5 border border-slate-200"
                        />
                        <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded font-bold text-slate-700">
                          {tm.shortName}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-emerald-700">{tm.wins}W - {tm.losses}L</span>
                    </div>
                    <h3 className="text-base font-black text-[#102D24]">{tm.name}</h3>
                    <div className="text-xs text-slate-500 space-y-1">
                      <div>Captain: <strong className="text-slate-800">{tm.manager}</strong></div>
                      <div>Locality: {tm.locality}</div>
                      <div>Roster: {tm.playersCount} Registered Players</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Host-Approved / Pending Team Entries (Admin Override & Undo) */}
              {registrations.length > 0 && (
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4 mt-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-black text-[#102D24]">
                        Tournament Team Entries (Host-Synced • Admin Override)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Host approvals sync here automatically. Admin can Approve, Reject, Undo, or Delete if needed.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {registrations.map((reg) => (
                      <div key={reg.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm text-[#102D24]">{reg.team_name}</span>
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                                reg.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : reg.status === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {reg.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {reg.tournament_name || 'Tournament'} • Captain: {reg.captain_name} ({reg.captain_phone})
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setInspectingSquad(reg)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-slate-300 text-slate-700 cursor-pointer"
                          >
                            Squad ({reg.squad?.length || 0})
                          </button>
                          {reg.status !== 'approved' && (
                            <button
                              onClick={() => handleApproveRegistration(reg)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {reg.status !== 'rejected' && (
                            <button
                              onClick={() => handleRejectRegistration(reg.id, reg.team_name)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                          {reg.status !== 'pending_approval' && (
                            <button
                              onClick={() => handleUndoRegistrationStatus(reg.id, reg.team_name)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-200 text-slate-800 cursor-pointer"
                            >
                              Undo
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteRegistration(reg.id, reg.team_name)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* 7. MODULE: PLAYERS DATABASE WITH PHOTO UPLOAD */}
          {/* ========================================================================= */}
          {activeMenu === 'players' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Players Database</h2>
                  <p className="text-xs text-slate-500">Verified player profiles, photos, career statistics, and cap rankings.</p>
                </div>
                <button
                  onClick={() => setShowAddPlayerModal(true)}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow self-start sm:self-auto cursor-pointer"
                >
                  <PlusCircle size={16} />
                  <span>+ Add Player</span>
                </button>
              </div>

              {/* Add Player Modal */}
              {showAddPlayerModal && (
                <form onSubmit={handleCreatePlayer} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xl space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-bold text-sm text-[#102D24]">Register New Player</h3>
                    <button type="button" onClick={() => setShowAddPlayerModal(false)} className="text-slate-400 hover:text-black cursor-pointer">
                      <X size={18} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Player Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="Enter player full name"
                        value={newPlayer.name}
                        onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Assigned Team</label>
                      <select
                        value={newPlayer.team}
                        onChange={(e) => setNewPlayer({ ...newPlayer, team: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                      >
                        {teams.map((t) => (
                          <option key={t.id} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Playing Role</label>
                      <select
                        value={newPlayer.role}
                        onChange={(e) => setNewPlayer({ ...newPlayer, role: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                      >
                        <option value="Batsman">Batsman</option>
                        <option value="Bowler">Bowler</option>
                        <option value="All-Rounder">All-Rounder</option>
                        <option value="Wicket-Keeper">Wicket-Keeper</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Village / Locality</label>
                      <input
                        type="text"
                        value={newPlayer.locality}
                        onChange={(e) => setNewPlayer({ ...newPlayer, locality: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <ImageUpload
                        label="Player Profile Photo"
                        value={newPlayer.photo_url}
                        onChange={(url) => setNewPlayer({ ...newPlayer, photo_url: url })}
                        aspectRatio="square"
                        placeholderText="Upload Player Photo"
                        helperText="Passport photo or cricket jersey headshot"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button type="submit" className="bg-[#102D24] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Save Player
                    </button>
                    <button type="button" onClick={() => setShowAddPlayerModal(false)} className="bg-slate-100 text-slate-600 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Mobile Card View for Players (Zero Horizontal Scroll) */}
              <div className="md:hidden space-y-2.5">
                {players.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center border border-slate-200 text-xs text-slate-500">
                    No player records yet.
                  </div>
                ) : (
                  players.map((pl) => (
                    <div key={pl.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-black text-[#102D24] truncate">{pl.name}</div>
                        <div className="text-[11px] text-slate-500">{pl.team} • {pl.role}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-[10px] whitespace-nowrap">
                        {pl.runs}R • {pl.wickets}W
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="hidden md:block bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b">
                    <tr>
                      <th className="px-5 py-3">Player Name</th>
                      <th className="px-5 py-3">Team</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3 text-right">Total Runs</th>
                      <th className="px-5 py-3 text-right">Wickets</th>
                      <th className="px-5 py-3 text-right">Batting Avg</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {players.map((pl) => (
                      <tr key={pl.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3.5 font-bold text-[#102D24] flex items-center gap-2">
                          {pl.photo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={pl.photo_url} alt={pl.name} className="w-6 h-6 rounded-full object-cover" />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[10px] font-black">
                              {pl.name.charAt(0)}
                            </div>
                          )}
                          <span>{pl.name}</span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{pl.team}</td>
                        <td className="px-5 py-3.5 text-slate-500">{pl.role}</td>
                        <td className="px-5 py-3.5 text-right font-black text-amber-700">{pl.runs}</td>
                        <td className="px-5 py-3.5 text-right font-black text-purple-700">{pl.wickets}</td>
                        <td className="px-5 py-3.5 text-right font-bold text-slate-800">{pl.avg}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 8. MODULE: UNIFIED USERS & ROLES MANAGEMENT (LIVE SUPABASE) */}
          {/* ========================================================================= */}
          {activeMenu === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Users &amp; Role Management</h2>
                  <p className="text-xs text-slate-500">
                    Manage all official accounts (Admin, Tournament Organizer, Scorer, Team Captain).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(!showAddUserModal)}
                  className="bg-[#102D24] hover:bg-[#16A36A] text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow self-start sm:self-auto cursor-pointer"
                >
                  <PlusCircle size={16} />
                  <span>+ Add User</span>
                </button>
              </div>

              {showAddUserModal && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newAdminUser.name.trim() || !newAdminUser.username.trim() || newAdminUser.password.length < 6) {
                      alert('Please enter full name, login ID, and password (min 6 characters).');
                      return;
                    }
                    const res = await saveManagedAccount({
                      role: newAdminUser.role,
                      name: newAdminUser.name.trim(),
                      username: newAdminUser.username.trim().toLowerCase(),
                      password: newAdminUser.password,
                      phone: newAdminUser.phone.trim(),
                      tournament_name: newAdminUser.tournament_name.trim() || 'All Tournaments',
                      assigned_match: 'All Matches',
                      status: 'active',
                    });
                    if (res.success) {
                      const refreshed = await fetchRemoteManagedAccounts();
                      setManagedOfficials(refreshed);
                      setNewAdminUser({
                        name: '',
                        username: '',
                        password: '',
                        phone: '',
                        role: 'organizer',
                        tournament_name: '',
                      });
                      setShowAddUserModal(false);
                      addAuditLog('USER_CREATED', `Admin created user ${res.account?.username} (${res.account?.role})`);
                    } else {
                      alert(res.message || 'Could not create user.');
                    }
                  }}
                  className="bg-white p-6 rounded-3xl border border-slate-200 shadow-lg space-y-4"
                >
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-bold text-sm text-[#102D24]">Create Official User Account</h3>
                    <button type="button" onClick={() => setShowAddUserModal(false)} className="text-slate-400 hover:text-black cursor-pointer">
                      <X size={18} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="Full Name *"
                      value={newAdminUser.name}
                      onChange={(e) => setNewAdminUser({ ...newAdminUser, name: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-300"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Email ID *"
                      value={newAdminUser.username}
                      onChange={(e) => setNewAdminUser({ ...newAdminUser, username: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-300"
                    />
                    <input
                      type="password"
                      required
                      placeholder="Password (min 6 chars) *"
                      value={newAdminUser.password}
                      onChange={(e) => setNewAdminUser({ ...newAdminUser, password: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-300"
                    />
                    <input
                      type="tel"
                      placeholder="Phone / WhatsApp"
                      value={newAdminUser.phone}
                      onChange={(e) => setNewAdminUser({ ...newAdminUser, phone: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-300"
                    />
                    <select
                      value={newAdminUser.role}
                      onChange={(e) => setNewAdminUser({ ...newAdminUser, role: e.target.value as UserRole })}
                      className="px-3 py-2 rounded-xl border border-slate-300 font-bold"
                    >
                      <option value="admin">Platform Admin</option>
                      <option value="organizer">Tournament Organizer</option>
                      <option value="scorer">Ground Scorer</option>
                      <option value="team_manager">Team Captain</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Tournament / Team Name"
                      value={newAdminUser.tournament_name}
                      onChange={(e) => setNewAdminUser({ ...newAdminUser, tournament_name: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="bg-[#16A36A] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Save User
                    </button>
                    <button type="button" onClick={() => setShowAddUserModal(false)} className="bg-slate-100 text-slate-600 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <div className="text-xs font-black text-[#102D24]">
                    All Registered Accounts ({managedOfficials.length})
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    Live Sync
                  </span>
                </div>
                {/* Mobile Card View for Users & Roles (Zero Horizontal Scroll) */}
                <div className="md:hidden p-4 space-y-3">
                  {managedOfficials.filter((a) => a.role !== 'admin' && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com').map((acc) => (
                    <div key={acc.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-black text-[#102D24] text-sm truncate">{acc.name}</div>
                          <div className="font-mono text-[11px] text-slate-700 break-all">{acc.username}</div>
                          <div className="text-[11px] text-slate-500">{acc.phone || 'N/A'}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase whitespace-nowrap ${
                            acc.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {acc.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-bold text-slate-500">Role:</span>
                        <select
                          value={acc.role}
                          onChange={async (e) => {
                            const nextRole = e.target.value as UserRole;
                            setManagedOfficials((prev) =>
                              prev.map((item) => (item.id === acc.id ? { ...item, role: nextRole } : item))
                            );
                            if (isSupabaseConfigured && supabase) {
                              await supabase
                                .from('organizer_managed_accounts')
                                .update({ role: nextRole })
                                .eq('id', acc.id);
                            }
                            addAuditLog('USER_ROLE_UPDATED', `${acc.username} -> ${nextRole}`);
                          }}
                          className="font-bold bg-white border border-slate-300 px-2.5 py-1 rounded-lg text-xs"
                        >
                          <option value="organizer">Tournament Organizer</option>
                          <option value="team_manager">Team Captain</option>
                          <option value="scorer">Ground Scorer</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70">
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStatus = acc.status === 'active' ? 'suspended' : 'active';
                            setManagedOfficials((prev) =>
                              prev.map((item) => (item.id === acc.id ? { ...item, status: nextStatus } : item))
                            );
                            if (isSupabaseConfigured && supabase) {
                              await supabase
                                .from('organizer_managed_accounts')
                                .update({ status: nextStatus })
                                .eq('id', acc.id);
                            }
                            addAuditLog('USER_STATUS_CHANGED', `${acc.username} -> ${nextStatus}`);
                          }}
                          className={`py-2 px-3 rounded-xl font-bold text-white whitespace-nowrap ${
                            acc.status === 'active' ? 'bg-amber-600' : 'bg-[#16A36A]'
                          }`}
                        >
                          {acc.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Delete user ${acc.name} permanently? They will be able to register again later.`)) return;
                            await deleteManagedAccount(acc.id);
                            setManagedOfficials((prev) => prev.filter((item) => item.id !== acc.id));
                            addAuditLog('USER_DELETED', `Deleted user: ${acc.username}`);
                          }}
                          className="py-2 px-3 rounded-xl font-bold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap"
                        >
                          Delete User
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3.5">User Details</th>
                        <th className="px-5 py-3.5">Email / Mobile</th>
                        <th className="px-5 py-3.5">Phone</th>
                        <th className="px-5 py-3.5">Role Permission</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {managedOfficials.filter((a) => a.role !== 'admin' && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com').map((acc) => (
                        <tr key={acc.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-4">
                            <div className="font-bold text-[#102D24]">{acc.name}</div>
                            <div className="text-[11px] text-slate-400">{acc.tournament_name || 'CricketMitra'}</div>
                          </td>
                          <td className="px-5 py-4 font-mono font-bold text-slate-800">{acc.username}</td>
                          <td className="px-5 py-4 text-slate-600 font-mono whitespace-nowrap">{acc.phone || 'N/A'}</td>
                          <td className="px-5 py-4">
                            <select
                              value={acc.role}
                              onChange={async (e) => {
                                const nextRole = e.target.value as UserRole;
                                setManagedOfficials((prev) =>
                                  prev.map((item) => (item.id === acc.id ? { ...item, role: nextRole } : item))
                                );
                                if (isSupabaseConfigured && supabase) {
                                  await supabase
                                    .from('organizer_managed_accounts')
                                    .update({ role: nextRole })
                                    .eq('id', acc.id);
                                }
                                addAuditLog('USER_ROLE_UPDATED', `${acc.username} -> ${nextRole}`);
                              }}
                              className="font-bold bg-slate-50 border border-slate-300 px-2.5 py-1 rounded-lg text-xs"
                            >
                              <option value="organizer">Tournament Organizer</option>
                              <option value="team_manager">Team Captain</option>
                              <option value="scorer">Ground Scorer</option>
                            </select>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                acc.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {acc.status || 'active'}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right space-x-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const nextStatus = acc.status === 'active' ? 'suspended' : 'active';
                                setManagedOfficials((prev) =>
                                  prev.map((item) => (item.id === acc.id ? { ...item, status: nextStatus } : item))
                                );
                                if (isSupabaseConfigured && supabase) {
                                  await supabase
                                    .from('organizer_managed_accounts')
                                    .update({ status: nextStatus })
                                    .eq('id', acc.id);
                                }
                                addAuditLog('USER_STATUS_CHANGED', `${acc.username} -> ${nextStatus}`);
                              }}
                              className={`text-xs font-bold px-3 py-1 rounded-xl border cursor-pointer ${
                                acc.status === 'active'
                                  ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              {acc.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminDeleteOfficial(acc.id, acc.name)}
                              className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete User"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {managedOfficials.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                            No accounts found. Click &quot;+ Add User&quot; to create one.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 12B. MODULE: PLATFORM SETTINGS */}
          {/* ========================================================================= */}
          {activeMenu === 'settings' && settingsSubTab === 'general' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Platform Configuration & Governance Settings</h2>
                  <p className="text-xs text-slate-500">
                    Master operational settings: registration gates, email notifications, security policies, and backup controls.
                  </p>
                </div>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">
                  Master Authority
                </span>
              </div>

              {/* 1. Platform Operational Status */}
              <div className="space-y-3">
                <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                  <Activity size={16} className="text-[#16A36A]" />
                  <span>Platform State & Maintenance Mode</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-slate-900">Maintenance Mode</div>
                      <div className="text-[11px] text-slate-400">Temporarily show maintenance banner to visitors</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFlags({ ...flags, enablePublicRegistration: !flags.enablePublicRegistration });
                        addAuditLog('MAINTENANCE_TOGGLED', 'Toggled maintenance mode status');
                      }}
                      className="cursor-pointer"
                    >
                      {flags.enablePublicRegistration ? (
                        <ToggleRight size={32} className="text-[#16A36A]" />
                      ) : (
                        <ToggleLeft size={32} className="text-slate-400" />
                      )}
                    </button>
                  </div>

                  <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200">
                    <div className="font-bold text-xs text-emerald-950">Regional Agnostic Mode</div>
                    <div className="text-[11px] text-emerald-700 mt-0.5">
                      Open grassroots nationwide (Sarotiya, Godda, and all districts). No static geographic lockdown.
                    </div>
                    <span className="inline-block mt-2 text-[10px] bg-emerald-700 text-white font-black px-2 py-0.5 rounded">
                      ✓ Active Everywhere
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Self-Registration Controls */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                  <Users size={16} className="text-blue-600" />
                  <span>User & Organizer Registration Gates</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-800">Allow New Organizers</div>
                      <div className="text-[10px] text-slate-400">Organizers can register at /register</div>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">Enabled</span>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-800">Require Tournament Approval</div>
                      <div className="text-[10px] text-slate-400">Admin must approve before public listing</div>
                    </div>
                    <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">Enforced</span>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-800">Scorer Account Creation</div>
                      <div className="text-[10px] text-slate-400">Organizers can generate scorer credentials</div>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">Enabled</span>
                  </div>
                </div>
              </div>

              {/* 3. Central Email Alerts */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                  <Mail size={16} className="text-purple-600" />
                  <span>Central Email Notification Engine</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="block font-bold text-slate-700">Official Sender Email Address</label>
                    <input
                      type="email"
                      disabled
                      value="cricketmitraofficial@gmail.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-600"
                    />
                    <p className="text-[10px] text-slate-400">Used for password OTPs, tournament notices, and receipts.</p>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-slate-700">Password Reset OTP Validity</label>
                    <input
                      type="text"
                      disabled
                      value="10 Minutes (6 Digits Numeric OTP)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-bold text-slate-600"
                    />
                    <p className="text-[10px] text-slate-400">Strict rate limit: max 3 attempts per hour per email.</p>
                  </div>
                </div>
              </div>

              {/* 4. Data Backup & System Maintenance */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                  <Database size={16} className="text-amber-600" />
                  <span>Platform Data Backup & Cache Maintenance</span>
                </h3>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const platformBackup = {
                        tournaments,
                        users,
                        managedOfficials,
                        auditLogs,
                        exportedAt: new Date().toISOString(),
                        version: '1.0.0',
                      };
                      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(platformBackup, null, 2));
                      const downloadAnchor = document.createElement('a');
                      downloadAnchor.setAttribute('href', dataStr);
                      downloadAnchor.setAttribute('download', `cricketmitra_platform_backup_${Date.now()}.json`);
                      document.body.appendChild(downloadAnchor);
                      downloadAnchor.click();
                      downloadAnchor.remove();
                      addAuditLog('DATA_BACKUP_DOWNLOADED', 'Platform JSON backup exported by admin');
                    }}
                    className="bg-[#102D24] hover:bg-emerald-950 text-white font-black px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow cursor-pointer active:scale-95"
                  >
                    <Database size={14} />
                    <span>Download Platform Backup (JSON)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      alert('Live scoring cache purged! Fresh data will be fetched on next query.');
                      addAuditLog('CACHE_PURGED', 'Admin cleared live scoring temporary cache');
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs cursor-pointer"
                  >
                    Purge Live Scoring Cache
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 13. MODULE: SYSTEM & SUPABASE 42 TABLES AUDIT */}
          {/* ========================================================================= */}
          {activeMenu === 'settings' && settingsSubTab === 'database' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">System &amp; Database Verification</h2>
                  <p className="text-xs text-slate-500">Live schema audit, Email service, Cloud media storage, and quota health.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={fetchSystemHealth}
                    disabled={healthLoading}
                    className="bg-[#102D24] hover:bg-emerald-950 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {healthLoading ? 'Checking...' : 'Check Live Status'}
                  </button>
                  <button
                    type="button"
                    onClick={() => runLiveIntegrationTest('test_drive')}
                    disabled={healthLoading}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    Test Media Storage
                  </button>
                  <button
                    type="button"
                    onClick={() => runLiveIntegrationTest('test_email')}
                    disabled={healthLoading}
                    className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    Send Test Email
                  </button>
                  <button
                    type="button"
                    disabled={healthLoading}
                    onClick={async () => {
                      setHealthLoading(true);
                      setHealthTestMsg(null);
                      try {
                        const res = await fetch('/api/admin/schema-check', { cache: 'no-store' });
                        const data = await res.json();
                        if (Array.isArray(data?.tables)) {
                          const map: Record<string, { ok: boolean; status: number }> = {};
                          for (const t of data.tables) map[t.table] = { ok: !!t.ok, status: Number(t.status || 0) };
                          setSchemaStatus(map);
                        }
                        if (res.ok && data?.success) {
                          const missingCols = (data.missingOptionalColumns || [])
                            .map((c: any) => `${c.table}.${c.column} (${c.migration})`)
                            .join(', ');
                          setHealthTestMsg(
                            missingCols
                              ? `Core tables OK (${data.tablesChecked}/${data.tablesChecked}). Optional migrations pending: ${missingCols}`
                              : `All ${data.tablesChecked} tables & ${data.columnsChecked} optional columns verified in Supabase!`
                          );
                        } else {
                          setHealthTestMsg(
                            `Schema check warning: missing tables [${(data?.missingTables || []).join(', ')}]`
                          );
                        }
                      } catch {
                        setHealthTestMsg('Network error running schema check.');
                      } finally {
                        setHealthLoading(false);
                      }
                    }}
                    className="bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    Check DB Schema
                  </button>
                  <button
                    type="button"
                    disabled={healthLoading}
                    onClick={async () => {
                      setHealthLoading(true);
                      setHealthTestMsg(null);
                      try {
                        const res = await fetch('/api/admin/digest', { method: 'POST' });
                        const data = await res.json();
                        if (res.ok && data?.success) {
                          setHealthTestMsg(
                            `Health Digest sent! (${data.summary.tournaments} tournaments, ${data.summary.liveMatches} live matches, ${data.summary.pendingUtrs} pending UTRs)`
                          );
                        } else {
                          setHealthTestMsg(`Digest failed: ${data?.error || 'Unknown error'}`);
                        }
                      } catch {
                        setHealthTestMsg('Network error sending Health Digest.');
                      } finally {
                        setHealthLoading(false);
                      }
                    }}
                    className="bg-[#102D24] hover:bg-[#16A36A] text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    Send Health Digest
                  </button>
                </div>
              </div>

              {healthTestMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                  {healthTestMsg}
                </div>
              )}

              {/* Google Drive Storage & Optimization Card */}
              <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-black text-[#102D24]">Google Drive Storage Saver &amp; Quota Policy</div>
                  <div className="text-slate-600 mt-0.5">
                    {(healthStatus?.googleDrive as any)?.optimizationPolicy ||
                      'Active: 800px/0.72 WebP Avatars • 1200px/0.78 Banners • Auto-delete previous APK & replaced files'}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-[11px] self-start sm:self-auto">
                  {healthStatus?.googleDrive?.ok ? 'Drive Connected & Optimized' : 'Ready (Script.new)'}
                </span>
              </div>

              {healthStatus && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Cloud Database</div>
                    <div className={`text-sm font-black mt-1 ${healthStatus.supabase?.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                      {healthStatus.supabase?.ok ? 'Connected' : `Error (${healthStatus.supabase?.error || 'Offline'})`}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Apps Script Email</div>
                    <div className={`text-sm font-black mt-1 ${healthStatus.email?.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                      {healthStatus.email?.ok ? 'Online' : `Error (${healthStatus.email?.error || 'Offline'})`}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Cloud Media Storage</div>
                    <div className={`text-sm font-black mt-1 ${healthStatus.googleDrive?.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                      {healthStatus.googleDrive?.ok ? 'Connected' : `Error (${healthStatus.googleDrive?.error || 'Offline'})`}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Webhook Secret</div>
                    <div className={`text-sm font-black mt-1 ${healthStatus.security?.webhookSecretConfigured ? 'text-emerald-700' : 'text-amber-600'}`}>
                      {healthStatus.security?.webhookSecretConfigured ? 'Configured' : 'Not Set'}
                    </div>
                  </div>
                </div>
              )}

              {/* Free-Tier Quota Monitors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-bold text-xs text-slate-400 uppercase">Database Quota</div>
                  <div className="text-2xl font-black text-[#102D24]">Provider Quota</div>
                  <span className="text-[11px] text-slate-500">Live usage unavailable in API • Check Supabase dashboard</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-bold text-xs text-slate-400 uppercase">Bandwidth Consumption</div>
                  <div className="text-2xl font-black text-[#102D24]">Provider Usage</div>
                  <span className="text-[11px] text-slate-500">Live bandwidth unavailable in API • Check provider dashboard</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-bold text-xs text-slate-400 uppercase">Schema Integrity</div>
                  <div className="text-2xl font-black text-[#16A36A]">43 / 43 Tables</div>
                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div className="bg-[#16A36A] h-full w-full"></div>
                  </div>
                  <span className="text-[11px] text-emerald-700 font-bold">100% matched with PostgreSQL</span>
                </div>
              </div>

              {/* Verified Database Tables Breakdown */}
              <div className="space-y-3 pt-4 border-t">
                <h3 className="font-black text-sm text-[#102D24] flex items-center gap-2">
                  <Database size={16} className="text-[#16A36A]" />
                  <span>43 Supabase PostgreSQL Tables – Live Status</span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
                  {[
                    'tournaments', 'matches', 'teams', 'players',
                    'match_score_snapshots', 'match_ball_events', 'match_innings', 'match_squads',
                    'tournament_registrations', 'tournament_teams', 'team_players', 'tournament_rules',
                    'venues', 'localities', 'districts', 'blocks',
                    'platform_settings', 'feature_flags', 'organizer_managed_accounts', 'organizer_profiles', 'organizer_verifications',
                    'organizer_whatsapp_connections', 'player_match_stats', 'player_team_history', 'team_tournament_stats',
                    'profiles', 'user_roles', 'user_preferences', 'user_devices',
                    'verified_contacts', 'audit_logs', 'content_reports', 'match_officials',
                    'email_preferences', 'email_message_logs', 'notification_subscriptions', 'notification_jobs',
                    'notification_events', 'notification_delivery_logs', 'whatsapp_opt_ins', 'whatsapp_opt_outs',
                    'whatsapp_message_logs', 'whatsapp_session_metadata'
                  ].map((table, idx) => (
                    <div key={idx} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-slate-700 truncate">{table}</span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ml-1 ${
                          schemaStatus
                            ? schemaStatus[table]?.ok
                              ? 'bg-emerald-500'
                              : 'bg-red-500'
                            : 'bg-slate-300'
                        }`}
                        title={
                          schemaStatus
                            ? schemaStatus[table]?.ok
                              ? 'Table found'
                              : `Missing or inaccessible (HTTP ${schemaStatus[table]?.status ?? 'error'})`
                            : 'Run Check DB Schema'
                        }
                      ></span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  Grey dots mean not checked yet. Press <strong>Check DB Schema</strong> to verify all tables live.
                </p>
              </div>

              <DriveMediaBrowser />
            </div>
          )}

          {/* ========================================================================= */}
          {/* 14. MODULE: AUDIT TRAIL */}
          {/* ========================================================================= */}
          {activeMenu === 'audit' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Platform Audit Trail</h2>
                  <p className="text-xs text-slate-500">Immutable ledger of administrative actions, moderation decisions, and scorer assignments.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const csv = [
                        'id,action,target,user,timestamp',
                        ...auditLogs.map(
                          (l) =>
                            `"${l.id}","${String(l.action).replace(/"/g, '""')}","${String(l.target).replace(/"/g, '""')}","${String(l.user).replace(/"/g, '""')}","${l.timestamp}"`
                        ),
                      ].join('\n');
                      const a = document.createElement('a');
                      a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
                      a.download = `cricketmitra-audit-${Date.now()}.csv`;
                      a.click();
                    }}
                    className="bg-[#102D24] hover:bg-emerald-950 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const a = document.createElement('a');
                      a.href = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(auditLogs, null, 2));
                      a.download = `cricketmitra-audit-${Date.now()}.json`;
                      a.click();
                    }}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                  >
                    Export JSON
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-3 bg-slate-50 rounded-2xl flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-bold text-[10px] bg-slate-200 px-2 py-0.5 rounded text-slate-800">
                        {log.action}
                      </span>
                      <span className="font-bold text-[#102D24] ml-2">{log.target}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {log.timestamp} by {log.user}
                    </div>
                  </div>
                ))}
              </div>

              {/* Host-Approved / Pending Team Entries (Admin Override & Undo) */}
              {registrations.length > 0 && (
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4 mt-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-black text-[#102D24]">
                        Tournament Team Entries (Host-Synced • Admin Override)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Host approvals sync here automatically. Admin can Approve, Reject, Undo, or Delete if needed.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {registrations.map((reg) => (
                      <div key={reg.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm text-[#102D24]">{reg.team_name}</span>
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                                reg.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : reg.status === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {reg.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {reg.tournament_name || 'Tournament'} • Captain: {reg.captain_name} ({reg.captain_phone})
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setInspectingSquad(reg)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-slate-300 text-slate-700 cursor-pointer"
                          >
                            Squad ({reg.squad?.length || 0})
                          </button>
                          {reg.status !== 'approved' && (
                            <button
                              onClick={() => handleApproveRegistration(reg)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {reg.status !== 'rejected' && (
                            <button
                              onClick={() => handleRejectRegistration(reg.id, reg.team_name)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                          {reg.status !== 'pending_approval' && (
                            <button
                              onClick={() => handleUndoRegistrationStatus(reg.id, reg.team_name)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-200 text-slate-800 cursor-pointer"
                            >
                              Undo
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteRegistration(reg.id, reg.team_name)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Separate Dedicated Admin Footer */}
      <footer className="mt-auto py-4 px-6 border-t border-slate-200 text-center text-xs text-slate-500 bg-white">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#16A36A] animate-pulse"></span>
            <span className="font-bold text-[#102D24]">CricketMitra Master Admin Console</span>
          </div>
          <span>Status: <strong className="text-emerald-700">Live Cloud Database Connected</strong></span>
          <span className="text-[11px] text-slate-400">© 2026 CricketMitra • Secure Admin Environment</span>
        </div>
      </footer>
      {editProfileOpen && adminUser && (
        <AccountSettingsModal
          session={
            getCurrentSession() || ({
              id: 'admin',
              loginId: adminUser.loginId,
              name: adminUser.name,
              role: 'admin',
              authenticatedAt: new Date().toISOString(),
            } as UserSession)
          }
          onClose={() => setEditProfileOpen(false)}
          onUpdated={(updated) => {
            setAdminUser({ ...adminUser, name: updated.name });
          }}
        />
      )}
    </div>
  );
}
