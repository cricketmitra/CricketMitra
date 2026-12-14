'use client';

import React from 'react';
import Link from 'next/link';
import { Smartphone, Trophy, ArrowRight, Globe } from 'lucide-react';

export default function AppOnlyNotice({ title = 'Manage Everything in the CricketMitra Android App' }: { title?: string }) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white rounded-3xl border-2 border-slate-200 shadow-lg p-7 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[#102D24] text-[#F4B942] flex items-center justify-center mx-auto shadow">
          <Smartphone className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-black text-[#102D24]">{title}</h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            CricketMitra Web is now a fast public portal for live scores, tournaments, players, and rankings.
            Organizers can host new tournaments and Captains can join teams directly on Web — all dashboard controls,
            squad management, live scoring, and YouTube broadcast run inside the Android App.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <Link
            href="/download"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black"
          >
            <Smartphone className="w-4 h-4" />
            <span>Download Android App</span>
          </Link>
          <Link
            href="/dashboard/tournaments/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black"
          >
            <Trophy className="w-4 h-4" />
            <span>Host Tournament</span>
          </Link>
        </div>
        <Link
          href="/tournaments"
          className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#102D24] hover:text-[#16A36A]"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Browse Public Tournaments</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
