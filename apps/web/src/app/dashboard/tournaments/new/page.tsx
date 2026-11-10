'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Trophy,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  MapPin,
  Sparkles,
  Users,
  Lock,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  UserCheck,
  Calendar,
  Phone,
  Info,
  Share2,
} from 'lucide-react';
import ImageUpload from '../../../../components/ImageUpload';
import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import {
  getCurrentSession,
  saveManagedAccount,
  saveSession,
  UserSession,
} from '../../../../lib/authService';

interface SquadMember {
  name: string;
  role: 'Batsman' | 'Bowler' | 'All-Rounder' | 'Wicket-Keeper';
  locality?: string;
}

export default function NewTournamentPage() {
  const router = useRouter();
  const [existingSession, setExistingSession] = useState<UserSession | null>(null);
  const [useExistingAccount, setUseExistingAccount] = useState(true);

  // Form Processing State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    tournamentId: string;
    tournamentName: string;
    tournamentSlug: string;
    organizerName: string;
    organizerLoginId: string;
    organizerPassword?: string;
    hostTeamName?: string;
    captainName?: string;
  } | null>(null);

  // 1. Organizer Account States
  const [organizerName, setOrganizerName] = useState('');
  const [clubName, setClubName] = useState('');
  const [organizerPhone, setOrganizerPhone] = useState('+91 98765 43211');
  const [organizerLoginId, setOrganizerLoginId] = useState('');
  const [organizerPassword, setOrganizerPassword] = useState('');
  const [confirmOrganizerPassword, setConfirmOrganizerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // 2. Tournament Details States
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

  // 3. Host Team Details States
  const [registerHostTeam, setRegisterHostTeam] = useState(true);
  const [hostTeamName, setHostTeamName] = useState('Sarotiya Super Kings');
  const [hostTeamShortName, setHostTeamShortName] = useState('SSK');
  const [hostCaptainName, setHostCaptainName] = useState('Aman Verma');
  const [hostCaptainPhone, setHostCaptainPhone] = useState('+91 98765 43213');
  const [hostTeamLocality, setHostTeamLocality] = useState('Sarotiya, Mahagama');
  const [hostTeamLogoUrl, setHostTeamLogoUrl] = useState('/favicon.svg');
  const [hostSquad, setHostSquad] = useState<SquadMember[]>([
    { name: 'Aman Verma (C)', role: 'All-Rounder', locality: 'Sarotiya' },
    { name: 'Vicky Singh (VC)', role: 'Batsman', locality: 'Sarotiya' },
    { name: 'Rohit Mandal (WK)', role: 'Wicket-Keeper', locality: 'Sarotiya' },
    { name: 'Md. Imran', role: 'Bowler', locality: 'Sarotiya' },
    { name: 'Pankaj Kumar', role: 'All-Rounder', locality: 'Sarotiya' },
    { name: 'Suraj Soren', role: 'Batsman', locality: 'Sarotiya' },
  ]);

  useEffect(() => {
    const sess = getCurrentSession();
    if (sess && sess.role === 'organizer') {
      setExistingSession(sess);
      setOrganizerName(sess.name);
      setClubName(sess.tournamentName || 'Sports Committee');
      setOrganizerPhone(sess.phone || '+91 98765 43211');
      setOrganizerLoginId(sess.loginId);
    }
  }, []);

  const addSquadPlayer = () => {
    if (hostSquad.length < 16) {
      setHostSquad([...hostSquad, { name: '', role: 'All-Rounder', locality: hostTeamLocality }]);
    }
  };

  const removeSquadPlayer = (idx: number) => {
    if (hostSquad.length > 2) {
      setHostSquad(hostSquad.filter((_, i) => i !== idx));
    }
  };

  const updateSquadPlayer = (idx: number, field: keyof SquadMember, val: string) => {
    const updated = [...hostSquad];
    updated[idx] = { ...updated[idx], [field]: val };
    setHostSquad(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validation
    if (!formData.name.trim()) {
      setFormError('Please enter Tournament Name.');
      return;
    }
    if (!formData.venue_name.trim()) {
      setFormError('Please enter Venue / Ground Name.');
      return;
    }

    const isNewAccount = !existingSession || !useExistingAccount;
    if (isNewAccount) {
      if (!organizerName.trim()) {
        setFormError('Please enter Host / Organizer Full Name.');
        return;
      }
      if (!organizerLoginId.trim()) {
        setFormError('Please create a Login ID / Email for your Organizer Account.');
        return;
      }
      if (!organizerPassword.trim() || organizerPassword.length < 6) {
        setFormError('Organizer Password must be at least 6 characters long.');
        return;
      }
      if (organizerPassword !== confirmOrganizerPassword) {
        setFormError('Password and Confirm Password do not match.');
        return;
      }
    }

    if (registerHostTeam) {
      if (!hostTeamName.trim()) {
        setFormError('Please enter Host Team Name.');
        return;
      }
      if (!hostCaptainName.trim()) {
        setFormError('Please enter Captain Name for Host Team.');
        return;
      }
      if (!hostCaptainPhone.trim()) {
        setFormError('Please enter Captain WhatsApp / Contact Number.');
        return;
      }
    }

    setIsSubmitting(true);
    const tournamentSlug =
      formData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Date.now().toString(36);

    const activeLoginId = isNewAccount
      ? organizerLoginId.trim().toLowerCase()
      : existingSession?.loginId || 'organizer';

    // 1. Create / Update Organizer Account
    if (isNewAccount) {
      try {
        await saveManagedAccount({
          role: 'organizer',
          name: `${organizerName.trim()} (${clubName.trim() || 'Tournament Host'})`,
          username: activeLoginId,
          password: organizerPassword.trim(),
          phone: organizerPhone.trim(),
          tournament_name: formData.name.trim(),
          assigned_match: 'Tournament Director',
          status: 'active',
        });

        const newSession: UserSession = {
          id: `usr-org-${Date.now()}`,
          loginId: activeLoginId,
          name: organizerName.trim(),
          role: 'organizer',
          phone: organizerPhone.trim(),
          locality: formData.locality.trim(),
          tournamentName: formData.name.trim(),
          authenticatedAt: new Date().toISOString(),
        };
        saveSession(newSession);
      } catch (err) {
        console.warn('Error saving organizer account:', err);
      }
    }

    // 2. Publish Tournament into Supabase
    let newTournamentId = `tr-${Date.now()}`;
    try {
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase
          .from('tournaments')
          .insert([
            {
              name: formData.name.trim(),
              slug: tournamentSlug,
              venue_name: formData.venue_name.trim(),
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
              contact_number: organizerPhone.trim() || formData.contact_number,
              description: formData.description.trim(),
              banner_url: formData.banner_url || '/favicon.svg',
              logo_url: formData.logo_url || '/favicon.svg',
              status: 'registration_open',
              registered_teams_count: registerHostTeam ? 1 : 0,
            },
          ])
          .select('id')
          .single();

        if (data?.id) {
          newTournamentId = data.id;
        }
      }
    } catch (err) {
      console.warn('Supabase insert tournament error:', err);
    }

    // 3. Register Host Team (if checked)
    if (registerHostTeam) {
      const validPlayers = hostSquad.filter((p) => p.name.trim().length > 0);
      try {
        if (isSupabaseConfigured && supabase) {
          // A. Insert into teams table
          const teamSlug =
            hostTeamName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, '') +
            '-' +
            Date.now().toString(36);

          await supabase.from('teams').insert([
            {
              name: hostTeamName.trim(),
              short_name: hostTeamShortName.trim() || hostTeamName.slice(0, 4).toUpperCase(),
              slug: teamSlug,
              city: hostTeamLocality.trim(),
              contact_phone: hostCaptainPhone.trim(),
              logo_url: hostTeamLogoUrl || '/favicon.svg',
            },
          ]);

          // B. Insert into tournament_registrations (Status: approved)
          await supabase.from('tournament_registrations').insert([
            {
              tournament_id: newTournamentId,
              team_name: hostTeamName.trim(),
              captain_name: hostCaptainName.trim(),
              captain_phone: hostCaptainPhone.trim(),
              city_village: hostTeamLocality.trim(),
              logo_url: hostTeamLogoUrl || '/favicon.svg',
              utr_number: 'HOST_TEAM_INDEPENDENT',
              payment_method: 'cash',
              amount_paid: 0,
              status: 'approved',
              payment_status: 'verified',
              notes: 'Official Host Club Team (Auto-Approved)',
              squad: validPlayers,
            },
          ]);
        }

        // C. Create Team Manager Account so Host Captain can manage squad
        const cleanTeamLoginId =
          hostCaptainPhone.replace(/\D/g, '') ||
          `team_${hostTeamShortName.toLowerCase()}`;

        await saveManagedAccount({
          role: 'team_manager',
          name: `${hostCaptainName.trim()} (${hostTeamName.trim()} Captain)`,
          username: cleanTeamLoginId,
          password: organizerPassword.trim() || 'Team@2026',
          phone: hostCaptainPhone.trim(),
          tournament_name: formData.name.trim(),
          assigned_match: 'Host Team Captain',
          status: 'active',
        });
      } catch (err) {
        console.warn('Error saving host team:', err);
      }
    }

    setSubmittedReceipt({
      tournamentId: newTournamentId,
      tournamentName: formData.name.trim(),
      tournamentSlug: tournamentSlug,
      organizerName: isNewAccount ? organizerName.trim() : existingSession?.name || 'Organizer',
      organizerLoginId: activeLoginId,
      organizerPassword: isNewAccount ? organizerPassword.trim() : undefined,
      hostTeamName: registerHostTeam ? hostTeamName.trim() : undefined,
      captainName: registerHostTeam ? hostCaptainName.trim() : undefined,
    });

    setIsSubmitting(false);
  };

  // SUCCESS RECEIPT SCREEN
  if (submittedReceipt) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-xl overflow-hidden p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-100 text-[#16A36A] rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 size={36} />
          </div>

          <div>
            <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
              Tournament Published & Account Created!
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#102D24] mt-3">
              {submittedReceipt.tournamentName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-lg mx-auto">
              Your tournament is now live on CricketMitra! Other teams can discover and register for your cup immediately.
            </p>
          </div>

          {/* Credentials Card */}
          <div className="bg-emerald-950 text-white rounded-2xl p-5 border border-emerald-800 text-left space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-black text-xs uppercase tracking-wider">
              <ShieldCheck size={16} />
              <span>Organizer Host Account Credentials</span>
            </div>
            <p className="text-xs text-emerald-100">
              Sign in at <code className="bg-emerald-900 px-1 py-0.5 rounded text-white font-mono">/login</code> anytime to review team registrations, approve squads, generate ground scorer accounts, and schedule fixtures.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs font-mono">
              <div className="bg-emerald-900/60 p-3 rounded-xl border border-emerald-700/50">
                <span className="text-[10px] text-emerald-300 uppercase block font-bold">Organizer Login ID:</span>
                <span className="font-bold text-white text-sm select-all">{submittedReceipt.organizerLoginId}</span>
              </div>
              {submittedReceipt.organizerPassword && (
                <div className="bg-emerald-900/60 p-3 rounded-xl border border-emerald-700/50">
                  <span className="text-[10px] text-emerald-300 uppercase block font-bold">Password:</span>
                  <span className="font-bold text-white text-sm select-all">{submittedReceipt.organizerPassword}</span>
                </div>
              )}
            </div>
          </div>

          {/* Host Team Info (if registered) */}
          {submittedReceipt.hostTeamName && (
            <div className="bg-[#F4F7F5] rounded-2xl p-4 border border-slate-200 text-left text-xs space-y-1">
              <div className="flex items-center gap-2 font-black text-[#102D24]">
                <Users size={16} className="text-[#16A36A]" />
                <span>Host Team Registered: {submittedReceipt.hostTeamName}</span>
              </div>
              <p className="text-slate-600 text-[11px]">
                Captain: <strong>{submittedReceipt.captainName}</strong> • Entry confirmed as Team #1. You can manage this squad, update player profiles, and choose Playing XI from the Team Dashboard.
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <Link
              href="/dashboard"
              className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow"
            >
              <Trophy size={16} />
              <span>Organizer Dashboard →</span>
            </Link>
            {submittedReceipt.hostTeamName && (
              <Link
                href="/dashboard/team"
                className="bg-[#102D24] hover:bg-slate-800 text-white font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow"
              >
                <Users size={16} />
                <span>Team Dashboard →</span>
              </Link>
            )}
            <Link
              href={`/tournament/${submittedReceipt.tournamentSlug}`}
              className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5"
            >
              <span>Public Tournament Page</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Back Link */}
      <Link
        href="/tournaments"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24] font-bold"
      >
        <ArrowLeft size={16} />
        <span>Back to Tournaments Directory</span>
      </Link>

      {/* Spotlight Header Banner */}
      <div className="bg-[#102D24] rounded-3xl p-6 sm:p-8 text-white space-y-3 border border-emerald-900 shadow-xl">
        <div className="inline-flex items-center gap-2 bg-[#16A36A] text-white font-black text-xs px-3 py-1 rounded-full uppercase tracking-wider">
          <Sparkles size={14} />
          <span>Host Tournament & Register Team</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
          Launch Your Cricket Tournament
        </h1>
        <p className="text-xs sm:text-sm text-emerald-200 max-w-2xl leading-relaxed">
          Create your Organizer Account, publish your tournament rules and venue, and register your host club team all in one unified form.
        </p>
      </div>

      {formError && (
        <div className="p-4 bg-red-50 border border-red-300 rounded-2xl flex items-center gap-3 text-red-900 font-bold text-xs sm:text-sm">
          <Info size={18} className="text-red-600 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* SECTION 1: ORGANIZER ACCOUNT & HOST IDENTITY */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
                1
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                  Tournament Host & Organizer Account
                </h2>
                <p className="text-xs text-slate-500">
                  Your credentials to log in, approve teams, schedule fixtures, and create ground scorers
                </p>
              </div>
            </div>
            {existingSession && (
              <span className="text-[11px] bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full">
                Signed In
              </span>
            )}
          </div>

          {existingSession && useExistingAccount ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <span className="text-slate-500">Publishing under active host account:</span>
                <div className="font-bold text-[#102D24] text-sm">
                  {existingSession.name} ({existingSession.tournamentName || 'Host'})
                </div>
                <div className="text-slate-500 text-[11px]">Login ID: {existingSession.loginId}</div>
              </div>
              <button
                type="button"
                onClick={() => setUseExistingAccount(false)}
                className="text-[11px] font-bold text-[#16A36A] hover:underline self-start sm:self-auto"
              >
                Create a different host account
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Organizer Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sanjay Kumar Verma"
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Cricket Club / Organizing Committee *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sarotiya Youth Cricket Club"
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    WhatsApp Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43211"
                    value={organizerPhone}
                    onChange={(e) => setOrganizerPhone(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Organizer Login ID / Email *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. spl_organizer or email"
                    value={organizerLoginId}
                    onChange={(e) => setOrganizerLoginId(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Account Password * (Min 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Create a password"
                      value={organizerPassword}
                      onChange={(e) => setOrganizerPassword(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-start-3">
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Repeat password"
                    value={confirmOrganizerPassword}
                    onChange={(e) => setConfirmOrganizerPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SECTION 2: TOURNAMENT DETAILS & GROUND RULES */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              2
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Tournament Profile, Dates & Rules
              </h2>
              <p className="text-xs text-slate-500">
                Official tournament name, match overs, prizes, and local match conditions
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Tournament Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Sarotiya Premier League 2026 (SPL Season 4)"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-[#102D24] focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Location / Village / Block *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sarotiya, Mahagama (Godda)"
                  value={formData.locality}
                  onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Venue / Ground Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gandhi Maidan, Sarotiya"
                  value={formData.venue_name}
                  onChange={(e) => setFormData({ ...formData, venue_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tournament Start Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tournament Grand Finale Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            {/* Match Format & Ball */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Format
                </label>
                <select
                  value={formData.format}
                  onChange={(e) => setFormData({ ...formData, format: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="group_knockout">Group Stage + Knockout</option>
                  <option value="league">League (Points Table)</option>
                  <option value="knockout">Pure Knockout</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Match Type & Overs
                </label>
                <select
                  value={formData.match_type}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      match_type: e.target.value,
                      overs: e.target.value === 'T10' ? 10 : 20,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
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
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="green_tennis">Green Tennis Ball (Heavy)</option>
                  <option value="red_tennis">Red Tennis Ball</option>
                  <option value="leather">Leather Season Ball</option>
                </select>
              </div>
            </div>

            {/* Fees & Prizes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Team Entry Fee (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={formData.entry_fee}
                  onChange={(e) => setFormData({ ...formData, entry_fee: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-[#102D24] focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  1st Prize / Champion (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={formData.prize_first}
                  onChange={(e) => setFormData({ ...formData, prize_first: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-[#F4B942] bg-emerald-950 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Runner-Up Prize (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={formData.prize_second}
                  onChange={(e) => setFormData({ ...formData, prize_second: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            {/* UPI Payment for Teams */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Organizer UPI ID (For Team Entry Fee) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. sarotiya.sports@upi"
                  value={formData.organizer_upi_id}
                  onChange={(e) => setFormData({ ...formData, organizer_upi_id: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Village Locality / Anti-Ringer Rule
                </label>
                <select
                  value={formData.locality_rule}
                  onChange={(e) => setFormData({ ...formData, locality_rule: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="Single Village / Panchayat Only (सिर्फ एक ही गांव/पंचायत के खिलाड़ी - No Ringers)">
                    Single Village / Panchayat Only (100% Local)
                  </option>
                  <option value="Single Block / District Only (केवल प्रखंड/जिले के खिलाड़ी)">
                    Single Block / District Only (Godda District)
                  </option>
                  <option value="Open Tournament (ओपन टूर्नामेंट - सभी खिलाड़ी मान्य)">
                    Open Tournament (Open to all)
                  </option>
                </select>
              </div>
            </div>

            {/* Banner photo */}
            <div>
              <ImageUpload
                label="Tournament Banner / Poster Photo"
                value={formData.banner_url}
                onChange={(url) => setFormData({ ...formData, banner_url: url })}
                aspectRatio="banner"
                placeholderText="Upload Tournament Poster or Ground Photo"
                helperText="Appears on public tournament discovery card and header"
              />
            </div>
          </div>
        </div>

        {/* SECTION 3: HOST TEAM DETAILS & SQUAD (TEAM DETAILS WITH TOURNAMENT) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
                3
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                  Host Club Team Details & Playing Squad
                </h2>
                <p className="text-xs text-slate-500">
                  Register your home team as Team #1 in this tournament along with squad details
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer bg-emerald-50 px-3.5 py-1.5 rounded-xl border border-emerald-200 text-xs font-bold text-emerald-950">
              <input
                type="checkbox"
                checked={registerHostTeam}
                onChange={(e) => setRegisterHostTeam(e.target.checked)}
                className="w-4 h-4 rounded text-[#16A36A]"
              />
              <span>Register Host Team</span>
            </label>
          </div>

          {registerHostTeam && (
            <div className="space-y-6 animate-fadeIn">
              <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <ShieldCheck size={16} className="text-[#16A36A]" />
                  <span>Team Squad Managed Centrally via Team Account</span>
                </div>
                <p className="text-emerald-800">
                  All players in this team squad are managed under this team. Individual players do not need separate accounts. The team captain can update profiles and pick the Starting 11 from the Team Dashboard.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Host Team Name *
                    </label>
                    <input
                      type="text"
                      required={registerHostTeam}
                      placeholder="e.g. Sarotiya Super Kings"
                      value={hostTeamName}
                      onChange={(e) => setHostTeamName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Short Code (3-4 chars)
                      </label>
                      <input
                        type="text"
                        maxLength={5}
                        placeholder="e.g. SSK"
                        value={hostTeamShortName}
                        onChange={(e) => setHostTeamShortName(e.target.value.toUpperCase())}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Team Village / Locality *
                      </label>
                      <input
                        type="text"
                        required={registerHostTeam}
                        placeholder="e.g. Sarotiya, Mahagama"
                        value={hostTeamLocality}
                        onChange={(e) => setHostTeamLocality(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Captain Full Name *
                      </label>
                      <input
                        type="text"
                        required={registerHostTeam}
                        placeholder="e.g. Aman Verma"
                        value={hostCaptainName}
                        onChange={(e) => setHostCaptainName(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Captain WhatsApp Number *
                      </label>
                      <input
                        type="tel"
                        required={registerHostTeam}
                        placeholder="+91 98765 43213"
                        value={hostCaptainPhone}
                        onChange={(e) => setHostCaptainPhone(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Team Logo */}
                <div>
                  <ImageUpload
                    label="Host Team Crest / Logo"
                    value={hostTeamLogoUrl}
                    onChange={setHostTeamLogoUrl}
                    aspectRatio="square"
                    placeholderText="Upload Team Logo"
                    helperText="Square emblem"
                    presets={[
                      { label: '🏏 Ball', url: '/favicon.svg' },
                      { label: '🏆 Gold', url: '/icon-192.png' },
                    ]}
                  />
                </div>
              </div>

              {/* Squad List */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-xs text-[#102D24] uppercase tracking-wider">
                    Initial Playing Squad ({hostSquad.length} Players)
                  </div>
                  <button
                    type="button"
                    onClick={addSquadPlayer}
                    className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#16A36A] font-bold px-3 py-1.5 rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add Player</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {hostSquad.map((player, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                    >
                      <div className="sm:col-span-1 text-center font-mono font-bold text-slate-400 text-xs">
                        #{idx + 1}
                      </div>
                      <div className="sm:col-span-6">
                        <input
                          type="text"
                          placeholder={`Player ${idx + 1} Name`}
                          value={player.name}
                          onChange={(e) => updateSquadPlayer(idx, 'name', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <select
                          value={player.role}
                          onChange={(e) =>
                            updateSquadPlayer(idx, 'role', e.target.value as SquadMember['role'])
                          }
                          className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                        >
                          <option value="Batsman">Batsman</option>
                          <option value="Bowler">Bowler</option>
                          <option value="All-Rounder">All-Rounder</option>
                          <option value="Wicket-Keeper">Wicket-Keeper</option>
                        </select>
                      </div>
                      <div className="sm:col-span-1 text-center">
                        {hostSquad.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeSquadPlayer(idx)}
                            className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SUBMIT BUTTON */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#16A36A] hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-50 text-white font-black py-4 px-6 rounded-2xl text-base shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <span>Publishing Tournament & Creating Account...</span>
            ) : (
              <>
                <CheckCircle2 size={20} />
                <span>Publish Tournament & Create Host Account Now</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
