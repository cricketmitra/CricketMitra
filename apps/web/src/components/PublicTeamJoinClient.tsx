'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, CheckCircle2, Smartphone, Download, LogIn, UserPlus, AlertCircle, ArrowLeft } from 'lucide-react';
import { getCurrentSession, saveSession, type UserSession } from '../lib/authService';

interface Props {
  tournamentId: string;
  tournamentName: string;
  tournamentSlug: string;
  venueName: string;
  entryFee: number;
  overs: number;
}

export default function PublicTeamJoinClient({
  tournamentId,
  tournamentName,
  tournamentSlug,
  venueName,
  entryFee,
  overs,
}: Props) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Auth fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [pendingOtpEmail, setPendingOtpEmail] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpInfo, setOtpInfo] = useState('');

  // Team Registration fields (matching app)
  const [teamName, setTeamName] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');
  const [cityVillage, setCityVillage] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const existing = getCurrentSession();
    if (existing) {
      setSession(existing);
      setCaptainName((prev) => prev || existing.name || '');
      setCaptainPhone((prev) => prev || existing.phone || '');
    }
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authMode === 'signup') {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: fullName.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            password,
            roleChoice: 'team_manager',
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (json.requiresVerification) {
          setPendingOtpEmail(email.trim().toLowerCase());
          setOtpInput('');
          setOtpInfo(json.message || `6-digit OTP sent to ${email.trim().toLowerCase()}.`);
          return;
        }
        if (!res.ok || !json.success || !json.user) {
          setAuthError(json.error || json.message || 'Account creation failed.');
          return;
        }
        saveSession(json.user);
        setSession(json.user);
        setCaptainName(json.user.name || fullName.trim());
        setCaptainPhone(json.user.phone || phone.trim());
      } else {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: loginId.trim(),
            password: loginPassword,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (json.requiresVerification) {
          setPendingOtpEmail(loginId.trim().toLowerCase());
          setOtpInput('');
          setOtpInfo(json.message || 'Please enter the 6-digit OTP sent to your email.');
          return;
        }
        if (!res.ok || !json.success || !json.user) {
          setAuthError(json.message || json.error || 'Invalid Login ID or Password.');
          return;
        }
        saveSession(json.user);
        setSession(json.user);
        setCaptainName(json.user.name || '');
        setCaptainPhone(json.user.phone || '');
      }
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: pendingOtpEmail, otp: otpInput.replace(/\D/g, '') }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.user) {
        setAuthError(json.error || 'Invalid or expired OTP.');
        return;
      }
      saveSession(json.user);
      setSession(json.user);
      setCaptainName(json.user.name || fullName.trim());
      setCaptainPhone(json.user.phone || phone.trim());
      setPendingOtpEmail('');
      setOtpInput('');
      setOtpInfo('');
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setAuthError('');
    setOtpInfo('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: pendingOtpEmail, resend: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setAuthError(json.error || 'Could not resend OTP.');
        return;
      }
      setOtpInfo(json.message || 'Fresh 6-digit OTP sent to your email.');
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmitTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!teamName.trim() || !captainName.trim() || !captainPhone.trim()) {
      setSubmitError('Team Name, Captain Name, and Mobile Number are required.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/entities/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          entity: 'tournament_registrations',
          payload: {
            tournament_id: tournamentId,
            team_name: teamName.trim().toUpperCase(),
            captain_name: captainName.trim().toUpperCase(),
            captain_phone: captainPhone.trim(),
            city_village: cityVillage.trim().toUpperCase(),
            utr_number: utrNumber.trim(),
            amount_paid: entryFee > 0 && utrNumber.trim() ? entryFee : 0,
            payment_status: entryFee > 0 && utrNumber.trim() ? 'pending_verification' : 'unpaid',
            payment_method: utrNumber.trim() ? 'upi' : 'cash',
            notes: notes.trim(),
            status: 'pending',
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setSubmitError(json.error || json.message || 'Could not submit team registration.');
        return;
      }
      setSubmitted(true);
    } catch {
      setSubmitError('Network error while submitting registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border-2 border-emerald-200 shadow-xl p-6 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-[#16A36A] flex items-center justify-center">
            <CheckCircle2 size={36} />
          </div>
          <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-800 text-xs font-black px-3 py-1 rounded-full uppercase">
            Pending Organizer Approval
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#102D24]">
            {teamName} Registered!
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Aapki team <strong>{tournamentName}</strong> mein registration ke liye submit ho gayi hai.
          </p>
          <div className="bg-[#102D24] text-white rounded-2xl p-5 space-y-3 text-left">
            <div className="flex items-center gap-2 text-[#F4B942] font-black text-sm">
              <Smartphone size={18} />
              <span>Team &amp; Squad Manage Karein App Mein</span>
            </div>
            <p className="text-xs text-emerald-100 leading-relaxed">
              Players add karne, Playing XI set karne aur match updates dekhne ke liye CricketMitra Android App download karein aur usi ID &amp; Password se login karein.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/download"
                className="inline-flex items-center gap-2 bg-[#F4B942] hover:bg-amber-400 text-[#102D24] font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow transition-colors"
              >
                <Download size={16} />
                <span>Download Android App</span>
              </Link>
              <Link
                href={`/tournament/${tournamentSlug}`}
                className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-xs px-4 py-3 rounded-xl border border-emerald-700"
              >
                <span>Back to Tournament</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <Link
        href={`/tournament/${tournamentSlug}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={15} />
        <span>Back to {tournamentName}</span>
      </Link>

      <div className="bg-[#102D24] text-white rounded-3xl p-6 sm:p-8 border-2 border-emerald-800 shadow-lg space-y-2">
        <div className="inline-flex items-center gap-2 bg-[#16A36A] text-white text-[11px] font-black px-3 py-1 rounded-full uppercase">
          <Users size={13} />
          <span>Team Entry / Join Tournament</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black">{tournamentName}</h1>
        <p className="text-xs sm:text-sm text-emerald-200">
          {venueName} • {overs} Overs • Entry Fee: {entryFee > 0 ? `₹${entryFee.toLocaleString('en-IN')}` : 'FREE'}
        </p>
      </div>

      {/* Step 1: Inline Captain Sign Up / Login */}
      {!session && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex gap-2 bg-[#F4F7F5] p-1 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError('');
              }}
              className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-colors ${
                authMode === 'signup' ? 'bg-[#102D24] text-[#F4B942] shadow' : 'text-slate-600'
              }`}
            >
              <UserPlus size={15} />
              <span>New Captain (Create ID)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-colors ${
                authMode === 'login' ? 'bg-[#102D24] text-[#F4B942] shadow' : 'text-slate-600'
              }`}
            >
              <LogIn size={15} />
              <span>Already Have ID? Login</span>
            </button>
          </div>

          {authError && (
            <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs font-semibold">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {otpInfo && !authError && (
            <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-xs font-semibold">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{otpInfo}</span>
            </div>
          )}

          {pendingOtpEmail ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="text-xs text-slate-600 font-semibold">
                Enter the <strong>6-digit OTP</strong> sent to <strong>{pendingOtpEmail}</strong> to activate your account.
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                className="w-full px-4 py-3 rounded-xl border-2 border-emerald-300 bg-[#F4F7F5] text-center text-2xl font-black tracking-[0.5em] text-[#102D24] focus:outline-none focus:border-[#16A36A]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={authLoading || otpInput.length !== 6}
                  className="flex-1 py-3 rounded-xl bg-[#16A36A] hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-sm shadow transition-colors"
                >
                  {authLoading ? 'Verifying...' : 'Verify OTP & Continue'}
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleResendOtp}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                >
                  Resend OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingOtpEmail('');
                    setOtpInput('');
                    setOtpInfo('');
                    setAuthError('');
                  }}
                  className="px-4 py-3 rounded-xl border border-slate-200 text-slate-500 font-bold text-xs"
                >
                  Change Email
                </button>
              </div>
            </form>
          ) : (
          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'signup' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  <span>Captain Full Name *</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Captain name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  <span>Mobile Number (10 digits) *</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  <span>Email ID *</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="captain@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  <span>Create Password (8+ chars) *</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
                  />
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  <span>Email ID or Mobile Number *</span>
                  <input
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="Email or mobile"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
                  />
                </label>
                <label className="block space-y-1 text-xs font-bold text-slate-700">
                  <span>Password *</span>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-[#16A36A] hover:bg-emerald-600 disabled:opacity-60 text-white font-black py-3 rounded-xl text-sm shadow transition-colors"
            >
              {authLoading
                ? 'Please wait...'
                : authMode === 'signup'
                ? 'Create Captain ID & Continue →'
                : 'Login & Register Team →'}
            </button>
          </form>
          )}
        </div>
      )}

      {/* Step 2: Team Registration Form */}
      {session && (
        <form onSubmit={handleSubmitTeam} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-[11px] font-black uppercase text-[#16A36A]">Signed in as {session.name}</div>
            <h2 className="text-lg font-black text-[#102D24]">Team Details</h2>
          </div>

          {submitError && (
            <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs font-semibold">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
              <span>Team Name *</span>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Sarotiya Super Kings"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Captain Name *</span>
              <input
                type="text"
                required
                value={captainName}
                onChange={(e) => setCaptainName(e.target.value)}
                placeholder="Captain full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Captain Mobile / WhatsApp *</span>
              <input
                type="tel"
                required
                value={captainPhone}
                onChange={(e) => setCaptainPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>City / Village</span>
              <input
                type="text"
                value={cityVillage}
                onChange={(e) => setCityVillage(e.target.value)}
                placeholder="e.g. Godda / Sarotiya"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            {entryFee > 0 && (
              <label className="block space-y-1 text-xs font-bold text-slate-700">
                <span>UPI UTR / Ref No. (Optional)</span>
                <input
                  type="text"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="12-digit transaction ID"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
                />
              </label>
            )}

            <label className="block space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
              <span>Notes (Optional)</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any note for organizer..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#16A36A] hover:bg-emerald-600 disabled:opacity-60 text-white font-black py-3.5 rounded-2xl text-sm shadow-lg transition-colors"
          >
            {submitting ? 'Submitting Team...' : 'Submit Team Registration'}
          </button>
        </form>
      )}
    </div>
  );
}
