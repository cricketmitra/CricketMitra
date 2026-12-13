'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Trophy,
  Activity,
  BarChart2,
  Home,
  Menu,
  X,
  LogOut,
  User,
  LayoutDashboard,
  Shield,
  Smartphone,
  ChevronDown,
  Lock,
} from 'lucide-react';
import {
  getCurrentSession,
  syncSessionFromDb,
  clearSession,
  UserSession,
  getRoleDashboardUrl,
} from '../lib/authService';
import { useSiteBranding } from '../lib/brandingContext';
import AccountSettingsModal from './AccountSettingsModal';

export default function Navbar() {
  const pathname = usePathname();
  const { branding } = useSiteBranding();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentSession, setCurrentSession] = useState<UserSession | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);

  useEffect(() => {
    setCurrentSession(getCurrentSession());
    syncSessionFromDb().then((fresh) => {
      if (fresh) setCurrentSession(fresh);
    });
  }, [pathname]);

  if (pathname?.includes('/overlay')) {
    return null;
  }

  const handleLogout = () => {
    clearSession();
    setCurrentSession(null);
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    window.location.href = '/login';
  };

  const navLinks = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/tournaments', label: 'Tournaments', icon: Trophy },
    { href: '/live', label: 'Live', icon: Activity, isLive: true },
    { href: '/rankings', label: 'Rankings', icon: BarChart2 },
    { href: '/download', label: 'Get App', icon: Smartphone },
  ];

  const roleLabel = (role?: string) => {
    switch (role) {
      case 'admin':
        return 'Admin';
      case 'organizer':
        return 'Organizer';
      case 'scorer':
        return 'Scorer';
      case 'team_manager':
        return 'Captain';
      default:
        return 'Member';
    }
  };

  const dashboardHref = currentSession ? getRoleDashboardUrl(currentSession.role) : '/login';

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#102D24] text-white border-b border-emerald-900/60 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={branding.logo_url || '/icon.svg'}
              alt="CricketMitra"
              className="w-8 h-8 rounded-lg object-cover bg-emerald-900 border border-emerald-700/60"
            />
            <div className="leading-tight">
              <span className="font-extrabold text-base tracking-tight text-white block">
                {branding.site_name || 'CricketMitra'}
              </span>
              <span className="text-[10px] text-emerald-300/80 font-medium hidden sm:block">
                Your Cricket, Your Community
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname?.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-emerald-800/80 text-[#F4B942]'
                      : 'text-emerald-100/85 hover:bg-emerald-800/40 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.isLive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {currentSession ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((v) => !v)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-900/90 hover:bg-emerald-800 border border-emerald-700/70 text-sm font-semibold transition-colors"
                >
                  <span className="w-6 h-6 rounded-full bg-[#F4B942] text-[#102D24] font-black text-xs flex items-center justify-center uppercase">
                    {(currentSession.name || 'U')[0]}
                  </span>
                  <span className="hidden sm:inline max-w-[120px] truncate">
                    {currentSession.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-950/80 text-[#F4B942] text-[10px] font-extrabold uppercase tracking-wide">
                    {roleLabel(currentSession.role)}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-emerald-300" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white text-slate-900 shadow-xl border border-slate-200 py-1.5 z-50">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {currentSession.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {currentSession.loginId}
                      </p>
                    </div>
                    <Link
                      href={dashboardHref}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      <LayoutDashboard className="w-4 h-4 text-emerald-600" />
                      Dashboard Console
                    </Link>
                    {currentSession.role === 'admin' && (
                      <Link
                        href="/admin"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <Shield className="w-4 h-4 text-amber-600" />
                        Super Admin
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        setShowAccountModal(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 text-left"
                    >
                      <User className="w-4 h-4 text-slate-500" />
                      Edit Profile
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 text-left border-t border-slate-100 mt-1"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A36A] hover:bg-[#128254] text-white text-sm font-bold transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Login</span>
                </Link>
                <Link
                  href="/register"
                  className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl bg-[#F4B942] hover:bg-[#e5a72e] text-[#102D24] text-sm font-extrabold transition-colors"
                >
                  Register
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-emerald-100 hover:bg-emerald-800/60"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-down Menu (Strictly Role-Scoped) */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0B221B] border-t border-emerald-800/60 px-4 py-3 space-y-1">
            {!currentSession ? (
              <>
                {navLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800/50"
                    >
                      <Icon className="w-4 h-4 text-[#F4B942]" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center px-3 py-2.5 rounded-xl text-sm font-extrabold bg-[#F4B942] text-[#102D24] mt-2"
                >
                  Create Account
                </Link>
              </>
            ) : (
              <div className="space-y-1">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800/50"
                >
                  <Home className="w-4 h-4 text-[#F4B942]" />
                  <span>Home Dashboard</span>
                </Link>
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold bg-[#16A36A] text-white"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Workspace ({roleLabel(currentSession.role)})</span>
                </Link>
                {(currentSession.role === 'organizer' || currentSession.role === 'admin') && (
                  <>
                    <Link
                      href="/dashboard?section=tournaments"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800/50"
                    >
                      <Trophy className="w-4 h-4 text-[#F4B942]" />
                      <span>Tournaments &amp; Host</span>
                    </Link>
                    <Link
                      href="/dashboard?section=approvals"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800/50"
                    >
                      <Activity className="w-4 h-4 text-emerald-300" />
                      <span>Team Approvals &amp; Fixtures</span>
                    </Link>
                  </>
                )}
                {currentSession.role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800/50"
                  >
                    <Shield className="w-4 h-4 text-[#F4B942]" />
                    <span>Super Admin (Approve &amp; Users)</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowAccountModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800/50 text-left"
                >
                  <User className="w-4 h-4 text-emerald-300" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-300 hover:bg-red-950/50 text-left"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Role-Based Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 safe-area-bottom">
        <div className="grid grid-cols-5 h-14">
          {(!currentSession
            ? [
                { href: '/', label: 'Home', icon: Home },
                { href: '/tournaments', label: 'Events', icon: Trophy },
                { href: '/live', label: 'Matches', icon: Activity },
                { href: '/rankings', label: 'Rankings', icon: BarChart2 },
                { href: '/login', label: 'Login', icon: User },
              ]
            : currentSession.role === 'admin'
            ? [
                { href: '/', label: 'Home', icon: Home },
                { href: '/admin', label: 'Approve', icon: Shield },
                { href: '/dashboard?section=approvals', label: 'Teams', icon: Trophy },
                { href: '/live', label: 'Matches', icon: Activity },
                { href: '/dashboard?section=profile', label: 'Profile', icon: User },
              ]
            : currentSession.role === 'organizer'
            ? [
                { href: '/', label: 'Home', icon: Home },
                { href: '/dashboard?section=tournaments', label: 'Events', icon: Trophy },
                { href: '/dashboard?section=approvals', label: 'Approvals', icon: LayoutDashboard },
                { href: '/live', label: 'Matches', icon: Activity },
                { href: '/dashboard?section=profile', label: 'Profile', icon: User },
              ]
            : currentSession.role === 'scorer'
            ? [
                { href: '/', label: 'Home', icon: Home },
                { href: '/dashboard/scorer', label: 'Scorer', icon: Activity },
                { href: '/live', label: 'Matches', icon: BarChart2 },
                { href: '/tournaments', label: 'Events', icon: Trophy },
                { href: '/login', label: 'Profile', icon: User },
              ]
            : [
                { href: '/', label: 'Home', icon: Home },
                { href: '/tournaments', label: 'Events', icon: Trophy },
                { href: '/dashboard/team', label: 'My Team', icon: LayoutDashboard },
                { href: '/live', label: 'Matches', icon: Activity },
                { href: '/dashboard?section=profile', label: 'Profile', icon: User },
              ]
          ).map((item) => {
            const baseHref = item.href.split('?')[0];
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname?.startsWith(baseHref);
            const Icon = item.icon;
            return (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                  active ? 'text-[#16A36A]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {showAccountModal && currentSession && (
        <AccountSettingsModal
          onClose={() => setShowAccountModal(false)}
          session={currentSession}
          onUpdated={(updated) => setCurrentSession(updated)}
        />
      )}
    </>
  );
}
