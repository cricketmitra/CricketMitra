'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShieldCheck,
  Mail,
  MapPin,
  Heart,
  Lock,
  Trophy,
  Activity,
  Users,
  Smartphone,
  CheckCircle,
  ArrowRight,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { useSiteBranding } from '../lib/brandingContext';

export default function Footer() {
  const pathname = usePathname();
  const { branding } = useSiteBranding();
  const [emailInput, setEmailInput] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSubscribed(true);
    setTimeout(() => {
      setEmailInput('');
      setSubscribed(false);
    }, 4000);
  };

  return (
    <footer className="bg-[#0b1f19] text-white pt-14 pb-24 md:pb-12 border-t border-[#16A36A]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Top Newsletter / Match Alerts Strip */}
        <div className="bg-gradient-to-r from-[#102D24] to-[#0f382c] rounded-3xl p-6 sm:p-8 border border-emerald-800/80 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-[#F4B942] text-[#102D24] font-black px-2 py-0.5 rounded uppercase">
                Instant Updates
              </span>
              <span className="text-xs text-emerald-300 font-semibold">
                Grassroots Cricket Alerts
              </span>
            </div>
            <h3 className="text-xl font-black text-white tracking-tight">
              Get Tournament & Match Notices
            </h3>
            <p className="text-xs text-emerald-200/80 leading-relaxed">
              Receive verified fixture changes, toss updates, and final scores for tournaments directly via email. Zero spam.
            </p>
          </div>

          <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-72">
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Enter your email address"
                className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-emerald-700/80 text-white placeholder-emerald-400/60 text-xs focus:outline-none focus:border-[#F4B942] focus:ring-1 focus:ring-[#F4B942]"
              />
            </div>
            <button
              type="submit"
              className="bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black px-5 py-2.5 rounded-xl shadow transition-all flex items-center justify-center gap-1.5 shrink-0"
            >
              {subscribed ? (
                <>
                  <CheckCircle size={14} className="text-[#F4B942]" />
                  <span>Subscribed!</span>
                </>
              ) : (
                <>
                  <span>Get Alerts</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>
        </div>

        {/* 4 Column Directory Navigation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Col 1: Brand & Ground Community Anchor */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src={branding.logo_url || '/favicon.svg'}
                alt={branding.site_name}
                width={36}
                height={36}
                className="w-9 h-9 rounded-xl shadow shrink-0 object-contain"
              />
              <div>
                <span className="text-lg font-black tracking-tight text-white">{branding.site_name}</span>
                <span className="block text-[10px] text-emerald-400 font-medium">{branding.tagline_en}</span>
              </div>
            </div>

            <p className="text-xs text-emerald-200/80 leading-relaxed">
              {branding.tagline_hi} – Dedicated to local cricket tournament organizers, teams, scorers, and fans. Empowering grassroots sports everywhere.
            </p>

            {branding.contact_address && (
              <div className="bg-[#102D24] p-3 rounded-2xl border border-emerald-800/80 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 text-amber-300 font-bold">
                  <MapPin size={14} className="text-[#16A36A] shrink-0" />
                  <span>Contact & Support</span>
                </div>
                <p className="text-[11px] text-emerald-200 pl-5">
                  {branding.contact_address}
                </p>
              </div>
            )}
          </div>

          {/* Col 2: Cricket Platform Navigation */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Trophy size={14} className="text-[#F4B942]" />
              <span>Tournament Hub</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-emerald-200/90">
              <li>
                <Link href="/tournaments" className="hover:text-amber-300 transition-colors">
                  Tournaments Directory
                </Link>
              </li>
              <li>
                <Link href="/live" className="hover:text-amber-300 transition-colors flex items-center gap-1.5">
                  Live Match Center
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                </Link>
              </li>
              <li>
                <Link href="/rankings" className="hover:text-amber-300 transition-colors">
                  Player & Team Rankings (Caps)
                </Link>
              </li>
              <li>
                <Link href="/teams" className="hover:text-amber-300 transition-colors">
                  Registered Cricket Clubs
                </Link>
              </li>
              <li>
                <Link href="/players" className="hover:text-amber-300 transition-colors">
                  Grassroots Players Directory
                </Link>
              </li>
              <li>
                <Link href="/organizers" className="hover:text-amber-300 transition-colors">
                  Verified Organizers Directory
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Role Management Portals */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Users size={14} className="text-[#16A36A]" />
              <span>Official Portals</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-emerald-200/90">
              <li>
                <Link href="/login?role=organizer" className="hover:text-amber-300 transition-colors">
                  Tournament Host Portal
                </Link>
              </li>
              <li>
                <Link href="/login?role=scorer" className="hover:text-amber-300 transition-colors">
                  Match Scorer Console
                </Link>
              </li>
              <li>
                <Link href="/login?role=team_manager" className="hover:text-amber-300 transition-colors">
                  Team Captain & Squad Center
                </Link>
              </li>
              <li>
                <Link href="/login?role=player" className="hover:text-amber-300 transition-colors">
                  Player Profile & ID Pass
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-amber-300 hover:text-white font-bold flex items-center gap-1">
                  <Lock size={12} />
                  <span>Platform Admin CMS</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Governance & Legal Policies */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#16A36A]" />
              <span>Governance & Policies</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-emerald-200/90">
              <li>
                <Link href="/privacy-policy" className="hover:text-amber-300 transition-colors">
                  Privacy Policy (Contact Protection)
                </Link>
              </li>
              <li>
                <Link href="/terms-and-conditions" className="hover:text-amber-300 transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link href="/notifications/consent" className="hover:text-amber-300 transition-colors">
                  Notification Consent Policy
                </Link>
              </li>
              <li>
                <Link href="/whatsapp-disclosure" className="text-amber-300 hover:text-white font-medium transition-colors">
                  WhatsApp Linked Device Notice
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-amber-300 transition-colors">
                  About CricketMitra Mission
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-amber-300 transition-colors">
                  Field Support & Inquiries
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Android App Download Strip */}
        <div className="bg-[#102D24] rounded-2xl p-4 sm:p-5 border border-[#16A36A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F4B942] text-[#102D24] flex items-center justify-center shrink-0">
              <Smartphone size={20} />
            </div>
            <div>
              <div className="text-sm font-black text-white">CricketMitra Android App (v1.0.3)</div>
              <div className="text-xs text-emerald-300">
                Offline ground scoring, live scorecards &amp; tournament leaderboards
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/download"
              className="bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black px-4 py-2.5 rounded-xl transition-colors"
            >
              Download APK
            </Link>
            <a
              href="https://github.com/cricketmitra/CricketMitra/releases/latest/download/app-release.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-700 text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-1 transition-colors"
            >
              <span>Direct Link</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

        {/* Official Access & Sign In Bar */}
        <div className="bg-[#102D24] rounded-2xl p-4 border border-emerald-800/80 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-300 font-bold">
            <Lock size={14} className="text-[#F4B942]" />
            <span>Authorized Portals:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/login"
              className="bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-800 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors"
            >
              Tournament Host Login
            </Link>
            <Link
              href="/login"
              className="bg-blue-950 hover:bg-blue-900 text-blue-200 border border-blue-800 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors"
            >
              Official Scorer Console
            </Link>
            <Link
              href="/login"
              className="bg-amber-950 hover:bg-amber-900 text-amber-200 border border-amber-800 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors"
            >
              Captain / Squad Portal
            </Link>
            <Link
              href="/admin"
              className="bg-red-950 hover:bg-red-900 text-red-200 border border-red-800 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors"
            >
              Admin Console
            </Link>
          </div>
        </div>

        {/* Bottom Copyright & Community Credit */}
        <div className="pt-6 border-t border-emerald-900/60 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-emerald-400/80">
          <p>© {new Date().getFullYear()} {branding.site_name}. Built for grassroots cricket tournaments.</p>
          <p className="flex items-center gap-1.5">
            Crafted with <Heart size={13} className="text-red-500 fill-red-500" /> for cricket lovers
          </p>
        </div>
      </div>
    </footer>
  );
}
