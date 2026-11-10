'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowRight, LogIn, LogOut, LayoutDashboard } from 'lucide-react';
import { UserSession, getRoleDashboardUrl, clearSession } from '../lib/authService';

interface RoleRestrictedNoticeProps {
  requiredRole: 'organizer' | 'scorer' | 'team_manager' | 'player' | 'admin';
  roleTitle: string;
  currentSession: UserSession | null;
  children?: React.ReactNode;
}

export default function RoleRestrictedNotice({
  requiredRole,
  roleTitle,
  currentSession,
  children,
}: RoleRestrictedNoticeProps) {
  const isAuthorized =
    currentSession &&
    (currentSession.role === requiredRole || currentSession.role === 'admin');

  if (isAuthorized) {
    return <>{children}</>;
  }

  const handleSwitchAccount = () => {
    clearSession();
    window.location.href = `/login?role=${requiredRole}`;
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200 shadow-inner">
          <ShieldAlert size={32} />
        </div>

        <div>
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
            Role-Based Access Control
          </span>
          <h2 className="text-xl font-black text-[#102D24] mt-2">
            {roleTitle} Access Required
          </h2>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            Yeh section sirf verified <strong>{roleTitle}</strong> ID ke liye reserved hai. Doosre users ya public visitors ke liye yeh dashboard accessible nahi hai.
          </p>
        </div>

        {currentSession ? (
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-1">
            <div className="font-semibold text-slate-400 text-[11px]">Aapka Current Login:</div>
            <div className="font-bold text-[#102D24]">{currentSession.name}</div>
            <div className="text-[11px] font-mono text-emerald-700 font-bold uppercase">
              Role: {currentSession.role}
            </div>
          </div>
        ) : (
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
            Aap abhi kisi bhi official ID se signed in nahi hain.
          </div>
        )}

        <div className="space-y-2.5 pt-2">
          {currentSession ? (
            <>
              <Link
                href={getRoleDashboardUrl(currentSession.role)}
                className="w-full bg-[#102D24] hover:bg-emerald-950 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow transition-all cursor-pointer"
              >
                <LayoutDashboard size={14} />
                <span>Go to My Own Dashboard</span>
                <ArrowRight size={14} />
              </Link>

              <button
                type="button"
                onClick={handleSwitchAccount}
                className="w-full bg-amber-500 hover:bg-amber-400 text-[#102D24] font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <LogOut size={14} />
                <span>Sign In as {roleTitle}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/login?role=${requiredRole}`}
                className="w-full bg-[#102D24] hover:bg-emerald-950 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow transition-all cursor-pointer"
              >
                <LogIn size={14} />
                <span>Sign In with {roleTitle} Account</span>
              </Link>
              <Link
                href="/"
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <span>Return to Homepage</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
