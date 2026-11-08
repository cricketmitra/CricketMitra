'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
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
import { UserRole } from '../../lib/authService';

export default function AdminCMSPage() {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);

  // Login Gate state
  const [inputLoginId, setInputLoginId] = useState('');
  const [inputPassword, setInputPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // CMS Sidebar State
  const [activeMenu, setActiveMenu] = useState<
    'overview' | 'tournaments' | 'matches' | 'users' | 'organizers' | 'scorers' | 'teams' | 'players' | 'geography' | 'notifications' | 'system' | 'audit'
  >('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');

  // --- STATE FOR CMS MODULES ---

  // 1. Tournaments
  const [tournaments, setTournaments] = useState([
    {
      id: 't1',
      name: 'Sarotiya Premier League 2026 (Season 4)',
      organizer: 'Sarotiya Youth Cricket Club',
      locality: 'Sarotiya (814165)',
      status: 'ongoing',
      teamsCount: 16,
      format: 'T20',
      featured: true,
      entryFee: 1500,
      firstPrize: 51000,
      dates: '01 Nov – 15 Nov 2026',
    },
    {
      id: 't2',
      name: 'Mahagama Champions Trophy 2026',
      organizer: 'Mahagama Sports Association',
      locality: 'High School Ground, Mahagama',
      status: 'registration_open',
      teamsCount: 8,
      format: 'T10',
      featured: false,
      entryFee: 1000,
      firstPrize: 31000,
      dates: '18 Nov – 26 Nov 2026',
    },
    {
      id: 't3',
      name: 'Godda District Rural Cup 2026',
      organizer: 'Sarotiya Youth Cricket Club',
      locality: 'Godda Town Stadium',
      status: 'published',
      teamsCount: 24,
      format: 'T20',
      featured: false,
      entryFee: 2000,
      firstPrize: 75000,
      dates: '03 Dec – 14 Dec 2026',
    },
  ]);
  const [showAddTourneyModal, setShowAddTourneyModal] = useState(false);
  const [newTourney, setNewTourney] = useState({ name: '', format: 'T20', locality: 'Sarotiya', firstPrize: 25000, entryFee: 1000 });

  // 2. Matches & Fixtures
  const [matches, setMatches] = useState([
    {
      id: 'm1',
      matchNumber: 'Match 7 (Group A)',
      tournament: 'Sarotiya Premier League 2026',
      team1: 'Mahagama Royals',
      team2: 'Sarotiya Super Kings',
      score: '164/7 vs 118/3 (12.2 ov)',
      venue: 'Gandhi Maidan, Sarotiya',
      scorer: 'Md. Imran',
      status: 'live',
      date: 'Today, 10:00 AM',
    },
    {
      id: 'm2',
      matchNumber: 'Match 8 (Group B)',
      tournament: 'Sarotiya Premier League 2026',
      team1: 'Urjanagar Blasters',
      team2: 'Godda Warriors',
      score: 'Scheduled',
      venue: 'Gandhi Maidan, Sarotiya',
      scorer: 'Rajesh Kumar',
      status: 'scheduled',
      date: 'Today, 02:30 PM',
    },
    {
      id: 'm3',
      matchNumber: 'Match 6 (Group A)',
      tournament: 'Sarotiya Premier League 2026',
      team1: 'Sarotiya Super Kings',
      team2: 'Urjanagar Blasters',
      score: 'SSK won by 4 wickets',
      venue: 'Gandhi Maidan, Sarotiya',
      scorer: 'Md. Imran',
      status: 'completed',
      date: 'Yesterday',
    },
  ]);

  // 3. Users & Roles
  const [users, setUsers] = useState([
    { id: 'u1', name: 'Platform Administrator', email: 'admin@cricketmitra.in', phone: '+91 98765 43210', role: 'admin' as UserRole, status: 'active', locality: 'Godda' },
    { id: 'u2', name: 'Sarotiya Youth Club Admin', email: 'organizer@sarotiya.com', phone: '+91 98765 43211', role: 'organizer' as UserRole, status: 'active', locality: 'Sarotiya' },
    { id: 'u3', name: 'Md. Imran (Scorer)', email: 'scorer@cricketmitra.in', phone: '+91 98765 43212', role: 'scorer' as UserRole, status: 'active', locality: 'Mahagama' },
    { id: 'u4', name: 'Aman Verma (SSK Captain)', email: 'manager@sarotiya.in', phone: '+91 98765 43213', role: 'team_manager' as UserRole, status: 'active', locality: 'Sarotiya' },
    { id: 'u5', name: 'Vicky Singh (Top Batsman)', email: 'player@cricketmitra.in', phone: '+91 98765 43214', role: 'player' as UserRole, status: 'active', locality: 'Sarotiya' },
    { id: 'u6', name: 'Rahul Ansari (Bowler)', email: 'rahul.ansari@gmail.com', phone: '+91 98765 43220', role: 'player' as UserRole, status: 'active', locality: 'Mahagama' },
    { id: 'u7', name: 'Sachin Yadav (All-Rounder)', email: 'sachin.y@gmail.com', phone: '+91 98765 43221', role: 'player' as UserRole, status: 'active', locality: 'Urjanagar' },
  ]);

  // 4. Organizers Directory
  const [organizers, setOrganizers] = useState([
    { id: 'o1', name: 'Sarotiya Youth Cricket Club', contact: 'Sanjay Kumar (+91 98765 43211)', locality: 'Sarotiya (814165)', verified: true, tournamentsHosted: 4, status: 'active' },
    { id: 'o2', name: 'Mahagama Sports Association', contact: 'Ramesh Yadav (+91 98765 43212)', locality: 'Mahagama Bazar', verified: true, tournamentsHosted: 2, status: 'active' },
    { id: 'o3', name: 'Banka Rural Cricket Committee', contact: 'Vikram Jha (+91 98765 43299)', locality: 'Banka, Bihar', verified: false, tournamentsHosted: 0, status: 'pending_verification' },
  ]);

  // 5. Scorers & Ground Allocation
  const [scorers, setScorers] = useState([
    { id: 'sc1', name: 'Md. Imran', phone: '+91 98765 43212', locality: 'Mahagama', assignedMatch: 'SPL Match 7 (Live)', state: 'active_scoring' },
    { id: 'sc2', name: 'Rajesh Kumar', phone: '+91 98765 43215', locality: 'Sarotiya', assignedMatch: 'SPL Match 8 (Upcoming)', state: 'standby' },
    { id: 'sc3', name: 'Praveen Das', phone: '+91 98765 43216', locality: 'Godda', assignedMatch: 'None (Available)', state: 'available' },
  ]);

  // 6. Teams Directory
  const [teams, setTeams] = useState([
    { id: 'tm1', name: 'Sarotiya Super Kings', shortName: 'SSK', manager: 'Aman Verma', locality: 'Sarotiya (814165)', playersCount: 15, wins: 3, losses: 0, status: 'approved' },
    { id: 'tm2', name: 'Mahagama Royals', shortName: 'MR', manager: 'Rizwan Ahmad', locality: 'Mahagama Bazar', playersCount: 14, wins: 2, losses: 1, status: 'approved' },
    { id: 'tm3', name: 'Urjanagar Blasters', shortName: 'UB', manager: 'Suresh Soren', locality: 'Urjanagar Colony', playersCount: 13, wins: 1, losses: 2, status: 'approved' },
    { id: 'tm4', name: 'Godda Warriors', shortName: 'GW', manager: 'Deepak Roy', locality: 'Godda Town', playersCount: 14, wins: 0, losses: 3, status: 'approved' },
  ]);

  // 7. Players Directory
  const [players, setPlayers] = useState([
    { id: 'pl1', name: 'Vicky Singh', team: 'Sarotiya Super Kings', role: 'Batsman', runs: 385, wickets: 0, avg: '42.7', verified: true },
    { id: 'pl2', name: 'Aman Kumar', team: 'Sarotiya Super Kings', role: 'All-Rounder', runs: 342, wickets: 14, avg: '38.0', verified: true },
    { id: 'pl3', name: 'Rahul Ansari', team: 'Mahagama Royals', role: 'Bowler', runs: 68, wickets: 22, avg: '12.4', verified: true },
    { id: 'pl4', name: 'Sachin Yadav', team: 'Urjanagar Blasters', role: 'Bowler', runs: 94, wickets: 15, avg: '15.6', verified: true },
    { id: 'pl5', name: 'Prince Tiwari', team: 'Kahalgaon Tigers', role: 'Batsman', runs: 310, wickets: 0, avg: '38.7', verified: true },
  ]);

  // 8. Coverage Localities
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

  // 9. Feature Flags & System Limits
  const [flags, setFlags] = useState({
    enableExperimentalWhatsapp: false,
    enableEmailNotifications: true,
    enablePublicRegistration: true,
    enableOfflineScorerSync: true,
    enableStrictRateLimiting: true,
  });

  // 10. Audit Logs
  const [auditLogs, setAuditLogs] = useState([
    { id: 'l1', action: 'TOURNAMENT_FEATURED', target: 'SPL 2026', user: 'admin@cricketmitra.in', timestamp: '5 mins ago' },
    { id: 'l2', action: 'SCORER_ASSIGNMENT', target: 'Md. Imran -> SPL Match 7', user: 'admin@cricketmitra.in', timestamp: '25 mins ago' },
    { id: 'l3', action: 'ORGANIZER_VERIFIED', target: 'Sarotiya Youth Cricket Club', user: 'admin@cricketmitra.in', timestamp: '1 hour ago' },
    { id: 'l4', action: 'LOCALITY_ENABLED', target: 'Banka Sadar (Bihar)', user: 'admin@cricketmitra.in', timestamp: '3 hours ago' },
  ]);

  // Auth bootstrap
  useEffect(() => {
    setAdminUser(getAdminSession());
    setCheckedAuth(true);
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
      setLoginError('Invalid Admin Login ID or Password.');
    }
  };

  const handleLogout = () => {
    clearAdminSession();
    setAdminUser(null);
  };

  // Helper actions
  const toggleFeatureTournament = (id: string) => {
    setTournaments((prev) =>
      prev.map((t) => (t.id === id ? { ...t, featured: !t.featured } : t))
    );
  };

  const updateTournamentStatus = (id: string, newStatus: string) => {
    setTournaments((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t))
    );
    addAuditLog('TOURNAMENT_STATUS', `${id} changed to ${newStatus}`);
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

  const toggleLocalityActive = (id: string) => {
    setCoverageAreas((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  };

  const toggleOrganizerVerify = (id: string) => {
    setOrganizers((prev) =>
      prev.map((o) => (o.id === id ? { ...o, verified: !o.verified } : o))
    );
  };

  const addAuditLog = (action: string, target: string) => {
    setAuditLogs((prev) => [
      { id: `l-${Date.now()}`, action, target, user: adminUser?.loginId || 'admin', timestamp: 'Just now' },
      ...prev,
    ]);
  };

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTourney.name.trim()) return;

    setTournaments([
      {
        id: `t-${Date.now()}`,
        name: newTourney.name.trim(),
        organizer: 'Platform Admin',
        locality: newTourney.locality,
        status: 'published',
        teamsCount: 16,
        format: newTourney.format,
        featured: false,
        entryFee: Number(newTourney.entryFee),
        firstPrize: Number(newTourney.firstPrize),
        dates: 'Upcoming Season',
      },
      ...tournaments,
    ]);
    setNewTourney({ name: '', format: 'T20', locality: 'Sarotiya', firstPrize: 25000, entryFee: 1000 });
    setShowAddTourneyModal(false);
    addAuditLog('TOURNAMENT_CREATED', newTourney.name);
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

  if (!checkedAuth) {
    return <div className="p-12 text-center text-sm font-semibold text-slate-500">Checking credentials...</div>;
  }

  // If not authenticated, show Admin Login Gate
  if (!adminUser) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-red-100 text-red-700 rounded-2xl mx-auto flex items-center justify-center">
              <Shield size={28} />
            </div>
            <h1 className="text-2xl font-black text-[#102D24] tracking-tight">
              Platform Admin Gateway
            </h1>
            <p className="text-xs text-slate-500">
              CMS control center for platform administrators.
            </p>
          </div>

          <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs space-y-1">
            <div className="font-bold text-red-900 flex items-center gap-1.5">
              <KeyRound size={14} />
              <span>Admin Credentials</span>
            </div>
            <p className="text-[11px] text-red-800">
              Login ID: <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold">admin@cricketmitra.in</code><br />
              Password: <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold">Admin@CricketMitra2026</code>
            </p>
            <button
              type="button"
              onClick={() => {
                setInputLoginId('admin@cricketmitra.in');
                setInputPassword('Admin@CricketMitra2026');
                setLoginError('');
              }}
              className="mt-1 text-[11px] font-bold text-red-700 hover:text-red-900 underline block"
            >
              Click here to Auto-fill Admin Credentials
            </button>
          </div>

          {loginError && (
            <div className="p-3 bg-red-100 text-red-800 text-xs font-semibold rounded-xl">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4 text-xs sm:text-sm">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Admin Login ID</label>
              <input
                type="text"
                required
                value={inputLoginId}
                onChange={(e) => setInputLoginId(e.target.value)}
                placeholder="admin@cricketmitra.in"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Admin Password</label>
              <input
                type="password"
                required
                value={inputPassword}
                onChange={(e) => setInputPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-red-700 hover:bg-red-800 text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2"
            >
              <Shield size={16} />
              <span>Unlock Admin CMS</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // CMS Sidebar Navigation Items
  const menuItems = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'tournaments', label: 'Tournaments CMS', icon: Trophy, count: tournaments.length },
    { id: 'matches', label: 'Matches & Fixtures', icon: Calendar, count: matches.length },
    { id: 'users', label: 'Users & Roles', icon: Users, count: users.length },
    { id: 'organizers', label: 'Organizers Directory', icon: Building2, count: organizers.length },
    { id: 'scorers', label: 'Scorer Allocations', icon: Activity, count: scorers.length },
    { id: 'teams', label: 'Teams & Rosters', icon: Shirt, count: teams.length },
    { id: 'players', label: 'Players Database', icon: UserCheck, count: players.length },
    { id: 'geography', label: 'Coverage Localities', icon: MapPin, count: coverageAreas.length },
    { id: 'notifications', label: 'Notification Center', icon: Bell },
    { id: 'system', label: 'System & Cost Limits', icon: Settings },
    { id: 'audit', label: 'Audit Trail', icon: Layers, count: auditLogs.length },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col">
      {/* Top CMS Header */}
      <header className="bg-[#102D24] text-white px-4 sm:px-6 py-3 flex items-center justify-between border-b border-[#16A36A]/40 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-1.5 rounded-lg bg-emerald-950 text-emerald-200"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center font-black text-white text-sm shadow">
              ⚙️
            </span>
            <div>
              <div className="text-sm font-black tracking-tight flex items-center gap-2">
                <span>CricketMitra CMS</span>
                <span className="text-[10px] bg-red-500 text-white font-bold px-1.5 py-0.2 rounded uppercase">
                  Admin Master
                </span>
              </div>
              <p className="text-[10px] text-emerald-300">Platform Management System</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 bg-emerald-950 px-3 py-1 rounded-xl border border-emerald-800 text-emerald-300">
            <User size={12} className="text-[#16A36A]" />
            <span className="font-bold">{adminUser.loginId}</span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white font-bold px-3 py-1.5 rounded-xl transition-colors shadow"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main CMS Layout (Sidebar + Content Body) */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {/* LEFT CMS SIDEBAR */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-64 bg-[#102D24] text-white pt-16 lg:pt-0 transform transition-transform lg:translate-x-0 lg:static lg:block border-r border-[#16A36A]/30 shrink-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 space-y-1">
            <div className="text-[10px] font-black text-emerald-400 uppercase tracking-wider px-3 mb-2">
              Management Modules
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
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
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
            <div className="text-[10px] font-bold text-slate-400 uppercase">Locality Anchor</div>
            <div className="text-emerald-300 font-semibold text-[11px]">
              📍 Sarotiya, Mahagama (814165)<br />
              Godda, Jharkhand
            </div>
            <Link
              href="/"
              className="text-amber-400 hover:underline block text-[11px] font-bold pt-2"
            >
              ← View Public Website
            </Link>
          </div>
        </aside>

        {/* RIGHT CMS CONTENT PANEL */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
          {/* 1. MODULE: OVERVIEW */}
          {activeMenu === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Platform Command Overview</h2>
                <p className="text-xs text-slate-500 mt-1">Real-time status of tournaments, active scorers, and free-tier infrastructure.</p>
              </div>

              {/* Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Tournaments</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">{tournaments.length}</div>
                  <div className="text-xs text-emerald-600 font-semibold mt-1">1 Ongoing (SPL 2026)</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Live Matches</div>
                  <div className="text-3xl font-black text-red-600 mt-1">1 Live</div>
                  <div className="text-xs text-slate-500 mt-1">1 Scheduled Today</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Registered Users</div>
                  <div className="text-3xl font-black text-[#16A36A] mt-1">{users.length}</div>
                  <div className="text-xs text-slate-500 mt-1">Across 5 System Roles</div>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-400 uppercase">Active Localities</div>
                  <div className="text-3xl font-black text-[#102D24] mt-1">{coverageAreas.length}</div>
                  <div className="text-xs text-slate-500 mt-1">Godda, Mahagama & Bihar</div>
                </div>
              </div>

              {/* Quick Actions Panel */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider">
                  Quick CMS Actions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => {
                      setActiveMenu('tournaments');
                      setShowAddTourneyModal(true);
                    }}
                    className="p-4 bg-emerald-50 hover:bg-emerald-100 rounded-2xl border border-emerald-200 text-left transition-colors"
                  >
                    <Trophy size={20} className="text-[#16A36A] mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">+ Create Tournament</div>
                    <div className="text-[11px] text-slate-500">Publish new local cricket cup</div>
                  </button>

                  <button
                    onClick={() => {
                      setActiveMenu('geography');
                      setShowAddLocModal(true);
                    }}
                    className="p-4 bg-blue-50 hover:bg-blue-100 rounded-2xl border border-blue-200 text-left transition-colors"
                  >
                    <MapPin size={20} className="text-blue-600 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">+ Add Coverage Area</div>
                    <div className="text-[11px] text-slate-500">Expand to new village or block</div>
                  </button>

                  <button
                    onClick={() => setActiveMenu('users')}
                    className="p-4 bg-amber-50 hover:bg-amber-100 rounded-2xl border border-amber-200 text-left transition-colors"
                  >
                    <Users size={20} className="text-amber-600 mb-2" />
                    <div className="font-bold text-xs text-[#102D24]">Manage User Roles</div>
                    <div className="text-[11px] text-slate-500">Promote organizers & scorers</div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. MODULE: TOURNAMENTS CMS */}
          {activeMenu === 'tournaments' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Tournaments CMS</h2>
                  <p className="text-xs text-slate-500">Manage all registered tournaments, statuses, and visibility.</p>
                </div>
                <button
                  onClick={() => setShowAddTourneyModal(true)}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow self-start sm:self-auto"
                >
                  <PlusCircle size={16} />
                  <span>+ Add Tournament</span>
                </button>
              </div>

              {/* Add Tournament Modal */}
              {showAddTourneyModal && (
                <form onSubmit={handleCreateTournament} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-lg space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-bold text-sm text-[#102D24]">Add New Tournament to CMS</h3>
                    <button type="button" onClick={() => setShowAddTourneyModal(false)} className="text-slate-400 hover:text-black">
                      <X size={18} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Tournament Title</label>
                      <input
                        type="text"
                        required
                        value={newTourney.name}
                        onChange={(e) => setNewTourney({ ...newTourney, name: e.target.value })}
                        placeholder="e.g. Boarijor Champions Cup"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Format</label>
                      <select
                        value={newTourney.format}
                        onChange={(e) => setNewTourney({ ...newTourney, format: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      >
                        <option value="T20">T20 (20 Overs)</option>
                        <option value="T10">T10 (10 Overs)</option>
                        <option value="Custom">Custom Overs</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">1st Prize (₹)</label>
                      <input
                        type="number"
                        value={newTourney.firstPrize}
                        onChange={(e) => setNewTourney({ ...newTourney, firstPrize: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="bg-[#102D24] text-white font-bold px-4 py-2 rounded-xl text-xs">
                      Publish to Platform
                    </button>
                    <button type="button" onClick={() => setShowAddTourneyModal(false)} className="bg-slate-100 text-slate-600 font-bold px-4 py-2 rounded-xl text-xs">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Tournament Table */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3.5">Tournament Name</th>
                        <th className="px-5 py-3.5">Organizer</th>
                        <th className="px-5 py-3.5">Format & Prize</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">CMS Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tournaments.map((t) => (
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
                            <span className="text-[11px] text-slate-400 block font-normal">{t.locality}</span>
                          </td>
                          <td className="px-5 py-4 text-slate-600">{t.organizer}</td>
                          <td className="px-5 py-4 text-slate-700 font-semibold">
                            {t.format} • ₹{t.firstPrize.toLocaleString()}
                          </td>
                          <td className="px-5 py-4">
                            <select
                              value={t.status}
                              onChange={(e) => updateTournamentStatus(t.id, e.target.value)}
                              className="font-bold px-2 py-1 rounded-lg text-[11px] uppercase bg-slate-100 border border-slate-300"
                            >
                              <option value="published">Published</option>
                              <option value="registration_open">Registration Open</option>
                              <option value="ongoing">Ongoing</option>
                              <option value="completed">Completed</option>
                              <option value="suspended">Suspended</option>
                            </select>
                          </td>
                          <td className="px-5 py-4 text-right space-x-2">
                            <button
                              onClick={() => toggleFeatureTournament(t.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                t.featured ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-white text-slate-600 border-slate-200'
                              }`}
                            >
                              {t.featured ? 'Unfeature' : 'Feature'}
                            </button>
                            <button
                              onClick={() => updateTournamentStatus(t.id, 'suspended')}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200"
                            >
                              Suspend
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. MODULE: MATCHES & FIXTURES */}
          {activeMenu === 'matches' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Matches & Fixture Management</h2>
                <p className="text-xs text-slate-500">Oversight of active ground matches, scores, and assigned scorers.</p>
              </div>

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
                        href={`/scorer/m1111111-1111-1111-1111-111111111111`}
                        className="bg-[#102D24] text-white text-xs font-bold px-3 py-1.5 rounded-xl hover:bg-[#16A36A]"
                      >
                        Inspect Scorer Console
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. MODULE: USERS & ROLES */}
          {activeMenu === 'users' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Users & Role Permissions</h2>
                <p className="text-xs text-slate-500">Assign roles (Admin, Organizer, Scorer, Team Captain, Player) and suspend accounts.</p>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3.5">User Details</th>
                        <th className="px-5 py-3.5">Phone</th>
                        <th className="px-5 py-3.5">Role Permission</th>
                        <th className="px-5 py-3.5">Account Status</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-4">
                            <div className="font-bold text-[#102D24]">{u.name}</div>
                            <div className="text-[11px] text-slate-400">{u.email}</div>
                          </td>
                          <td className="px-5 py-4 text-slate-600 font-mono">{u.phone}</td>
                          <td className="px-5 py-4">
                            <select
                              value={u.role}
                              onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                              className="font-bold bg-slate-50 border border-slate-300 px-2.5 py-1 rounded-lg text-xs"
                            >
                              <option value="admin">Platform Admin</option>
                              <option value="organizer">Tournament Organizer</option>
                              <option value="scorer">Match Scorer</option>
                              <option value="team_manager">Team Captain</option>
                              <option value="player">Player</option>
                            </select>
                          </td>
                          <td className="px-5 py-4">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              u.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {u.status}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              onClick={() => toggleUserStatus(u.id)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                                u.status === 'active' ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. MODULE: ORGANIZERS */}
          {activeMenu === 'organizers' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Organizers Directory</h2>
                <p className="text-xs text-slate-500">Verify club credentials and grant tournament hosting privileges.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {organizers.map((org) => (
                  <div key={org.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        org.verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {org.verified ? '✓ Verified Club' : 'Pending Review'}
                      </span>
                      <span className="text-xs text-slate-400">{org.tournamentsHosted} Hosted</span>
                    </div>
                    <h3 className="font-black text-base text-[#102D24]">{org.name}</h3>
                    <p className="text-xs text-slate-500">{org.contact}</p>
                    <p className="text-xs text-slate-400">📍 {org.locality}</p>
                    <div className="pt-2 border-t">
                      <button
                        onClick={() => toggleOrganizerVerify(org.id)}
                        className="text-xs font-bold text-[#16A36A] hover:underline"
                      >
                        {org.verified ? 'Revoke Verified Badge' : 'Grant Verified Status'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. MODULE: SCORERS */}
          {activeMenu === 'scorers' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Scorers Allocation</h2>
                <p className="text-xs text-slate-500">Monitor ground scorer connectivity and assign matches.</p>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F7F5] text-slate-500 font-bold border-b">
                    <tr>
                      <th className="px-5 py-3">Scorer Name</th>
                      <th className="px-5 py-3">Contact</th>
                      <th className="px-5 py-3">Locality</th>
                      <th className="px-5 py-3">Assigned Match</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scorers.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4 font-bold text-[#102D24]">{s.name}</td>
                        <td className="px-5 py-4 text-slate-600">{s.phone}</td>
                        <td className="px-5 py-4 text-slate-500">{s.locality}</td>
                        <td className="px-5 py-4 font-bold text-[#16A36A]">{s.assignedMatch}</td>
                        <td className="px-5 py-4 text-right">
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                            {s.state}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7. MODULE: TEAMS */}
          {activeMenu === 'teams' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Teams & Club Rosters</h2>
                <p className="text-xs text-slate-500">Manage registered cricket clubs, managers, and squad numbers.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {teams.map((tm) => (
                  <div key={tm.id} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded font-bold text-slate-700">
                        {tm.shortName}
                      </span>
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
            </div>
          )}

          {/* 8. MODULE: PLAYERS */}
          {activeMenu === 'players' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">Players Database</h2>
                <p className="text-xs text-slate-500">Verified player profiles, career statistics, and cap rankings.</p>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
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
                        <td className="px-5 py-3.5 font-bold text-[#102D24]">{pl.name}</td>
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

          {/* 9. MODULE: GEOGRAPHY */}
          {activeMenu === 'geography' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-[#102D24]">Coverage Localities & Jurisdictions</h2>
                  <p className="text-xs text-slate-500">Initial anchor: Sarotiya (814165) • Expandable dynamically across Jharkhand & Bihar.</p>
                </div>
                <button
                  onClick={() => setShowAddLocModal(true)}
                  className="bg-[#102D24] hover:bg-[#16A36A] text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow self-start sm:self-auto"
                >
                  <PlusCircle size={16} />
                  <span>+ Add Locality</span>
                </button>
              </div>

              {showAddLocModal && (
                <form onSubmit={handleCreateLocality} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-lg space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-bold text-sm text-[#102D24]">Add Locality to Platform Coverage</h3>
                    <button type="button" onClick={() => setShowAddLocModal(false)} className="text-slate-400 hover:text-black">
                      <X size={18} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Locality Name</label>
                      <input
                        type="text"
                        required
                        value={newLoc.name}
                        onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })}
                        placeholder="e.g. Boarijor"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Block</label>
                      <input
                        type="text"
                        value={newLoc.block}
                        onChange={(e) => setNewLoc({ ...newLoc, block: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                      <input
                        type="text"
                        value={newLoc.pin}
                        onChange={(e) => setNewLoc({ ...newLoc, pin: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">State</label>
                      <select
                        value={newLoc.state}
                        onChange={(e) => setNewLoc({ ...newLoc, state: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
                      >
                        <option value="Jharkhand">Jharkhand</option>
                        <option value="Bihar">Bihar</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="bg-[#16A36A] text-white font-bold px-4 py-2 rounded-xl text-xs">
                      Save Locality
                    </button>
                    <button type="button" onClick={() => setShowAddLocModal(false)} className="bg-slate-100 text-slate-600 font-bold px-4 py-2 rounded-xl text-xs">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {coverageAreas.map((area) => (
                  <div key={area.id} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-sm text-[#102D24]">
                        <span>{area.name}</span>
                        <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono">
                          {area.pin}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{area.block}, {area.district} ({area.state})</p>
                    </div>
                    <button
                      onClick={() => toggleLocalityActive(area.id)}
                      className="p-1 text-slate-600 hover:text-black"
                    >
                      {area.active ? <ToggleRight size={28} className="text-[#16A36A]" /> : <ToggleLeft size={28} className="text-slate-300" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. MODULE: NOTIFICATIONS */}
          {activeMenu === 'notifications' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-2xl font-black text-[#102D24]">Notification Dispatch & Policy Center</h2>
              <p className="text-xs text-slate-500">Broadcast official alerts to tournament organizers and teams.</p>
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-2 text-xs text-emerald-950">
                <div className="font-bold">Automated Email Gateway Active (100% Delivery)</div>
                <p>Transactional emails are dispatched for tournament registration confirmations, schedule alterations, and final results.</p>
              </div>
            </div>
          )}

          {/* 11. MODULE: SYSTEM & COST LIMITS */}
          {activeMenu === 'system' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div>
                <h2 className="text-2xl font-black text-[#102D24]">System Settings & Free-Tier Guardrails</h2>
                <p className="text-xs text-slate-500">Protect Supabase and Vercel accounts from exceeding free quotas.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-bold text-xs text-slate-400 uppercase">Supabase PostgreSQL Quota</div>
                  <div className="text-2xl font-black text-[#102D24]">42 MB / 500 MB</div>
                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div className="bg-[#16A36A] h-full w-[8.4%]"></div>
                  </div>
                  <span className="text-[11px] text-slate-500">8.4% used • Free tier healthy</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-bold text-xs text-slate-400 uppercase">Bandwidth Consumption</div>
                  <div className="text-2xl font-black text-[#102D24]">1.2 GB / 5.0 GB</div>
                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div className="bg-amber-500 h-full w-[24%]"></div>
                  </div>
                  <span className="text-[11px] text-slate-500">24% used • Configurable ISR caching active</span>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t">
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <div className="text-xs font-bold text-slate-700">Decoupled WhatsApp Linked Device Worker</div>
                  <button onClick={() => setFlags({ ...flags, enableExperimentalWhatsapp: !flags.enableExperimentalWhatsapp })}>
                    {flags.enableExperimentalWhatsapp ? <ToggleRight size={28} className="text-[#16A36A]" /> : <ToggleLeft size={28} className="text-slate-400" />}
                  </button>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <div className="text-xs font-bold text-slate-700">Offline SQLite Scorer Sync Engine</div>
                  <button onClick={() => setFlags({ ...flags, enableOfflineScorerSync: !flags.enableOfflineScorerSync })}>
                    {flags.enableOfflineScorerSync ? <ToggleRight size={28} className="text-[#16A36A]" /> : <ToggleLeft size={28} className="text-slate-400" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 12. MODULE: AUDIT TRAIL */}
          {activeMenu === 'audit' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-2xl font-black text-[#102D24]">Platform Audit Trail</h2>
              <p className="text-xs text-slate-500">Immutable ledger of administrative actions, moderation decisions, and scorer assignments.</p>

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
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
