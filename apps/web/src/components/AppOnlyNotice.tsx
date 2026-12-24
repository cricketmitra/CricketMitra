'use client';

import React from 'react';
import Link from 'next/link';
import { Smartphone, Trophy, ArrowRight, Globe } from 'lucide-react';

export default function AppOnlyNotice({ title = 'Manage Everything in the CricketMitra Android App' }: { title?: string }) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="cm-card max-w-lg w-full rounded-3xl p-8 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#102D24] to-[#16A36A] text-[#F4B942] flex items-center justify-center mx-auto shadow-[0_8px_20px_-6px_rgba(16,45,36,0.45)]">
          <Smartphone className="w-8 h-8" />
        </div>
        <div className="space-y-2.5">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#102D24]">{title}</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            CricketMitra Web is a fast public portal for live scores, tournaments, teams, schedules, toss updates,
            points tables, and results. Tournament hosting, squad management, live scoring, and YouTube broadcast
            controls are available only inside the authenticated Android App.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <Link href="/download" className="cm-btn-primary py-3">
            <Smartphone className="w-4 h-4" />
            <span>Download Android App</span>
          </Link>
          <Link href="/tournaments" className="cm-btn-outline py-3">
            <Trophy className="w-4 h-4" />
            <span>Browse Tournaments</span>
          </Link>
        </div>
        <Link
          href="/live"
          className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#102D24] hover:text-[#16A36A]"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Watch Live Matches</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
