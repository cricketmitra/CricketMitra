'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Trophy,
  Activity,
  Home,
  Menu,
  X,
  Smartphone,
  BarChart2,
  Users,
  CalendarDays,
  ListChecks,
  Mail,
  PlusCircle,
} from 'lucide-react';
import { useSiteBranding } from '../lib/brandingContext';
import ThemeToggle from './ThemeToggle';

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
    { href: '/matches', label: 'Matches', icon: CalendarDays },
    { href: '/teams', label: 'Teams', icon: Users },
    { href: '/points', label: 'Points', icon: BarChart2 },
    { href: '/results', label: 'Results', icon: ListChecks },
    { href: '/contact', label: 'Contact', icon: Mail },
  ];

  const bottomNav = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/tournaments', label: 'Events', icon: Trophy },
    { href: '/live', label: 'Live', icon: Activity },
    { href: '/matches', label: 'Matches', icon: CalendarDays },
    { href: '/download', label: 'App', icon: Smartphone },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-[var(--brand-emerald)] text-white border-b border-[var(--brand-border)] shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="CricketMitra Home">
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

          <nav className="hidden lg:flex items-center gap-0.5" aria-label="Public navigation">
            {navLinks.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1 px-2 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)] ${
                    active
                      ? 'bg-emerald-800/80 text-[var(--brand-gold)]'
                      : 'text-emerald-100/85 hover:bg-emerald-800/40 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.isLive && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <Link
              href="/download"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[#102D24] text-xs font-black transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              <span>Host in App</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-emerald-100 hover:bg-emerald-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)]"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-[var(--brand-emerald-dark)] border-t border-emerald-800/60 px-4 py-3 max-h-[70vh] overflow-y-auto">
            <nav className="grid grid-cols-2 gap-1.5" aria-label="Mobile public navigation">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)]"
                  >
                    <Icon className="w-4 h-4 text-[var(--brand-gold)]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <Link
              href="/download"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-extrabold bg-[var(--brand-gold)] text-[#102D24] mt-2"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              <span>Get Android App</span>
            </Link>
          </div>
        )}
      </header>

      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--surface)] border-t border-[var(--border)] safe-area-bottom"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-14">
          {bottomNav.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                  active ? 'text-[var(--brand-action)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
