'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trophy, Users, Activity, CheckCircle2, ArrowRight, Wallet } from 'lucide-react';
import { getCurrentSession, fetchRemoteManagedAccounts, UserSession } from '../lib/authService';
import { supabase, getTournaments, getAllMatches } from '../lib/supabaseClient';

export default function HomeRoleWidgets() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [stats, setStats] = useState<{
    tournaments: number;
    pendingEvents: number;
    pendingTeams: number;
    approvedTeams: number;
    liveMatches: number;
    upcomingMatches: number;
    totalUsers: number;
    collections: number;
  } | null>(null);

  useEffect(() => {
    const s = getCurrentSession();
    setSession(s);
    if (!s) return;

    Promise.all([
      getTournaments({ includeDrafts: true }),
      getAllMatches(),
      supabase
        ? supabase.from('tournament_registrations').select('id,status,amount_paid,captain_phone,team_name')
        : Promise.resolve({ data: [] }),
      s.role === 'admin' ? fetchRemoteManagedAccounts() : Promise.resolve([]),
    ]).then(([tList, mList, regRes, accList]) => {
      const regs = Array.isArray((regRes as any)?.data) ? (regRes as any).data : [];
      const pendingEvents = tList.filter(
        (t: any) => t.status === 'draft' || t.prize_details?.approval_state === 'pending_approval'
      ).length;
      const pendingTeams = regs.filter(
        (r: any) => r.status !== 'approved' && r.status !== 'rejected'
      ).length;
      const approvedTeams = regs.filter((r: any) => r.status === 'approved').length;
      const collections = regs
        .filter((r: any) => r.status === 'approved')
        .reduce((sum: number, r: any) => sum + (Number(r.amount_paid) || 0), 0);
      const liveMatches = mList.filter((m: any) =>
        ['in_progress', 'toss', 'innings_break', 'super_over'].includes(m.status)
      ).length;
      const upcomingMatches = mList.filter((m: any) => m.status === 'scheduled').length;

      setStats({
        tournaments: tList.length,
        pendingEvents,
        pendingTeams,
        approvedTeams,
        liveMatches,
        upcomingMatches,
        totalUsers: Array.isArray(accList) ? accList.length : 0,
        collections,
      });
    });
  }, []);

  if (!session || !stats) return null;

  const cards =
    session.role === 'admin'
      ? [
          { label: 'Total Events', val: String(stats.tournaments), href: '/admin', icon: Trophy, accent: 'text-[#102D24]' },
          { label: 'Pending Approvals', val: String(stats.pendingEvents), href: '/admin', icon: CheckCircle2, accent: 'text-amber-600' },
          { label: 'Registered Users', val: String(stats.totalUsers), href: '/admin', icon: Users, accent: 'text-[#16A36A]' },
          { label: 'Live & Upcoming', val: `${stats.liveMatches} / ${stats.upcomingMatches}`, href: '/live', icon: Activity, accent: 'text-red-600' },
        ]
      : session.role === 'organizer'
      ? [
          { label: 'My Tournaments', val: String(stats.tournaments), href: '/dashboard?section=tournaments', icon: Trophy, accent: 'text-[#102D24]' },
          { label: 'Pending Teams', val: String(stats.pendingTeams), href: '/dashboard?section=approvals', icon: CheckCircle2, accent: 'text-amber-600' },
          { label: 'Approved Squads', val: String(stats.approvedTeams), href: '/dashboard?section=approvals', icon: Users, accent: 'text-[#16A36A]' },
          { label: 'Collections', val: `₹${stats.collections.toLocaleString('en-IN')}`, href: '/dashboard?section=ledger', icon: Wallet, accent: 'text-[#16A36A]' },
        ]
      : session.role === 'scorer'
      ? [
          { label: 'Live Matches', val: String(stats.liveMatches), href: '/dashboard/scorer', icon: Activity, accent: 'text-red-600' },
          { label: 'Upcoming Fixtures', val: String(stats.upcomingMatches), href: '/dashboard/scorer', icon: Trophy, accent: 'text-[#16A36A]' },
        ]
      : [
          { label: 'Approved Teams', val: String(stats.approvedTeams), href: '/dashboard/team', icon: Users, accent: 'text-[#16A36A]' },
          { label: 'Open Events', val: String(stats.tournaments), href: '/tournaments', icon: Trophy, accent: 'text-[#102D24]' },
          { label: 'Live & Upcoming', val: `${stats.liveMatches} / ${stats.upcomingMatches}`, href: '/live', icon: Activity, accent: 'text-red-600' },
        ];

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#16A36A]">
            {session.role === 'team_manager' ? 'CAPTAIN' : session.role.toUpperCase()} LIVE SNAPSHOT
          </span>
          <h2 className="text-lg font-black text-slate-900">
            Welcome back, {session.name}
          </h2>
        </div>
        <Link
          href={session.role === 'admin' ? '/admin' : session.role === 'scorer' ? '/dashboard/scorer' : '/dashboard'}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#16A36A] hover:underline"
        >
          <span>Manage</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-[#16A36A] transition-colors flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[11px] font-bold uppercase tracking-wider">{c.label}</span>
                <Icon className="w-4 h-4 text-[#16A36A]" />
              </div>
              <div className={`text-2xl font-black ${c.accent}`}>{c.val}</div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
