'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Trophy,
  Activity,
  Calendar,
  Users,
  Shield,
  Menu,
  X,
  PlusCircle,
  Lock,
  LogOut,
  User,
  LayoutDashboard,
  Home,
  BarChart2,
  ChevronDown,
  Sparkles,
  MapPin,
  Flame,
  Zap,
  Smartphone,
} from 'lucide-react';
import {
  getCurrentSession,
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
  }, [pathname]);

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const handleLogout = () => {
    clearSession();
    setCurrentSession(null);
    setUserDropdownOpen(false);
    window.location.href = '/login';
  };

  const navLinks = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/tournaments', label: 'Tournaments', icon: Trophy },
    { href: '/live', label: 'Live Matches', icon: Activity, isLive: true },
    { href: '/rankings', label: 'Rankings', icon: BarChart2 },
    { href: '/teams', label: 'Teams', icon: Users },
  ];

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return { label: 'Admin', color: 'bg-red-500 text-white border-red-400' };
      case 'organizer':
        return { label: 'Organizer', color: 'bg-emerald-500 text-white border-emerald-400' };
      case 'scorer':
        return { label: 'Scorer', color: 'bg-blue-500 text-white border-blue-400' };
      case 'team_manager':
        return { label: 'Team Captain', color: 'bg-amber-500 text-black border-amber-400' };
      case 'player':
        return { label: 'Player', color: 'bg-purple-500 text-white border-purple-400' };
      default:
        return { label: 'Member', color: 'bg-slate-500 text-white border-slate-400' };
    }
  };

  const roleBadge = currentSession ? getRoleBadge(currentSession.role) : null;
  const userDashboardUrl = currentSession ? getRoleDashboardUrl(currentSession.role) : '/login';

  return (
    <>
      {/* STICKY TOP HEADER */}
      <header className="sticky top-0 z-50 bg-[#102D24]/95 backdrop-blur-md text-white shadow-lg border-b border-[#16A36A]/30 transition-all">
        {/* Top Micro-Bar: Locality & Live Score Snippet */}
        <div className="bg-[#0b1f19] text-[11px] px-3 sm:px-6 py-1.5 text-emerald-300 flex justify-between items-center border-b border-emerald-900/60">
          <div className="flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap">
            <span className="inline-block w-2 h-2 rounded-full bg-[#16A36A] animate-pulse shrink-0"></span>
            <span className="font-semibold text-emerald-200">
              Grassroots Cricket Platform
            </span>
            <span className="hidden md:inline text-emerald-500">•</span>
            <Link
              href="/live"
              className="hidden md:flex items-center gap-1.5 text-amber-300 hover:text-white transition-colors"
            >
              <Flame size={12} className="text-amber-400 animate-bounce" />
              <span>Live Matches & Ball-by-Ball Updates</span>
            </Link>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {currentSession ? (
              <div className="flex items-center gap-2">
                <Link
                  href={userDashboardUrl}
                  className="flex items-center gap-1.5 bg-emerald-950 px-2 py-0.5 rounded-lg border border-emerald-700 text-emerald-200 hover:text-white transition-colors"
                >
                  <span className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded border ${roleBadge?.color}`}>
                    {roleBadge?.label}
                  </span>
                  <span className="font-bold text-xs">{currentSession.name.split(' ')[0]}</span>
                </Link>
                <button
                  onClick={() => setShowAccountModal(true)}
                  className="text-amber-300 hover:text-amber-200 text-[11px] font-semibold"
                >
                  Edit Profile
                </button>
                <button
                  onClick={handleLogout}
                  className="text-red-400 hover:text-red-300 text-[11px] font-semibold"
                >
                  (Sign Out)
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 text-emerald-300 hover:text-amber-300 transition-colors font-bold text-xs"
              >
                <Lock size={12} />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>

        {/* Main Navigation Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand Logo with Official CricketMitra Emblem */}
            <Link href="/" className="flex items-center gap-3 group shrink-0">
              <img
                src={branding.logo_url || '/favicon.svg'}
                alt={branding.site_name}
                width={40}
                height={40}
                className="w-10 h-10 rounded-2xl shadow-lg group-hover:scale-105 transition-transform shrink-0 object-contain"
              />
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-xl font-black tracking-tight text-white">
                    {branding.site_name}
                  </span>
                </div>
                <span className="text-[11px] text-emerald-300 font-medium -mt-0.5 truncate max-w-[200px]">
                  {branding.tagline_en}
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-[#16A36A] text-white shadow-md'
                        : 'text-emerald-100 hover:text-white hover:bg-emerald-900/60'
                    }`}
                  >
                    <Icon size={15} />
                    <span>{link.label}</span>
                    {link.isLive && (
                      <span className="relative flex h-2 w-2 ml-1">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                      </span>
                    )}
                  </Link>
                );
              })}

              {/* Dedicated Portal Link (Only for Logged-In Roles) */}
              {currentSession && (
                <Link
                  href={userDashboardUrl}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    pathname.startsWith('/dashboard') || pathname === '/admin'
                      ? 'bg-amber-500 text-[#102D24] shadow-md font-black'
                      : 'text-amber-300 hover:bg-emerald-900/60'
                  }`}
                >
                  <LayoutDashboard size={15} />
                  <span>
                    {currentSession.role === 'admin'
                      ? 'Admin CMS'
                      : currentSession.role === 'organizer'
                      ? 'Organizer Hub'
                      : currentSession.role === 'scorer'
                      ? 'Scorer Console'
                      : currentSession.role === 'umpire'
                      ? 'Umpire Console'
                      : currentSession.role === 'team_manager'
                      ? 'Team Captain'
                      : 'Player Profile'}
                  </span>
                </Link>
              )}
            </nav>

            {/* Desktop Right CTA */}
            <div className="hidden md:flex items-center gap-3">
              {currentSession?.role === 'organizer' && (
                <Link
                  href="/dashboard/tournaments/new"
                  className="bg-[#16A36A] hover:bg-emerald-500 text-white text-xs font-black px-3.5 py-2 rounded-xl shadow-md transition-all"
                >
                  + Host Tournament
                </Link>
              )}
              {currentSession?.role === 'team_manager' && (
                <Link
                  href="/tournaments/upcoming"
                  className="bg-[#16A36A] hover:bg-emerald-500 text-white text-xs font-black px-3.5 py-2 rounded-xl shadow-md transition-all"
                >
                  Join Tournament
                </Link>
              )}
              <Link
                href="/download"
                className="bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5"
              >
                <Smartphone size={15} />
                <span>Get App</span>
              </Link>
              {currentSession && (currentSession.role === 'organizer' || currentSession.role === 'admin') && (
                <Link
                  href="/dashboard/tournaments/new"
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5 hover:shadow-emerald-900/50"
                >
                  <PlusCircle size={15} />
                  <span>Host Tournament</span>
                </Link>
              )}

              {currentSession && currentSession.role === 'team_manager' && (
                <Link
                  href="/dashboard/team"
                  className="bg-amber-500 hover:bg-amber-400 text-[#102D24] text-xs font-black px-4 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5"
                >
                  <Users size={15} />
                  <span>Squad Management</span>
                </Link>
              )}

              {currentSession && (currentSession.role === 'scorer' || currentSession.role === 'umpire') && (
                <Link
                  href="/dashboard/scorer"
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5"
                >
                  <Activity size={15} />
                  <span>Scoring Matches</span>
                </Link>
              )}

              {currentSession ? (
                <div className="relative">
                  <button
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 bg-[#0b1f19] border border-emerald-800 hover:border-emerald-600 px-3 py-1.5 rounded-xl text-xs font-bold text-white transition-all"
                  >
                    <span className="w-6 h-6 rounded-lg bg-[#16A36A] text-white flex items-center justify-center text-[10px] font-black">
                      {currentSession.name.charAt(0)}
                    </span>
                    <span className="max-w-[100px] truncate">{currentSession.name}</span>
                    <ChevronDown size={14} className="text-emerald-400" />
                  </button>

                  {userDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 text-slate-800 z-50 animate-fadeIn">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <div className="text-xs font-black text-[#102D24]">{currentSession.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">{currentSession.loginId}</div>
                        <span className={`inline-block mt-1 text-[9px] font-black uppercase px-2 py-0.5 rounded ${roleBadge?.color}`}>
                          {roleBadge?.label}
                        </span>
                      </div>
                      <Link
                        href={userDashboardUrl}
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold hover:bg-slate-50 text-slate-700"
                      >
                        <LayoutDashboard size={14} className="text-[#16A36A]" />
                        <span>Open Dashboard</span>
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 text-left border-t border-slate-100"
                      >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    className="bg-transparent border border-emerald-400/60 hover:bg-emerald-900/60 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all shadow"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile Menu Button (min 44x44px touch target) */}
            <div className="flex lg:hidden items-center gap-2">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="w-11 h-11 flex items-center justify-center rounded-xl text-emerald-200 hover:text-white bg-emerald-950/70 border border-emerald-800 focus:outline-none"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Full Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#0b1f19] border-t border-emerald-800 px-4 pt-3 pb-6 space-y-2 animate-fadeIn">
            <div className="text-[10px] font-black text-emerald-400 uppercase tracking-wider px-3 pt-1">
              Menu Navigation
            </div>
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold min-h-[44px] ${
                    isActive
                      ? 'bg-[#16A36A] text-white shadow'
                      : 'text-emerald-100 hover:bg-emerald-900/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} />
                    <span>{link.label}</span>
                  </div>
                  {link.isLive && (
                    <span className="px-2 py-0.5 text-xs bg-red-600 text-white font-extrabold rounded-full animate-pulse">
                      LIVE
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Mobile Role Dashboard (Only when logged in) */}
            {currentSession && (
              <Link
                href={userDashboardUrl}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-black text-amber-300 hover:bg-emerald-900/50 min-h-[44px]"
              >
                <LayoutDashboard size={18} />
                <span>{roleBadge?.label} Dashboard</span>
              </Link>
            )}

            <div className="pt-3 border-t border-emerald-800/80 mt-2 space-y-2">
              {currentSession && (currentSession.role === 'organizer' || currentSession.role === 'admin') && (
                <Link
                  href="/dashboard/tournaments/new"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 bg-[#16A36A] hover:bg-emerald-600 text-white text-sm font-bold py-3 rounded-xl shadow min-h-[44px]"
                >
                  <PlusCircle size={16} />
                  <span>+ Host New Tournament</span>
                </Link>
              )}

              {currentSession && currentSession.role === 'team_manager' && (
                <Link
                  href="/dashboard/team"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#102D24] text-sm font-black py-3 rounded-xl shadow min-h-[44px]"
                >
                  <Users size={16} />
                  <span>Manage Squad</span>
                </Link>
              )}

              {currentSession && (currentSession.role === 'scorer' || currentSession.role === 'umpire') && (
                <Link
                  href="/dashboard/scorer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-black py-3 rounded-xl shadow min-h-[44px]"
                >
                  <Activity size={16} />
                  <span>Scorer Console</span>
                </Link>
              )}

              {currentSession ? (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-red-900/60 hover:bg-red-800 text-red-200 text-xs font-bold py-2.5 rounded-xl min-h-[44px]"
                >
                  <LogOut size={14} />
                  <span>Sign Out ({currentSession.name})</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center bg-[#0b1f19] border border-emerald-700 text-emerald-200 text-xs font-bold py-2.5 rounded-xl min-h-[44px] flex items-center justify-center"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center bg-[#16A36A] text-white text-xs font-bold py-2.5 rounded-xl min-h-[44px] flex items-center justify-center"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* MOBILE BOTTOM NAVIGATION BAR (FIXED ON SMARTPHONES) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#102D24] border-t border-[#16A36A]/40 shadow-2xl safe-area-bottom">
        <div className="grid grid-cols-5 h-16 items-center px-1">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              pathname === '/' ? 'text-[#F4B942]' : 'text-emerald-200/80 hover:text-white'
            }`}
          >
            <Home size={20} />
            <span className="text-[10px] font-bold mt-1">Home</span>
          </Link>

          <Link
            href="/tournaments"
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              pathname.startsWith('/tournament') ? 'text-[#F4B942]' : 'text-emerald-200/80 hover:text-white'
            }`}
          >
            <Trophy size={20} />
            <span className="text-[10px] font-bold mt-1">Tourneys</span>
          </Link>

          {/* Central Live Score Button */}
          <Link
            href="/live"
            className="flex flex-col items-center justify-center -mt-4 group"
          >
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#16A36A] to-[#F4B942] p-0.5 shadow-xl group-active:scale-95 transition-transform">
              <div className="w-full h-full bg-[#102D24] rounded-[14px] flex items-center justify-center">
                <Activity size={22} className="text-red-500 animate-pulse" />
              </div>
            </div>
            <span className="text-[10px] font-black text-amber-300 mt-0.5">Live</span>
          </Link>

          <Link
            href="/rankings"
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              pathname === '/rankings' ? 'text-[#F4B942]' : 'text-emerald-200/80 hover:text-white'
            }`}
          >
            <BarChart2 size={20} />
            <span className="text-[10px] font-bold mt-1">Rankings</span>
          </Link>

          <Link
            href={userDashboardUrl}
            className={`flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
              pathname.startsWith('/dashboard') || pathname === '/admin'
                ? 'text-[#F4B942]'
                : 'text-emerald-200/80 hover:text-white'
            }`}
          >
            <LayoutDashboard size={20} />
            <span className="text-[10px] font-bold mt-1">
              {currentSession
                ? currentSession.role === 'organizer'
                  ? 'Host'
                  : currentSession.role === 'team_manager'
                    ? 'Team'
                    : currentSession.role.charAt(0).toUpperCase() + currentSession.role.slice(1)
                : 'Sign In'}
            </span>
          </Link>
        </div>
      </nav>

      {showAccountModal && currentSession && (
        <AccountSettingsModal
          session={currentSession}
          onClose={() => setShowAccountModal(false)}
          onUpdated={(updated) => setCurrentSession(updated)}
        />
      )}
    </>
  );
}
