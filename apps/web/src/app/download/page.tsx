import React from 'react';
import Link from 'next/link';
import {
  Smartphone,
  Download,
  WifiOff,
  Trophy,
  Zap,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

export const metadata = {
  title: 'Download CricketMitra Android App (APK)',
  description:
    'Download the official CricketMitra Android APK for offline ball-by-ball scoring, live scorecards, tournament leaderboards, and team management.',
};

const APK_DIRECT_URL =
  'https://github.com/cricketmitra/CricketMitra/releases/latest/download/app-release.apk';
const RELEASES_PAGE_URL =
  'https://github.com/cricketmitra/CricketMitra/releases';

export default function DownloadAppPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Hero Card */}
      <div className="bg-[#102D24] text-white rounded-3xl p-6 sm:p-10 border-2 border-emerald-800 shadow-xl flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-2 bg-[#16A36A] text-white text-xs font-black px-3 py-1 rounded-full uppercase">
            <Smartphone size={14} />
            <span>Official Android App • v1.0.6 (Fresh Build • Lightweight)</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            CricketMitra Android App Download Karein
          </h1>

          <p className="text-emerald-200 text-sm leading-relaxed">
            Ground par bina internet ke bhi ball-by-ball scoring karein (SQLite Offline Sync), live scorecard dekhein, aur tournaments manage karein — 100% Free, bina kisi PRO paywall ke.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={APK_DIRECT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#F4B942] hover:bg-amber-400 text-[#102D24] font-black text-sm px-6 py-3.5 rounded-2xl shadow-lg transition-all active:scale-95"
            >
              <Download size={18} />
              <span>Download Android APK</span>
            </a>

            <a
              href={RELEASES_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-700 font-bold text-xs px-4 py-3.5 rounded-2xl transition-colors"
            >
              <span>All Releases</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </div>

        <div className="bg-[#0b1f19] border border-emerald-800 rounded-3xl p-6 w-full md:w-72 space-y-3 text-xs">
          <div className="font-black text-[#F4B942] uppercase tracking-wider">
            App Highlights
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <WifiOff size={16} className="text-[#16A36A] shrink-0" />
            <span>Offline SQLite Scoring &amp; Auto-Sync</span>
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <Zap size={16} className="text-[#F4B942] shrink-0" />
            <span>Live Ball-by-Ball &amp; MVP Points</span>
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <Trophy size={16} className="text-[#16A36A] shrink-0" />
            <span>Points Table, Orange &amp; Purple Cap</span>
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <ShieldCheck size={16} className="text-[#F4B942] shrink-0" />
            <span>Built via GitHub Actions CI</span>
          </div>
        </div>
      </div>

      {/* Installation Guide */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
        <h2 className="text-xl font-black text-[#102D24]">
          APK Install Karne Ka Aasan Tarika
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
          <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1.5">
            <div className="font-black text-[#16A36A]">Step 1</div>
            <div className="font-bold text-[#102D24]">APK Download Karein</div>
            <p className="text-slate-600 text-xs">
              Upar diye gaye &ldquo;Download Android APK&rdquo; button par tap karke `app-release.apk` download karein.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1.5">
            <div className="font-black text-[#16A36A]">Step 2</div>
            <div className="font-bold text-[#102D24]">Unknown Apps Allow Karein</div>
            <p className="text-slate-600 text-xs">
              Phone prompt aane par Settings me &ldquo;Allow from this source&rdquo; ON karein.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1.5">
            <div className="font-black text-[#16A36A]">Step 3</div>
            <div className="font-bold text-[#102D24]">Install &amp; Score Live</div>
            <p className="text-slate-600 text-xs">
              App open karein aur turant matches, tournaments aur offline scoring shuru karein.
            </p>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-[#16A36A]" />
            <span>Android 7.0 (Nougat) aur usse upar ke sabhi phones par supported.</span>
          </span>
          <Link href="/" className="font-bold text-[#16A36A] hover:underline">
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
