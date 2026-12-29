import React from 'react';
import Link from 'next/link';
import { formatDateTimeDMY } from '../../lib/dateUtils';
import {
  Smartphone,
  Download,
  WifiOff,
  Trophy,
  Zap,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Sparkles,
} from 'lucide-react';

export const metadata = {
  title: 'Download CricketMitra Android App (APK)',
  description:
    'Download the official CricketMitra Android APK for ball-by-ball scoring, live scorecards, tournament leaderboards, and team management.',
  alternates: { canonical: '/download' },
};

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface LatestAppInfo {
  versionName: string;
  versionCode: number;
  apkUrl: string;
  driveUrl?: string;
  updatedAt?: string;
  fileSize?: string;
  changelog: string[];
}

async function getLatestAppInfo(): Promise<LatestAppInfo> {
  const fallback: LatestAppInfo = {
    versionName: '2.0.0',
    versionCode: 200,
    apkUrl: '',
    driveUrl: '',
    changelog: [],
  };
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return fallback;

  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/platform_settings?key=eq.mobile_app_latest&select=value&limit=1`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) return fallback;
    const rows = await res.json();
    const val = Array.isArray(rows) && rows[0]?.value ? rows[0].value : null;
    if (val && typeof val === 'object') {
      const rawUrl = String(val.apkUrl || '');
      const fileId = val.fileId ? String(val.fileId) : '';
      const directApkUrl = fileId
        ? `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`
        : rawUrl;
      const changelog = Array.isArray(val.changelog)
        ? val.changelog.map((item: unknown) => String(item).trim()).filter(Boolean)
        : [];
      return {
        versionName: String(val.versionName || fallback.versionName),
        versionCode: Number(val.versionCode || fallback.versionCode),
        apkUrl: directApkUrl,
        driveUrl: String(val.driveUrl || ''),
        updatedAt: val.updatedAt ? String(val.updatedAt) : undefined,
        fileSize: val.fileSize ? String(val.fileSize) : undefined,
        changelog,
      };
    }
  } catch {
    // use fallback
  }
  return fallback;
}

export default async function DownloadAppPage() {
  const latest = await getLatestAppInfo();
  const hasApkUrl = Boolean(latest.apkUrl);
  const releasePageUrl = latest.driveUrl || latest.apkUrl;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Hero Card */}
      <div className="bg-[#102D24] text-white rounded-3xl p-6 sm:p-10 border-2 border-emerald-800 shadow-xl flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-2 bg-[#16A36A] text-white text-xs font-black px-3 py-1 rounded-full uppercase">
            <Smartphone size={14} />
            <span>Official Android App • v{latest.versionName} (Build #{latest.versionCode})</span>
          </div>
          {(latest.updatedAt || latest.fileSize || hasApkUrl) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-emerald-200">
              <span className="inline-flex items-center gap-1 bg-emerald-950/90 border border-emerald-700 px-2.5 py-0.5 rounded-full">
                <CheckCircle2 size={12} className="text-[#F4B942]" />
                <span>{hasApkUrl ? 'Latest Release Synced' : 'CI Sync Pending'}</span>
              </span>
              {latest.fileSize && (
                <span className="bg-emerald-950/90 border border-emerald-700 px-2.5 py-0.5 rounded-full">
                  Size: {latest.fileSize}
                </span>
              )}
              {latest.updatedAt && (
                <span className="bg-emerald-950/90 border border-emerald-700 px-2.5 py-0.5 rounded-full">
                  Updated: {formatDateTimeDMY(latest.updatedAt)}
                </span>
              )}
            </div>
          )}

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Download CricketMitra Android App
          </h1>

          <p className="text-emerald-200 text-sm leading-relaxed">
            Score ball-by-ball on the ground, broadcast YouTube Live with IPL-style overlays, and manage tournaments &amp; teams — free with zero paywalls.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {hasApkUrl ? (
              <a
                href={latest.apkUrl}
                download="Cricket Mitra.apk"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#F4B942] hover:bg-amber-400 text-[#102D24] font-black text-sm px-6 py-3.5 rounded-2xl shadow-lg transition-all active:scale-95"
              >
                <Download size={18} />
                <span>Download Latest APK (v{latest.versionName})</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-2 bg-emerald-950 text-emerald-200 border border-emerald-700 font-bold text-sm px-6 py-3.5 rounded-2xl">
                <Download size={18} />
                <span>APK Build Sync Pending (v{latest.versionName})</span>
              </span>
            )}

            {releasePageUrl && (
              <a
                href={releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-700 font-bold text-xs px-4 py-3.5 rounded-2xl transition-colors"
              >
                <span>View Release Page</span>
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        </div>

        <div className="bg-[#0b1f19] border border-emerald-800 rounded-3xl p-6 w-full md:w-72 space-y-3 text-xs">
          <div className="font-black text-[#F4B942] uppercase tracking-wider">
            App Highlights
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <WifiOff size={16} className="text-[#16A36A] shrink-0" />
            <span>Ball-by-Ball Scoring Saved to Server</span>
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <Zap size={16} className="text-[#F4B942] shrink-0" />
            <span>Live YouTube Stream &amp; Instant Scores</span>
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <Trophy size={16} className="text-[#16A36A] shrink-0" />
            <span>Manage Tournaments, Teams &amp; Squads</span>
          </div>
          <div className="flex items-center gap-2.5 text-emerald-100">
            <ShieldCheck size={16} className="text-[#F4B942] shrink-0" />
            <span>Auto-Built via GitHub Actions CI</span>
          </div>
        </div>
      </div>

      {/* Latest Changelog Card */}
      {latest.changelog.length > 0 && (
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-sm p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg sm:text-xl font-black text-[#102D24] flex items-center gap-2">
              <Sparkles size={18} className="text-[#16A36A]" />
              <span>What&apos;s New in v{latest.versionName} (Build #{latest.versionCode})</span>
            </h2>
            {latest.updatedAt && (
              <span className="text-[11px] font-bold text-slate-500">
                Released {formatDateTimeDMY(latest.updatedAt)}
              </span>
            )}
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
            {latest.changelog.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 bg-[#F4F7F5] border border-slate-100 rounded-xl px-3.5 py-2.5">
                <CheckCircle2 size={16} className="text-[#16A36A] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Installation Guide */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
        <h2 className="text-xl font-black text-[#102D24]">
          How to Install the Android APK
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
          <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1.5">
            <div className="font-black text-[#16A36A]">Step 1</div>
            <div className="font-bold text-[#102D24]">Download the APK</div>
            <p className="text-slate-600 text-xs">
              Tap the &ldquo;Download Android APK&rdquo; button above to download <span className="font-bold">Cricket Mitra.apk</span>.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1.5">
            <div className="font-black text-[#16A36A]">Step 2</div>
            <div className="font-bold text-[#102D24]">Allow Unknown Apps</div>
            <p className="text-slate-600 text-xs">
              When prompted by Android, open Settings and enable &ldquo;Allow from this source&rdquo;.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1.5">
            <div className="font-black text-[#16A36A]">Step 3</div>
            <div className="font-bold text-[#102D24]">Install &amp; Score Live</div>
            <p className="text-slate-600 text-xs">
              Open the app and start managing matches, tournaments, and live scoring.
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
