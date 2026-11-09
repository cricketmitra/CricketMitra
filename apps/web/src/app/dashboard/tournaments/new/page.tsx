'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  TOURNAMENT_FORMATS,
  MATCH_TYPES,
  BALL_TYPES,
} from '@cricketmitra/shared';
import {
  Trophy,
  ArrowLeft,
  CheckCircle,
  ShieldAlert,
  ShieldCheck,
  QrCode,
  CreditCard,
  MapPin,
  Sparkles,
  Camera,
} from 'lucide-react';
import ImageUpload from '../../../../components/ImageUpload';
import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';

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
    format: 'group_knockout',
    match_type: 'T20',
    overs: 20,
    ball_type: 'green_tennis',
    entry_fee: 2000,
    advance_deposit_fee: 1000,
    organizer_upi_id: 'sarotiya.sports@upi',
    organizer_upi_name: 'Sarotiya Youth Cricket Club',
    prize_first: 25000,
    prize_second: 11000,
    team_limit: 16,
    contact_number: '+91 98765 43211',
    description: '',
    banner_url: '',
    logo_url: '',
    lbw_rule: 'No (Tennis Standard / नो LBW - गली व टेनिस में मान्य नहीं)',
    locality_rule: 'Single Village / Panchayat Only (सिर्फ एक ही गांव/पंचायत के खिलाड़ी - No Ringers)',
    free_hit_rule: 'Yes (All No-Balls)',
    box_boundary_rule: 'No Obstruction (Open Ground)',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (isSupabaseConfigured && supabase) {
      try {
        const slug =
          formData.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '') +
          '-' +
          Date.now().toString(36);
        await supabase.from('tournaments').insert([
          {
            name: formData.name,
            slug: slug,
            venue_name: formData.venue_name,
            start_date: formData.start_date,
            end_date: formData.end_date,
            registration_start_date: formData.registration_start_date,
            registration_end_date: formData.registration_end_date,
            format: formData.format,
            match_type: formData.match_type,
            overs: formData.overs,
            ball_type: formData.ball_type,
            entry_fee: formData.entry_fee,
            prize_first: formData.prize_first,
            prize_second: formData.prize_second,
            team_limit: formData.team_limit,
            contact_number: formData.contact_number,
            description: formData.description,
            banner_url: formData.banner_url || '/favicon.svg',
            logo_url: formData.logo_url || '/favicon.svg',
            status: 'registration_open',
            registered_teams_count: 0,
          },
        ]);
      } catch (err) {
        console.warn('Supabase insert tournament error:', err);
      }
    }

    setIsSubmitting(false);
    setSuccess(true);
    setTimeout(() => {
      router.push('/tournaments');
    }, 1400);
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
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
        </div>

        {/* Entry Fee & Advance Deposit with Organizer UPI Setup */}
        <div className="bg-emerald-50/50 border border-emerald-200 rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-emerald-100 text-[#16A36A] rounded-xl">
              <CreditCard size={18} />
            </span>
            <div>
              <h3 className="font-black text-sm text-[#102D24]">
                Entry Fee & Advance Spot Booking via Organizer UPI
              </h3>
              <p className="text-xs text-slate-500">
                Teams pay an advance deposit via UPI QR; spot is confirmed once UTR is verified.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Total Team Entry Fee (₹) *
              </label>
              <input
                type="number"
                required
                value={formData.entry_fee}
                onChange={(e) => setFormData({ ...formData, entry_fee: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Advance Deposit Required to Lock Spot (₹) *
              </label>
              <input
                type="number"
                required
                value={formData.advance_deposit_fee}
                onChange={(e) =>
                  setFormData({ ...formData, advance_deposit_fee: Number(e.target.value) })
                }
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold text-emerald-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Organizer UPI ID (for receiving entry fees) *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. sarotiya.sports@upi or 9876543210@paytm"
                value={formData.organizer_upi_id}
                onChange={(e) => setFormData({ ...formData, organizer_upi_id: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Organizer Account / Club Name (on UPI) *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Sarotiya Youth Cricket Club"
                value={formData.organizer_upi_name}
                onChange={(e) => setFormData({ ...formData, organizer_upi_name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
              />
            </div>
          </div>
        </div>

        {/* Local Rules & Eligibility Restrictions */}
        <div className="bg-slate-50 border border-slate-200 rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-slate-200 text-slate-700 rounded-xl">
              <ShieldCheck size={18} />
            </span>
            <div>
              <h3 className="font-black text-sm text-[#102D24]">
                Tournament Ground Rules & Locality Restrictions
              </h3>
              <p className="text-xs text-slate-500">
                Specify LBW, village boundaries, outside player limits, and ground obstacle rules.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                LBW Rule *
              </label>
              <select
                value={formData.lbw_rule}
                onChange={(e) => setFormData({ ...formData, lbw_rule: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white font-bold"
              >
                <option value="No (Tennis Standard / नो LBW - गली व टेनिस में मान्य नहीं)">
                  No (Grassroots Standard / नो LBW)
                </option>
                <option value="Yes (Official Leather / ICC Rules / LBW मान्य है)">
                  Yes (Official Leather / LBW मान्य है)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Village / Locality Restriction (Anti-Ringer Rule) *
              </label>
              <select
                value={formData.locality_rule}
                onChange={(e) => setFormData({ ...formData, locality_rule: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white font-bold"
              >
                <option value="Single Village / Panchayat Only (सिर्फ एक ही गांव/पंचायत के खिलाड़ी - No Ringers)">
                  Single Village / Panchayat Only (सिर्फ एक ही गांव/पंचायत के खिलाड़ी)
                </option>
                <option value="Single Block / District Only (केवल संबंधित प्रखंड / जिले के खिलाड़ी)">
                  Single Block / District Only (केवल प्रखंड/जिले के खिलाड़ी)
                </option>
                <option value="Open Tournament (ओपन टूर्नामेंट - किसी भी गांव/जिले/राज्य के खिलाड़ी)">
                  Open Tournament (ओपन टूर्नामेंट - सभी खिलाड़ी मान्य)
                </option>
                <option value="Restricted (अधिकतम 2 बाहरी / गेस्ट खिलाड़ी प्रति टीम)">
                  Restricted (अधिकतम 2 बाहरी/गेस्ट खिलाड़ी प्रति टीम)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Free Hit on No-Ball
              </label>
              <select
                value={formData.free_hit_rule}
                onChange={(e) => setFormData({ ...formData, free_hit_rule: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
              >
                <option value="Yes (All No-Balls)">Yes (All No-Balls)</option>
                <option value="Yes (Only Front Foot Overstep)">Yes (Only Front Foot Overstep)</option>
                <option value="No Free Hit">No Free Hit</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Box / Boundary Wall Obstruction
              </label>
              <select
                value={formData.box_boundary_rule}
                onChange={(e) => setFormData({ ...formData, box_boundary_rule: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
              >
                <option value="No Obstruction (Open Ground)">No Obstruction (Open Ground)</option>
                <option value="Wall Boundary (Direct = 4/6, Bounce = 1/2 Runs)">
                  Wall Boundary (Direct = 4/6, Bounce = 1/2 Runs)
                </option>
              </select>
            </div>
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

          <div className="pt-2 border-t border-slate-100">
            <ImageUpload
              label="Tournament Poster / Banner Photo"
              value={formData.banner_url}
              onChange={(url) => setFormData({ ...formData, banner_url: url })}
              aspectRatio="banner"
              placeholderText="Upload Tournament Poster / Banner"
              helperText="Banner photo shown on the tournament profile and fixtures"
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
