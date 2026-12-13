'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Shield,
  LayoutDashboard,
  Trophy,
  Users,
  Calendar,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
  RefreshCw,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import {
  getCurrentSession,
  syncSessionFromDb,
  clearSession,
  UserSession,
  ManagedAccount,
  fetchRemoteManagedAccounts,
  deleteManagedAccount,
} from '../../lib/authService';
import {
  supabase,
  getTournaments,
  getAllMatches,
  updateTournamentStatusInDb,
  deleteTournamentInDb,
} from '../../lib/supabaseClient';
import { showWebToast } from '../../lib/toastBus';
import TournamentEditModal from '../../components/TournamentEditModal';
import RoleRestrictedNotice from '../../components/RoleRestrictedNotice';

type AdminTab = 'overview' | 'tournaments' | 'users' | 'matches';

const ADMIN_EMAIL = 'cricketmitraofficial@gmail.com';

export default function SuperAdminPage() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);

  const [tournaments, setTournaments] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [tournamentFilter, setTournamentFilter] = useState<'all' | 'pending' | 'approved' | 'ongoing' | 'completed' | 'rejected'>('all');
  const [editingTournament, setEditingTournament] = useState<any | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tData, aData, mData] = await Promise.all([
        getTournaments(),
        fetchRemoteManagedAccounts(),
        getAllMatches(),
      ]);
      setTournaments(tData);
      setAccounts(
        aData.filter(
          (a) => (a.username || '').trim().toLowerCase() !== ADMIN_EMAIL
        )
      );
      setMatches(mData);
    } catch (e: any) {
      showWebToast('error', 'Load error', e?.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const s = getCurrentSession();
    setSession(s);
    setHydrated(true);
    if (s && s.role === 'admin') {
      loadAll();
      syncSessionFromDb().then((fresh) => {
        if (fresh) setSession(fresh);
      });
    } else {
      setLoading(false);
    }
  }, [loadAll]);

  if (!hydrated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <RefreshCw className="w-6 h-6 text-[#16A36A] animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-2xl font-black text-slate-900">Super Admin Login Required</h1>
        <Link
          href="/login"
          className="inline-flex items-center px-6 py-3 rounded-xl bg-[#16A36A] text-white font-bold text-sm"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  if (session.role !== 'admin') {
    return (
      <RoleRestrictedNotice
        requiredRole="admin"
        roleTitle="Super Admin"
        currentSession={session}
      />
    );
  }

  const pendingTournaments = tournaments.filter(
    (t) =>
      t.status === 'draft' ||
      t.prize_details?.approval_state === 'pending_approval'
  );

  const filteredTournaments = tournaments.filter((t) => {
    const st = (t.status || '').toLowerCase();
    const isPend = st === 'draft' || t.prize_details?.approval_state === 'pending_approval';
    const isRej = st === 'cancelled' || t.prize_details?.approval_state === 'rejected';
    if (tournamentFilter === 'pending') return isPend && !isRej;
    if (tournamentFilter === 'approved') return ['registration_open', 'published'].includes(st);
    if (tournamentFilter === 'ongoing') return st === 'ongoing';
    if (tournamentFilter === 'completed') return st === 'completed';
    if (tournamentFilter === 'rejected') return isRej;
    return true;
  });

  const handleTournamentStatus = async (t: any, status: 'registration_open' | 'cancelled' | 'draft' | 'ongoing' | 'completed') => {
    const approval_state = status === 'draft' ? 'pending_approval' : status === 'cancelled' ? 'rejected' : 'approved';
    try {
      await updateTournamentStatusInDb(t.id, status, { approval_state });
      showWebToast('success', 'Status Updated', `${t.name} is now ${status.replace('_', ' ')}.`);
      await loadAll();
    } catch (e: any) {
      showWebToast('error', 'Update failed', e?.message || 'Error');
    }
  };

  const handleRoleChange = async (acc: ManagedAccount, newRole: string) => {
    if (!supabase) return;
    try {
      const { error } = await supabase
        .from('organizer_managed_accounts')
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq('id', acc.id);
      if (error) throw error;
      showWebToast('success', 'Role Changed', `${acc.name} is now ${newRole}.`);
      await loadAll();
    } catch (e: any) {
      showWebToast('error', 'Role update failed', e?.message || 'Error');
    }
  };

  const handleToggleUserStatus = async (acc: ManagedAccount) => {
    if (!supabase) return;
    const nextStatus = acc.status === 'deactivated' ? 'active' : 'deactivated';
    try {
      const { error } = await supabase
        .from('organizer_managed_accounts')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', acc.id);
      if (error) throw error;
      showWebToast('info', 'Account Updated', `${acc.name} is ${nextStatus}.`);
      await loadAll();
    } catch (e: any) {
      showWebToast('error', 'Status update failed', e?.message || 'Error');
    }
  };

  const handleDeleteUser = async (acc: ManagedAccount) => {
    if (!confirm(`Delete user "${acc.name}" (${acc.username}) permanently?`)) return;
    await deleteManagedAccount(acc.id);
    showWebToast('success', 'User Deleted', `${acc.name} removed. They can re-register anytime.`);
    await loadAll();
  };

  const handleMatchStatus = async (m: any, status: string) => {
    if (!supabase) return;
    try {
      const { error } = await supabase
        .from('matches')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', m.id);
      if (error) throw error;
      showWebToast('success', 'Match Updated', `Match status set to ${status}.`);
      await loadAll();
    } catch (e: any) {
      showWebToast('error', 'Match update failed', e?.message || 'Error');
    }
  };

  const filteredUsers = accounts.filter((a) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      (a.name || '').toLowerCase().includes(q) ||
      (a.username || '').toLowerCase().includes(q) ||
      (a.phone || '').toLowerCase().includes(q) ||
      (a.role || '').toLowerCase().includes(q)
    );
  });

  const navItems: { key: AdminTab; label: string; icon: any; badge?: number }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'tournaments', label: 'Approve Tournaments', icon: Trophy, badge: pendingTournaments.length },
    { key: 'users', label: 'Users & Roles', icon: Users, badge: accounts.length },
    { key: 'matches', label: 'All Matches', icon: Calendar, badge: matches.length },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-6">
          <aside className="lg:w-64 shrink-0">
            <div className="bg-[#102D24] text-white rounded-3xl p-4 shadow-sm space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-emerald-800/70">
                <div className="w-10 h-10 rounded-full bg-[#F4B942] text-[#102D24] flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold truncate">Super Admin</p>
                  <p className="text-[11px] text-emerald-300 truncate">{session.loginId}</p>
                </div>
              </div>

              <div className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTab(item.key)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#16A36A] text-white'
                          : 'text-emerald-100/80 hover:bg-emerald-800/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-black/25 text-[#F4B942] text-[10px] font-black">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="hidden lg:block pt-2 border-t border-emerald-800/70 space-y-2">
                <Link
                  href="/dashboard"
                  className="w-full flex items-center justify-center px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold"
                >
                  Organizer View
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    clearSession();
                    window.location.href = '/login';
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-500/15 text-red-200 hover:bg-red-500/25 text-xs font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>

          <main className="flex-1 min-w-0 space-y-6">
            {loading && tournaments.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                <RefreshCw className="w-6 h-6 text-[#16A36A] animate-spin mx-auto" />
              </div>
            ) : (
              <>
                {tab === 'overview' && (
                  <div className="space-y-6">
                    <h1 className="text-2xl font-black text-slate-900">
                      Platform Super Admin
                    </h1>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        { label: 'Total Events', value: tournaments.length, color: 'text-[#102D24]' },
                        { label: 'Pending Approval', value: pendingTournaments.length, color: 'text-amber-600' },
                        { label: 'Active Users', value: accounts.length, color: 'text-[#16A36A]' },
                        { label: 'Total Matches', value: matches.length, color: 'text-sky-700' },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            {kpi.label}
                          </p>
                          <p className={`text-3xl font-black mt-1 ${kpi.color}`}>{kpi.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'tournaments' && (
                  <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="text-xl font-black text-slate-900">
                        Tournaments ({filteredTournaments.length})
                      </h1>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          { k: 'all', l: 'All' },
                          { k: 'pending', l: `Pending (${pendingTournaments.length})` },
                          { k: 'approved', l: 'Approved' },
                          { k: 'ongoing', l: 'Ongoing' },
                          { k: 'completed', l: 'Completed' },
                          { k: 'rejected', l: 'Rejected' },
                        ] as const).map((f) => (
                          <button
                            key={f.k}
                            type="button"
                            onClick={() => setTournamentFilter(f.k)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                              tournamentFilter === f.k
                                ? 'bg-[#102D24] text-[#F4B942]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {f.l}
                          </button>
                        ))}
                      </div>
                    </div>
                    {filteredTournaments.length === 0 ? (
                      <p className="text-sm text-slate-500">Is filter me koi tournament nahi hai.</p>
                    ) : (
                      <div className="space-y-3">
                        {filteredTournaments.map((t) => {
                          const st = (t.status || '').toLowerCase();
                          const isApproved = ['registration_open', 'published', 'ongoing', 'completed'].includes(st);
                          const isRejected = st === 'cancelled' || t.prize_details?.approval_state === 'rejected';
                          const hasLogo = t.logo_url && (t.logo_url.startsWith('http') || t.logo_url.startsWith('data:image')) && !t.logo_url.includes('/favicon.svg');
                          return (
                          <div
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {hasLogo ? (
                                <img src={t.logo_url} alt={t.name} className="w-11 h-11 rounded-xl object-cover border border-emerald-200 shrink-0" />
                              ) : (
                                <div className="w-11 h-11 rounded-xl bg-[#102D24] text-[#F4B942] font-black text-sm flex items-center justify-center shrink-0">
                                  {(t.name || 'T')[0]}
                                </div>
                              )}
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <Link href={`/tournament/${t.slug}`} className="font-black text-slate-900 hover:text-[#16A36A] text-sm truncate">
                                    {t.name}
                                  </Link>
                                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-extrabold uppercase">
                                    {st === 'draft' ? 'Pending Approval' : st === 'cancelled' ? 'Rejected' : st.replace('_', ' ')}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500">
                                  {t.venue_name} • {t.overs || 10} Overs • Entry: ₹{t.entry_fee || 0}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {isApproved ? (
                                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-[#16A36A] border border-emerald-200 text-xs font-extrabold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approved
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleTournamentStatus(t, 'registration_open')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A36A] text-white text-xs font-bold"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                              )}
                              {!isRejected && (
                                <button
                                  type="button"
                                  onClick={() => handleTournamentStatus(t, 'cancelled')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditingTournament(t)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-bold"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm(`Delete "${t.name}"?`)) return;
                                  await deleteTournamentInDb(t.id);
                                  showWebToast('success', 'Deleted', t.name);
                                  loadAll();
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-xs font-bold"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'users' && (
                  <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="text-xl font-black text-slate-900">
                        Users & Roles ({filteredUsers.length})
                      </h1>
                      <input
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search name, email, phone, role..."
                        className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs w-full sm:w-64"
                      />
                    </div>

                    <div className="space-y-3">
                      {filteredUsers.map((u) => (
                        <div
                          key={u.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50"
                        >
                          <div>
                            <p className="font-black text-slate-900 text-sm">
                              {u.name}{' '}
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white border border-slate-200 ml-1">
                                {u.status || 'active'}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {u.username} • {u.phone || 'No phone'}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={u.role}
                              onChange={(e) => handleRoleChange(u, e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                            >
                              <option value="organizer">Organizer</option>
                              <option value="team_manager">Captain</option>
                              <option value="scorer">Scorer</option>
                              <option value="player">Player</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => handleToggleUserStatus(u)}
                              className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold"
                            >
                              {u.status === 'deactivated' ? 'Activate' : 'Deactivate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-xs font-bold"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'matches' && (
                  <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                    <h1 className="text-xl font-black text-slate-900">
                      All Platform Matches ({matches.length})
                    </h1>
                    {matches.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50"
                      >
                        <div>
                          <p className="font-bold text-slate-900 text-sm">
                            {m.team_a?.name || 'Team A'} vs {m.team_b?.name || 'Team B'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {m.venue} • {m.overs || 10} Overs
                          </p>
                        </div>
                        <select
                          value={m.status || 'scheduled'}
                          onChange={(e) => handleMatchStatus(m, e.target.value)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                        >
                          <option value="scheduled">Scheduled</option>
                          <option value="in_progress">Live</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {editingTournament && (
        <TournamentEditModal
          tournament={editingTournament}
          isAdmin
          onClose={() => setEditingTournament(null)}
          onSaved={() => {
            setEditingTournament(null);
            loadAll();
          }}
        />
      )}
    </div>
  );
}
