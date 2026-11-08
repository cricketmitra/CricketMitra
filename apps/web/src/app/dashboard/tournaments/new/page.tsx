'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  TOURNAMENT_FORMATS,
  MATCH_TYPES,
  BALL_TYPES,
} from '@cricketmitra/shared';
import { Trophy, ArrowLeft, CheckCircle, ShieldAlert } from 'lucide-react';

export default function NewTournamentPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    locality: 'Sarotiya, Mahagama (814165)',
    venue_name: 'Gandhi Maidan, Sarotiya',
    start_date: '2026-11-20',
    end_date: '2026-11-30',
    registration_start_date: '2026-11-10',
    registration_end_date: '2026-11-18',
    format: 'league',
    match_type: 'T20',
    overs: 20,
    ball_type: 'green_tennis',
    entry_fee: 1000,
    prize_first: 31000,
    prize_second: 15000,
    team_limit: 16,
    contact_number: '+919876543210',
    description: '',
    rules: '1 bowler can bowl max 4 overs\nTennis ball 125g green\nUmpire decision final',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    setTimeout(() => {
      setIsSubmitting(false);
      setSuccess(true);
      setTimeout(() => {
        router.push('/tournaments');
      }, 1400);
    }, 700);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>Back to Dashboard</span>
      </Link>

      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Host a New Tournament
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Publish your local cricket tournament immediately. No mandatory prior admin approval needed.
        </p>
      </div>

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center gap-3 text-emerald-900 font-bold text-sm">
          <CheckCircle size={20} className="text-[#16A36A]" />
          <span>Tournament published successfully! Redirecting to tournaments directory...</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        {/* Name and Venue */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Tournament Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Sarotiya Premier League 2026"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Location / Block *
              </label>
              <input
                type="text"
                required
                value={formData.locality}
                onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Venue / Ground Name *
              </label>
              <input
                type="text"
                required
                value={formData.venue_name}
                onChange={(e) => setFormData({ ...formData, venue_name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
              />
            </div>
          </div>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Tournament Start Date *
            </label>
            <input
              type="date"
              required
              value={formData.start_date}
              onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Tournament End Date *
            </label>
            <input
              type="date"
              required
              value={formData.end_date}
              onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>
        </div>

        {/* Format, Ball and Match Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Format
            </label>
            <select
              value={formData.format}
              onChange={(e) => setFormData({ ...formData, format: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            >
              <option value="league">League</option>
              <option value="knockout">Knockout</option>
              <option value="round_robin">Round Robin</option>
              <option value="group_knockout">Group Stage + Knockout</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Match Type
            </label>
            <select
              value={formData.match_type}
              onChange={(e) => setFormData({ ...formData, match_type: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            >
              <option value="T20">T20 (20 Overs)</option>
              <option value="T10">T10 (10 Overs)</option>
              <option value="CUSTOM">Custom Overs</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Ball Type
            </label>
            <select
              value={formData.ball_type}
              onChange={(e) => setFormData({ ...formData, ball_type: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            >
              <option value="green_tennis">Green Tennis Ball</option>
              <option value="red_tennis">Red Tennis Ball</option>
              <option value="leather_ball">Leather Ball</option>
            </select>
          </div>
        </div>

        {/* Prizes and Fees */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              First Prize (₹) *
            </label>
            <input
              type="number"
              required
              value={formData.prize_first}
              onChange={(e) => setFormData({ ...formData, prize_first: Number(e.target.value) })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Second Prize (₹)
            </label>
            <input
              type="number"
              value={formData.prize_second}
              onChange={(e) => setFormData({ ...formData, prize_second: Number(e.target.value) })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Entry Fee (₹)
            </label>
            <input
              type="number"
              value={formData.entry_fee}
              onChange={(e) => setFormData({ ...formData, entry_fee: Number(e.target.value) })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>
        </div>

        {/* Contact and Rules */}
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Organizer Contact Number (WhatsApp / Calling) *
            </label>
            <input
              type="text"
              required
              value={formData.contact_number}
              onChange={(e) => setFormData({ ...formData, contact_number: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Tournament Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Sarotiya's premier grassroots tennis ball cricket championship..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#16A36A]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-[#16A36A] hover:bg-emerald-600 disabled:opacity-50 text-white font-black py-3.5 px-6 rounded-2xl text-sm shadow-lg transition-all"
        >
          {isSubmitting ? 'Publishing...' : 'Publish Tournament Now'}
        </button>
      </form>
    </div>
  );
}
