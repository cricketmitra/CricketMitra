'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Trophy,
  Activity,
  BarChart2,
  Home,
  Menu,
  X,
  User,
  Smartphone,
  PlusCircle,
} from 'lucide-react';
import { useSiteBranding } from '../lib/brandingContext';

export default function Navbar() {
  const pathname = usePathname();
  const { branding } = useSiteBranding();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (pathname?.includes('/overlay')) {
    return null;
  }

  const navLinks = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/tournaments', label: 'Tournaments', icon: Trophy },
    { href: '/live', label: 'Live', icon: Activity, isLive: true },
    { href: '/players', label: 'Players', icon: User },
    { href: '/rankings', label: 'Rankings', icon: BarChart2 },
    { href: '/download', label: 'Get App', icon: Smartphone },
  ];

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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs lg:text-sm font-semibold whitespace-nowrap transition-colors ${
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

          {/* Right Public Actions (No Web Login/Logout) */}
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/tournaments/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4B942] hover:bg-[#e5a72e] text-[#102D24] text-xs sm:text-sm font-black transition-colors whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Host Tournament</span>
            </Link>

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

        {/* Mobile Public Slide-down Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0B221B] border-t border-emerald-800/60 px-4 py-3 space-y-1">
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
              href="/dashboard/tournaments/new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-extrabold bg-[#F4B942] text-[#102D24] mt-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Host Tournament</span>
            </Link>
          </div>
        )}
      </header>

      {/* Public Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 safe-area-bottom">
        <div className="grid grid-cols-5 h-14">
          {[
            { href: '/', label: 'Home', icon: Home },
            { href: '/tournaments', label: 'Events', icon: Trophy },
            { href: '/live', label: 'Live', icon: Activity },
            { href: '/players', label: 'Players', icon: User },
            { href: '/download', label: 'App', icon: Smartphone },
          ].map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname?.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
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
    </>
  );
}
