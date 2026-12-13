import React from 'react';
import Link from 'next/link';
import { Trophy, Smartphone, ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#102D24] text-emerald-100/80 border-t border-emerald-900/60 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 text-white font-extrabold text-lg">
              <Trophy className="w-5 h-5 text-[#F4B942]" />
              <span>CricketMitra</span>
            </div>
            <p className="mt-2 text-xs text-emerald-200/75 leading-relaxed max-w-xs">
              Grassroots cricket tournament hosting, online team registration, live ball-by-ball scoring, and verified player rankings.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <p className="font-extrabold text-[#F4B942] uppercase tracking-wider text-[11px]">
                Platform
              </p>
              <Link href="/tournaments" className="block hover:text-white">
                Tournaments
              </Link>
              <Link href="/live" className="block hover:text-white">
                Live Matches
              </Link>
              <Link href="/rankings" className="block hover:text-white">
                Rankings
              </Link>
              <Link href="/download" className="block hover:text-white">
                Android App (APK)
              </Link>
            </div>
            <div className="space-y-2">
              <p className="font-extrabold text-[#F4B942] uppercase tracking-wider text-[11px]">
                Support
              </p>
              <Link href="/about" className="block hover:text-white">
                About
              </Link>
              <Link href="/contact" className="block hover:text-white">
                Contact
              </Link>
              <Link href="/privacy-policy" className="block hover:text-white">
                Privacy Policy
              </Link>
              <Link href="/terms-and-conditions" className="block hover:text-white">
                Terms
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <Link
              href="/download"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900/90 hover:bg-emerald-800 border border-emerald-700/70 text-white text-xs font-bold w-fit"
            >
              <Smartphone className="w-4 h-4 text-[#F4B942]" />
              <span>Download Android App v2.0</span>
            </Link>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-300/70">
                <ShieldCheck className="w-3.5 h-3.5 text-[#16A36A]" />
                <span>© {new Date().getFullYear()} CricketMitra. All rights reserved.</span>
              </div>
              <p className="text-[11px] font-semibold text-emerald-100/90">
                Developed &amp; Designed by{' '}
                <span className="text-[#F4B942] font-extrabold">Muzaffar Iqbal Ishaati</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
