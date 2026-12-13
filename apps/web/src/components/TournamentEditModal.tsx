'use client';

import React, { useState } from 'react';
import { X, Save, Trophy, Calendar, ShieldCheck, CreditCard, Image as ImageIcon, AlertCircle } from 'lucide-react';
import ImageUpload from './ImageUpload';
import { updateTournamentInDb } from '../lib/supabaseClient';

export interface TournamentEditModalProps {
  tournament: any;
  isAdmin?: boolean;
  onClose: () => void;
  onSaved: (updatedRow: any) => void;
}

export default function TournamentEditModal({
  tournament,
  isAdmin = false,
  onClose,
  onSaved,
}: TournamentEditModalProps) {
  const pd = tournament?.prize_details || {};
  const rawRulesEn = Array.isArray(tournament?.rules)
    ? tournament.rules.join('\n')
    : typeof tournament?.rules === 'string'
    ? tournament.rules
    : '';
  const rawRulesHi = Array.isArray(pd?.rules_hindi)
    ? pd.rules_hindi.join('\n')
    : typeof pd?.rules_hindi === 'string'
    ? pd.rules_hindi
    : '';

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: String(tournament?.name || ''),
    venue_name: String(tournament?.venue_name || tournament?.venue || tournament?.locality || ''),
    locality: String(pd?.locality || tournament?.locality || ''),
    contact_number: String(tournament?.contact_number || ''),
    description: String(tournament?.description || ''),
    start_date: String(tournament?.start_date || new Date().toISOString().split('T')[0]),
    end_date: String(tournament?.end_date || new Date().toISOString().split('T')[0]),
    registration_start_date: String(
      tournament?.registration_start_date || tournament?.start_date || new Date().toISOString().split('T')[0]
    ),
    registration_end_date: String(
      tournament?.registration_end_date || tournament?.start_date || new Date().toISOString().split('T')[0]
    ),
    format: String(tournament?.format || 'knockout'),
    match_type: String(tournament?.match_type || 'T20'),
    overs: Number(tournament?.overs ?? pd?.overs ?? 20),
    max_overs_per_bowler: Number(pd?.max_overs_per_bowler ?? 4),
    ball_type: String(
      tournament?.ball_type === 'leather'
        ? 'leather_ball'
        : tournament?.ball_type || tournament?.ballType || 'green_tennis'
    ),
    schedule_mode: String(pd?.schedule_mode || 'day_only'),
    team_limit: Number(tournament?.team_limit ?? tournament?.teamLimit ?? 16),
    max_squad_size: Number(pd?.max_squad_size ?? 15),
    entry_fee: Number(tournament?.entry_fee ?? tournament?.entryFee ?? 0),
    advance_deposit_fee: Number(pd?.advance_deposit_fee ?? 0),
    prize_first: Number(tournament?.prize_first ?? tournament?.firstPrize ?? 0),
    prize_second: Number(tournament?.prize_second ?? pd?.second_prize ?? 0),
    winner_trophy: String(pd?.winner_trophy || ''),
    man_of_the_series: String(pd?.man_of_the_series || ''),
    organizer_upi_id: String(pd?.organizer_upi_id || ''),
    organizer_upi_name: String(pd?.organizer_upi_name || ''),
    last_man_batting: Boolean(pd?.last_man_batting ?? false),
    super_over_on_tie: Boolean(pd?.super_over_on_tie ?? true),
    allow_team_reentry: Boolean(pd?.allow_team_reentry ?? false),
    team_reentry_fee: Number(pd?.team_reentry_fee ?? 0),
    allow_multi_team_player: Boolean(pd?.allow_multi_team_player ?? false),
    lbw_rule: String(pd?.lbw_rule || 'No (Tennis Standard)'),
    free_hit_rule: String(pd?.free_hit_rule || 'Yes (All No-Balls)'),
    box_boundary_rule: String(pd?.box_boundary_rule || 'No Obstruction (Open Ground)'),
    rules_english: rawRulesEn,
    rules_hindi: rawRulesHi,
    banner_url: String(tournament?.banner_url || ''),
    logo_url: String(tournament?.logo_url || ''),
    status: String(tournament?.status || 'draft'),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Tournament name is required.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);

    const rulesEnArr = form.rules_english
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean);
    const rulesHiArr = form.rules_hindi
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean);

    const nextApprovalState =
      form.status === 'draft'
        ? 'pending_approval'
        : form.status === 'cancelled'
        ? 'rejected'
        : 'approved';

    const patch = {
      name: form.name.trim(),
      venue_name: form.venue_name.trim(),
      contact_number: form.contact_number.trim(),
      description: form.description.trim(),
      start_date: form.start_date,
      end_date: form.end_date,
      registration_start_date: form.registration_start_date,
      registration_end_date: form.registration_end_date,
      format: form.format,
      match_type: Number(form.overs) === 10 ? 'T10' : Number(form.overs) === 20 ? 'T20' : 'CUSTOM',
      overs: Number(form.overs) || 10,
      ball_type: form.ball_type === 'leather' ? 'leather_ball' : form.ball_type,
      team_limit: Number(form.team_limit) || 16,
      entry_fee: Number(form.entry_fee) || 0,
      prize_first: Number(form.prize_first) || 0,
      prize_second: Number(form.prize_second) || 0,
      banner_url: form.banner_url.trim() || null,
      logo_url: form.logo_url.trim() || null,
      rules: rulesEnArr,
      status: form.status,
      prize_details: {
        ...pd,
        first_prize: Number(form.prize_first) || 0,
        second_prize: Number(form.prize_second) || 0,
        winner_trophy: form.winner_trophy.trim(),
        man_of_the_series: form.man_of_the_series.trim(),
        locality: form.locality.trim(),
        advance_deposit_fee: Number(form.advance_deposit_fee) || 0,
        organizer_upi_id: form.organizer_upi_id.trim(),
        organizer_upi_name: form.organizer_upi_name.trim(),
        schedule_mode: form.schedule_mode,
        max_overs_per_bowler: Number(form.max_overs_per_bowler) || 2,
        max_squad_size: Number(form.max_squad_size) || 15,
        last_man_batting: form.last_man_batting,
        super_over_on_tie: form.super_over_on_tie,
        allow_team_reentry: form.allow_team_reentry,
        team_reentry_fee: Number(form.team_reentry_fee) || 0,
        allow_multi_team_player: form.allow_multi_team_player,
        lbw_rule: form.lbw_rule.trim(),
        free_hit_rule: form.free_hit_rule.trim(),
        box_boundary_rule: form.box_boundary_rule.trim(),
        rules_hindi: rulesHiArr,
        approval_state: nextApprovalState,
      },
    };

    const res = await updateTournamentInDb(tournament.id, patch);
    setSaving(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Failed to update tournament in database.');
      return;
    }

    onSaved(res.data || { ...tournament, ...patch });
  };

  const inputClass =
    'w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900 bg-white focus:border-[#16A36A] focus:outline-none';
  const labelClass = 'block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wide';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#102D24] text-white">
          <div className="flex items-center gap-2.5">
            <Trophy size={18} className="text-amber-400" />
            <div>
              <h3 className="text-base font-black">Edit Tournament Details (All Fields)</h3>
              <p className="text-[11px] text-emerald-200">{tournament?.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6 space-y-6 text-xs">
          {errorMsg && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl font-bold">
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Section 1: Basic Info */}
          <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <h4 className="font-black text-[#102D24] text-xs uppercase flex items-center gap-1.5">
              <Trophy size={14} className="text-[#16A36A]" /> Basic Information & Status
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Tournament Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Ground / Venue Name *</label>
                <input
                  type="text"
                  required
                  value={form.venue_name}
                  onChange={(e) => setForm({ ...form, venue_name: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Locality / Village / City</label>
                <input
                  type="text"
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Contact Phone / WhatsApp</label>
                <input
                  type="text"
                  value={form.contact_number}
                  onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Tournament Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className={inputClass}
                >
                  {isAdmin && <option value="draft">Pending Approval (Draft)</option>}
                  <option value="registration_open">Registration Open (Approved)</option>
                  <option value="published">Published (Approved)</option>
                  <option value="ongoing">Ongoing (Live)</option>
                  <option value="registration_closed">Registration Closed</option>
                  <option value="completed">Completed</option>
                  {isAdmin && <option value="cancelled">Rejected / Cancelled</option>}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelClass}>Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Dates */}
          <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <h4 className="font-black text-[#102D24] text-xs uppercase flex items-center gap-1.5">
              <Calendar size={14} className="text-[#16A36A]" /> Tournament & Registration Dates
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Start Date</label>
                <input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>End Date</label>
                <input
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Reg. Start Date</label>
                <input
                  type="date"
                  value={form.registration_start_date}
                  onChange={(e) => setForm({ ...form, registration_start_date: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Reg. End Date</label>
                <input
                  type="date"
                  value={form.registration_end_date}
                  onChange={(e) => setForm({ ...form, registration_end_date: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Prizes, Trophies & Fees */}
          <div className="space-y-3 bg-amber-50/60 p-4 rounded-2xl border border-amber-200">
            <h4 className="font-black text-[#102D24] text-xs uppercase flex items-center gap-1.5">
              <CreditCard size={14} className="text-amber-600" /> Prizes, Trophies & Entry Fees
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Entry Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.entry_fee}
                  onChange={(e) => setForm({ ...form, entry_fee: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Advance Deposit (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.advance_deposit_fee}
                  onChange={(e) => setForm({ ...form, advance_deposit_fee: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>1st Prize (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.prize_first}
                  onChange={(e) => setForm({ ...form, prize_first: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>2nd Prize (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.prize_second}
                  onChange={(e) => setForm({ ...form, prize_second: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Winner Trophy</label>
                <input
                  type="text"
                  placeholder="e.g. Gold Champion Trophy + Medals"
                  value={form.winner_trophy}
                  onChange={(e) => setForm({ ...form, winner_trophy: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Man of the Series</label>
                <input
                  type="text"
                  placeholder="e.g. Hero Bike / LED TV / Trophy + Cash"
                  value={form.man_of_the_series}
                  onChange={(e) => setForm({ ...form, man_of_the_series: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Organizer UPI ID</label>
                <input
                  type="text"
                  placeholder="e.g. name@upi"
                  value={form.organizer_upi_id}
                  onChange={(e) => setForm({ ...form, organizer_upi_id: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>UPI Account Holder Name</label>
                <input
                  type="text"
                  value={form.organizer_upi_name}
                  onChange={(e) => setForm({ ...form, organizer_upi_name: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Section 4: Format & Rules */}
          <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <h4 className="font-black text-[#102D24] text-xs uppercase flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#16A36A]" /> Format, Match Settings & Rules
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Format</label>
                <select
                  value={form.format}
                  onChange={(e) => setForm({ ...form, format: e.target.value })}
                  className={inputClass}
                >
                  <option value="knockout">Knockout</option>
                  <option value="league">League</option>
                  <option value="round_robin">Round Robin</option>
                  <option value="group_knockout">Group + Knockout</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Match Type</label>
                <select
                  value={form.match_type}
                  onChange={(e) => setForm({ ...form, match_type: e.target.value })}
                  className={inputClass}
                >
                  <option value="T10">T10</option>
                  <option value="T20">T20</option>
                  <option value="CUSTOM">Custom Overs</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Overs / Innings</label>
                <input
                  type="number"
                  min={1}
                  value={form.overs}
                  onChange={(e) => setForm({ ...form, overs: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Max Overs / Bowler</label>
                <input
                  type="number"
                  min={1}
                  value={form.max_overs_per_bowler}
                  onChange={(e) => setForm({ ...form, max_overs_per_bowler: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Ball Type</label>
                <select
                  value={form.ball_type}
                  onChange={(e) => setForm({ ...form, ball_type: e.target.value })}
                  className={inputClass}
                >
                  <option value="green_tennis">Green Tennis</option>
                  <option value="red_tennis">Red Tennis</option>
                  <option value="leather_ball">Leather Ball</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Schedule Mode</label>
                <select
                  value={form.schedule_mode}
                  onChange={(e) => setForm({ ...form, schedule_mode: e.target.value })}
                  className={inputClass}
                >
                  <option value="day_only">Day Only</option>
                  <option value="day_night">Day & Night</option>
                  <option value="night_only">Night Only</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Team Limit</label>
                <input
                  type="number"
                  min={2}
                  value={form.team_limit}
                  onChange={(e) => setForm({ ...form, team_limit: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Max Squad Size</label>
                <input
                  type="number"
                  min={5}
                  value={form.max_squad_size}
                  onChange={(e) => setForm({ ...form, max_squad_size: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className={labelClass}>LBW Rule</label>
                <input
                  type="text"
                  value={form.lbw_rule}
                  onChange={(e) => setForm({ ...form, lbw_rule: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Free Hit Rule</label>
                <input
                  type="text"
                  value={form.free_hit_rule}
                  onChange={(e) => setForm({ ...form, free_hit_rule: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Box / Boundary Rule</label>
                <input
                  type="text"
                  value={form.box_boundary_rule}
                  onChange={(e) => setForm({ ...form, box_boundary_rule: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.last_man_batting}
                  onChange={(e) => setForm({ ...form, last_man_batting: e.target.checked })}
                />
                <span>Last Man Batting</span>
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.super_over_on_tie}
                  onChange={(e) => setForm({ ...form, super_over_on_tie: e.target.checked })}
                />
                <span>Super Over on Tie</span>
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allow_multi_team_player}
                  onChange={(e) => setForm({ ...form, allow_multi_team_player: e.target.checked })}
                />
                <span>Allow Multi-Team Player</span>
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allow_team_reentry}
                  onChange={(e) => setForm({ ...form, allow_team_reentry: e.target.checked })}
                />
                <span>Allow Team Re-entry</span>
              </label>
              {form.allow_team_reentry && (
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-600">Re-entry Fee ₹</span>
                  <input
                    type="number"
                    min={0}
                    value={form.team_reentry_fee}
                    onChange={(e) => setForm({ ...form, team_reentry_fee: Number(e.target.value) })}
                    className="w-24 px-2 py-1 rounded-lg border border-slate-300"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className={labelClass}>Rules (English, one per line)</label>
                <textarea
                  rows={3}
                  value={form.rules_english}
                  onChange={(e) => setForm({ ...form, rules_english: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Rules (Hindi, one per line)</label>
                <textarea
                  rows={3}
                  value={form.rules_hindi}
                  onChange={(e) => setForm({ ...form, rules_hindi: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Section 5: Media */}
          <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <h4 className="font-black text-[#102D24] text-xs uppercase flex items-center gap-1.5">
              <ImageIcon size={14} className="text-[#16A36A]" /> Banner & Logo Media
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Banner Image URL</label>
                <input
                  type="text"
                  value={form.banner_url}
                  onChange={(e) => setForm({ ...form, banner_url: e.target.value })}
                  className={`${inputClass} mb-2`}
                />
                <ImageUpload
                  label="Upload Banner"
                  folder="tournaments"
                  aspectRatio="banner"
                  value={form.banner_url}
                  onChange={(url: string) => setForm({ ...form, banner_url: url })}
                />
              </div>
              <div>
                <label className={labelClass}>Logo Image URL</label>
                <input
                  type="text"
                  value={form.logo_url}
                  onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                  className={`${inputClass} mb-2`}
                />
                <ImageUpload
                  label="Upload Logo"
                  folder="tournaments"
                  aspectRatio="square"
                  value={form.logo_url}
                  onChange={(url: string) => setForm({ ...form, logo_url: url })}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#16A36A] hover:bg-emerald-700 text-white font-black flex items-center gap-2 shadow disabled:opacity-50"
            >
              <Save size={15} />
              <span>{saving ? 'Saving...' : 'Save All Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
