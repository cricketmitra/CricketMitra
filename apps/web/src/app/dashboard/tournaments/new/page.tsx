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
  Lock,
  Eye,
  EyeOff,
  Calendar,
  Phone,
  Info,
  LogIn,
  UserPlus,
} from 'lucide-react';
import ImageUpload from '../../../../components/ImageUpload';
import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import {
  getCurrentSession,
  saveManagedAccount,
  saveSession,
  loginWithCredentialsAsync,
  UserSession,
} from '../../../../lib/authService';
import { sendTournamentPublishedEmail, sendHostWelcomeEmail } from '../../../../lib/emailAlerts';

export default function NewTournamentPage() {
  const router = useRouter();
  const [existingSession, setExistingSession] = useState<UserSession | null>(null);

  // Auth Mode for non-logged in users: 'register' | 'login'
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');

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
  } | null>(null);

  // 1. Organizer Account States (For New Registration)
  const [organizerName, setOrganizerName] = useState('');
  const [clubName, setClubName] = useState('');
  const [organizerPhone, setOrganizerPhone] = useState('+91 98765 43211');
  const [organizerLoginId, setOrganizerLoginId] = useState('');
  const [organizerPassword, setOrganizerPassword] = useState('');
  const [confirmOrganizerPassword, setConfirmOrganizerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Organizer Sign-In States (For Existing Account)
  const [loginInputId, setLoginInputId] = useState('');
  const [loginInputPassword, setLoginInputPassword] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // 2. Tournament Details States (NO locality restrictions)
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
    free_hit_rule: 'Yes (All No-Balls)',
    box_boundary_rule: 'No Obstruction (Open Ground)',
  });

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

  // Quick Sign In handler for existing organizers
  const handleQuickSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsAuthenticating(true);

    if (!loginInputId || !loginInputPassword) {
      setFormError('Please enter both your Login ID and Password.');
      setIsAuthenticating(false);
      return;
    }

    const res = await loginWithCredentialsAsync(loginInputId, loginInputPassword);
    setIsAuthenticating(false);

    if (res.success && res.session) {
      setExistingSession(res.session);
      setOrganizerName(res.session.name);
      setOrganizerLoginId(res.session.loginId);
      setOrganizerPhone(res.session.phone || '+91 98765 43211');
      setClubName(res.session.tournamentName || 'Sports Club');
      setFormError(null);
    } else {
      setFormError(res.message || 'Invalid Login ID or Password. Please verify and try again.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Tournament Validation
    if (!formData.name.trim()) {
      setFormError('Please enter Tournament Name.');
      return;
    }
    if (!formData.venue_name.trim()) {
      setFormError('Please enter Venue / Ground Name.');
      return;
    }

    const isNewAccount = !existingSession;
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

    // 1. Create Organizer Account if new (with Duplicate Check)
    if (isNewAccount) {
      const res = await saveManagedAccount({
        role: 'organizer',
        name: `${organizerName.trim()} (${clubName.trim() || 'Tournament Host'})`,
        username: activeLoginId,
        password: organizerPassword.trim(),
        phone: organizerPhone.trim(),
        tournament_name: formData.name.trim(),
        assigned_match: 'Tournament Director',
        status: 'active',
      });

      if (!res.success) {
        setFormError(res.message || 'This account already exists. Please sign in instead.');
        setIsSubmitting(false);
        return;
      }

      const newSession: UserSession = {
        id: res.account?.id || `usr-org-${Date.now()}`,
        loginId: activeLoginId,
        name: organizerName.trim(),
        role: 'organizer',
        phone: organizerPhone.trim(),
        email: activeLoginId.includes('@') ? activeLoginId : undefined,
        locality: formData.locality.trim(),
        tournamentName: formData.name.trim(),
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(newSession);

      // Send Welcome Email alert if email is available
      if (activeLoginId.includes('@')) {
        sendHostWelcomeEmail(activeLoginId, organizerName.trim(), clubName.trim(), activeLoginId);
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
              registered_teams_count: 0,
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

    // Send email alert for tournament publication
    if (activeLoginId.includes('@')) {
      sendTournamentPublishedEmail(
        activeLoginId,
        formData.name.trim(),
        formData.venue_name.trim(),
        `${formData.start_date} to ${formData.end_date}`
      );
    }

    setSubmittedReceipt({
      tournamentId: newTournamentId,
      tournamentName: formData.name.trim(),
      tournamentSlug: tournamentSlug,
      organizerName: isNewAccount ? organizerName.trim() : existingSession?.name || 'Organizer',
      organizerLoginId: activeLoginId,
      organizerPassword: isNewAccount ? organizerPassword.trim() : undefined,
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
              Tournament Published Successfully!
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#102D24] mt-3">
              {submittedReceipt.tournamentName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-lg mx-auto">
              Your tournament is now live on CricketMitra! Other cricket teams can discover and register for your cup immediately.
            </p>
          </div>

          {/* Credentials Card (if new account) */}
          <div className="bg-emerald-950 text-white rounded-2xl p-5 border border-emerald-800 text-left space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-black text-xs uppercase tracking-wider">
              <ShieldCheck size={16} />
              <span>Organizer Host Account Active</span>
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

          {/* Host Team Note */}
          <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-left text-xs space-y-1 text-amber-900">
            <div className="flex items-center gap-2 font-black text-amber-950">
              <Trophy size={16} className="text-amber-700 shrink-0" />
              <span>Want to field your own home club team in this tournament?</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              You can easily register your host team, enter your captain & squad details, and manage Playing XI anytime directly from your <strong>Organizer Dashboard</strong> under the Teams tab.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/dashboard"
              className="flex-1 bg-[#16A36A] hover:bg-emerald-600 text-white font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow"
            >
              <Trophy size={16} />
              <span>Go to Organizer Dashboard →</span>
            </Link>
            <Link
              href={`/tournament/${submittedReceipt.tournamentSlug}`}
              className="flex-1 bg-[#102D24] hover:bg-slate-800 text-white font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow"
            >
              <span>View Public Tournament Page</span>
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
          <span>Host Tournament Console</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
          Launch Your Cricket Tournament
        </h1>
        <p className="text-xs sm:text-sm text-emerald-200 max-w-2xl leading-relaxed">
          Create your Organizer Account or sign in, publish your tournament dates, ground venue, and prizes. Open to all teams and players across regions.
        </p>
      </div>

      {formError && (
        <div className="p-4 bg-red-50 border border-red-300 rounded-2xl flex items-center gap-3 text-red-900 font-bold text-xs sm:text-sm animate-fadeIn">
          <Info size={18} className="text-red-600 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* SECTION 1: ORGANIZER ACCOUNT / SIGN IN */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              1
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Tournament Organizer Identity
              </h2>
              <p className="text-xs text-slate-500">
                Sign in with an existing organizer account or create a new host account
              </p>
            </div>
          </div>
          {existingSession && (
            <span className="text-[11px] bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full">
              Signed In ✓
            </span>
          )}
        </div>

        {existingSession ? (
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
              onClick={() => {
                setExistingSession(null);
                setAuthMode('register');
              }}
              className="text-[11px] font-bold text-[#16A36A] hover:underline self-start sm:self-auto"
            >
              Switch to a different account
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Auth Mode Toggle Tabs */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl gap-1 text-xs font-bold text-slate-600">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setFormError(null);
                }}
                className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  authMode === 'register'
                    ? 'bg-white text-[#102D24] shadow-sm font-black'
                    : 'hover:text-[#102D24]'
                }`}
              >
                <UserPlus size={15} />
                <span>Create New Host Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setFormError(null);
                }}
                className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  authMode === 'login'
                    ? 'bg-white text-[#102D24] shadow-sm font-black'
                    : 'hover:text-[#102D24]'
                }`}
              >
                <LogIn size={15} />
                <span>Sign In with Existing Account</span>
              </button>
            </div>

            {/* TAB A: REGISTER NEW HOST ACCOUNT */}
            {authMode === 'register' && (
              <div className="space-y-4 pt-2">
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

            {/* TAB B: SIGN IN WITH EXISTING ACCOUNT */}
            {authMode === 'login' && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Organizer Login ID / Email *
                    </label>
                    <input
                      type="text"
                      placeholder="Enter registered Login ID"
                      value={loginInputId}
                      onChange={(e) => setLoginInputId(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      placeholder="Enter password"
                      value={loginInputPassword}
                      onChange={(e) => setLoginInputPassword(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <Link href="/forgot-password" className="text-xs text-[#16A36A] font-bold hover:underline">
                    Forgot Password?
                  </Link>

                  <button
                    type="button"
                    disabled={isAuthenticating}
                    onClick={handleQuickSignIn}
                    className="bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-50 text-white font-black py-2.5 px-5 rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    {isAuthenticating ? <span>Signing In...</span> : <span>Sign In & Continue →</span>}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* SECTION 2: TOURNAMENT DETAILS & GROUND RULES (NO LOCALITY RESTRICTIONS) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              2
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Tournament Profile, Dates & Prizes
              </h2>
              <p className="text-xs text-slate-500">
                Official tournament name, match overs, prizes, and ground rules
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
                  Location / City / Block *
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

            {/* UPI Payment for Teams & Free Hit */}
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
                  Free Hit on No-Ball
                </label>
                <select
                  value={formData.free_hit_rule}
                  onChange={(e) => setFormData({ ...formData, free_hit_rule: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="Yes (All No-Balls)">Yes (All No-Balls)</option>
                  <option value="Yes (Only Front Foot Overstep)">Yes (Only Front Foot Overstep)</option>
                  <option value="No Free Hit">No Free Hit</option>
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
                helperText="Banner photo shown on the tournament profile and fixtures"
              />
            </div>
          </div>
        </div>

        {/* SUBMIT BUTTON */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#16A36A] hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-50 text-white font-black py-4 px-6 rounded-2xl text-base shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <span>Publishing Tournament...</span>
            ) : (
              <>
                <CheckCircle2 size={20} />
                <span>Publish Tournament Now</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
