'use client';

import React from 'react';
import Link from 'next/link';
import { Smartphone, ShieldCheck, ArrowRight, Home } from 'lucide-react';

export default function AdminAppOnlyPage() {
  return (
    <div className="min-h-[75vh] bg-[#F4F7F5] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white rounded-2xl border-2 border-slate-200 shadow-sm p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[#102D24] text-[#F4B942] flex items-center justify-center mx-auto">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded bg-emerald-50 text-[#16A36A] text-[11px] font-black uppercase tracking-wider">
            App-First Management
          </span>
          <h1 className="text-2xl font-black text-[#102D24]">
            Admin &amp; Ground Management Sirf Android App Me Hai
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tournament approvals, Team approvals, Match scheduling, Live ball-by-ball scoring aur TV broadcast controls sabhi CricketMitra Android App ke andar milte hain. Website par sirf public scores, tournaments, players aur onboarding available hai.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/download"
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white text-sm font-black shadow-sm"
          >
            <Smartphone className="w-4 h-4" />
            <span>Download Android App</span>
          </Link>
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
          >
            <Home className="w-4 h-4" />
            <span>Public Home</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
