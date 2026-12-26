import React from 'react';
import Link from 'next/link';
import { ArrowLeft, MapPin, Heart, Shield, Award } from 'lucide-react';

export const metadata = {
  title: 'About CricketMitra',
  description:
    'Learn about CricketMitra — the grassroots cricket tournament management, live scoring, and streaming platform built for local cricket communities.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>Back to Home</span>
      </Link>

      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          About CricketMitra
        </h1>
        <p className="text-xs text-slate-500 mt-1">Your Cricket, Your Community • Sarotiya, Godda (814165)</p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <p>
          <strong>CricketMitra</strong> was founded to empower grassroots cricket tournaments with professional, modern digital infrastructure. Starting from Sarotiya, Mahagama, Godda (Jharkhand – 814165), our mission is to provide local organizers, teams, players, scorers, and fans with a transparent, fast, and community-driven cricket ecosystem.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-center">
          <div className="p-4 bg-[#F4F7F5] rounded-2xl">
            <Heart size={20} className="text-red-500 mx-auto mb-2" />
            <h4 className="font-bold text-[#102D24]">Grassroots Focus</h4>
            <p className="text-slate-500 text-[11px] mt-1">Every boundary and wicket in village tournaments recorded with pride.</p>
          </div>
          <div className="p-4 bg-[#F4F7F5] rounded-2xl">
            <Shield size={20} className="text-[#16A36A] mx-auto mb-2" />
            <h4 className="font-bold text-[#102D24]">Reliable Scoring</h4>
            <p className="text-slate-500 text-[11px] mt-1">Server-saved ball-by-ball scoring with verified cricket rules.</p>
          </div>
          <div className="p-4 bg-[#F4F7F5] rounded-2xl">
            <Award size={20} className="text-amber-500 mx-auto mb-2" />
            <h4 className="font-bold text-[#102D24]">Verified Stats</h4>
            <p className="text-slate-500 text-[11px] mt-1">Authentic rankings, Orange & Purple caps, and Net Run Rate calculation.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
