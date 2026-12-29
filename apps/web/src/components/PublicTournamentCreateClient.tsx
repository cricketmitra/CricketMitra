'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trophy, CheckCircle2, Smartphone, Download, LogIn, UserPlus, AlertCircle, ArrowRight } from 'lucide-react';
import { getCurrentSession, saveSession, type UserSession } from '../lib/authService';
import { getTodayIstYMD } from '../lib/dateUtils';

export default function PublicTournamentCreateClient() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Auth form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [pendingOtpEmail, setPendingOtpEmail] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpInfo, setOtpInfo] = useState('');

  // Tournament form fields (same fields as Android App)
  const todayIst = getTodayIstYMD();
  const [tName, setTName] = useState('');
  const [format, setFormat] = useState('knockout');
  const [overs, setOvers] = useState('10');
  const [ballType, setBallType] = useState('green_tennis');
  const [venueName, setVenueName] = useState('');
  const [startDate, setStartDate] = useState(todayIst);
  const [endDate, setEndDate] = useState(todayIst);
  const [teamLimit, setTeamLimit] = useState('16');
  const [entryFee, setEntryFee] = useState('0');
  const [prizeFirst, setPrizeFirst] = useState('0');
  const [prizeSecond, setPrizeSecond] = useState('0');
  const [contactNumber, setContactNumber] = useState('');
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdTournament, setCreatedTournament] = useState<{ name: string; status: string } | null>(null);

  useEffect(() => {
    const existing = getCurrentSession();
    if (existing) {
      setSession(existing);
      if (existing.phone && !contactNumber) setContactNumber(existing.phone);
    }
  }, []);

  const canCreate = session && (session.role === 'organizer' || session.role === 'admin');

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
            roleChoice: 'organizer',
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
          setAuthError(json.error || json.message || 'Account creation failed. Please check details.');
          return;
        }
        saveSession(json.user);
        setSession(json.user);
        setContactNumber(json.user.phone || phone.trim());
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
        if (json.user.phone) setContactNumber(json.user.phone);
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
      setContactNumber(json.user.phone || phone.trim());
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

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!tName.trim() || !venueName.trim()) {
      setSubmitError('Tournament Name and Ground / Venue are required.');
      return;
    }
    setSubmitting(true);
    try {
      const oversNum = Math.max(1, Math.min(50, Number(overs) || 10));
      const res = await fetch('/api/tournaments/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          payload: {
            name: tName.trim().toUpperCase(),
            format,
            overs: oversNum,
            match_type: oversNum === 20 ? 'T20' : oversNum === 10 ? 'T10' : 'CUSTOM',
            ball_type: ballType,
            venue_name: venueName.trim().toUpperCase(),
            start_date: startDate || todayIst,
            end_date: endDate || startDate || todayIst,
            registration_start_date: todayIst,
            registration_end_date: startDate || todayIst,
            team_limit: Math.max(2, Number(teamLimit) || 16),
            entry_fee: Math.max(0, Number(entryFee) || 0),
            prize_first: Math.max(0, Number(prizeFirst) || 0),
            prize_second: Math.max(0, Number(prizeSecond) || 0),
            contact_number: contactNumber.trim() || session?.phone || '',
            description: description.trim(),
            status: 'draft',
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setSubmitError(json.error || json.message || 'Could not create tournament. Please try again.');
        return;
      }
      setCreatedTournament({
        name: tName.trim(),
        status: json.data?.status || 'draft',
      });
    } catch {
      setSubmitError('Network error while submitting tournament. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdTournament) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border-2 border-emerald-200 shadow-xl p-6 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-[#16A36A] flex items-center justify-center">
            <CheckCircle2 size={36} />
          </div>
          <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-800 text-xs font-black px-3 py-1 rounded-full uppercase">
            {createdTournament.status === 'draft' ? 'Pending Admin Approval' : 'Published'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#102D24]">
            {createdTournament.name} Submitted!
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Aapka tournament successfully submit ho gaya hai aur <strong>Admin Approval</strong> ke liye bhej diya gaya hai.
            Approve hone ke baad teams join kar sakengi.
          </p>
          <div className="bg-[#102D24] text-white rounded-2xl p-5 space-y-3 text-left">
            <div className="flex items-center gap-2 text-[#F4B942] font-black text-sm">
              <Smartphone size={18} />
              <span>Tournament Manage Karein CricketMitra App Mein</span>
            </div>
            <p className="text-xs text-emerald-100 leading-relaxed">
              Matches schedule karne, team approvals, live ball-by-ball scoring aur YouTube Live ke liye CricketMitra Android App download karein aur usi ID &amp; Password se login karein.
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
                href="/tournaments"
                className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-xs px-4 py-3 rounded-xl border border-emerald-700"
              >
                <span>View Tournaments</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="bg-[#102D24] text-white rounded-3xl p-6 sm:p-8 border-2 border-emerald-800 shadow-lg space-y-2">
        <div className="inline-flex items-center gap-2 bg-[#16A36A] text-white text-[11px] font-black px-3 py-1 rounded-full uppercase">
          <Trophy size={13} />
          <span>Host a Tournament</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black">Create Your Cricket Tournament</h1>
        <p className="text-xs sm:text-sm text-emerald-200">
          Naya organizer account banayein ya apni existing ID se login karein. Tournament submit hone ke baad Admin approval ke liye jayega, aur management CricketMitra App mein hoga.
        </p>
      </div>

      {/* Step 1: Inline Organizer Sign Up / Login */}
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
              <span>New Organizer (Create ID)</span>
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
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1 text-xs font-bold text-slate-700">
                    <span>Full Name *</span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Organizer name"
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
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1 text-xs font-bold text-slate-700">
                    <span>Email ID *</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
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
              </>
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
                ? 'Create Organizer ID & Continue →'
                : 'Login & Continue to Form →'}
            </button>
          </form>
          )}
        </div>
      )}

      {/* Non-organizer notice */}
      {session && !canCreate && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-900 space-y-2">
          <div className="font-black">Organizer Account Required</div>
          <p className="text-xs">
            Aap abhi <strong>{session.name} ({session.role})</strong> se logged in hain. Tournament create karne ke liye Organizer account use karein ya Android App download karein.
          </p>
          <Link href="/download" className="inline-flex items-center gap-1.5 text-xs font-black text-[#102D24] underline">
            <Download size={14} /> Download Android App
          </Link>
        </div>
      )}

      {/* Step 2: Tournament Create Form (exact same fields as app) */}
      {canCreate && (
        <form onSubmit={handleCreateTournament} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="text-[11px] font-black uppercase text-[#16A36A]">Signed in as {session.name}</div>
              <h2 className="text-lg font-black text-[#102D24]">Tournament Details</h2>
            </div>
            <span className="text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full">
              Admin Approval Required
            </span>
          </div>

          {submitError && (
            <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs font-semibold">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
              <span>Tournament Name *</span>
              <input
                type="text"
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="e.g. Sarotiya Premier League 2027"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Format</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-semibold focus:outline-none focus:border-[#16A36A]"
              >
                <option value="knockout">Knockout</option>
                <option value="league">League</option>
                <option value="league_plus_knockout">League + Knockout</option>
              </select>
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Overs per Innings *</span>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={overs}
                onChange={(e) => setOvers(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Ball Type</span>
              <select
                value={ballType}
                onChange={(e) => setBallType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-semibold focus:outline-none focus:border-[#16A36A]"
              >
                <option value="green_tennis">Green Tennis Ball</option>
                <option value="red_tennis">Red Tennis Ball</option>
                <option value="leather_ball">Leather Ball</option>
              </select>
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Team Limit</span>
              <input
                type="number"
                min={2}
                max={128}
                value={teamLimit}
                onChange={(e) => setTeamLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
              <span>Ground / Venue Name *</span>
              <input
                type="text"
                required
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="e.g. High School Ground, Godda"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Start Date (IST)</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>End Date (IST)</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Entry Fee (₹)</span>
              <input
                type="number"
                min={0}
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>Contact Mobile / WhatsApp *</span>
              <input
                type="tel"
                required
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>1st Prize (₹)</span>
              <input
                type="number"
                min={0}
                value={prizeFirst}
                onChange={(e) => setPrizeFirst(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700">
              <span>2nd Prize (₹)</span>
              <input
                type="number"
                min={0}
                value={prizeSecond}
                onChange={(e) => setPrizeSecond(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
              <span>Description / Ground Rules</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional tournament rules, reporting time, prize details..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F4F7F5] text-sm font-medium focus:outline-none focus:border-[#16A36A]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#16A36A] hover:bg-emerald-600 disabled:opacity-60 text-white font-black py-3.5 rounded-2xl text-sm shadow-lg transition-colors"
          >
            {submitting ? 'Submitting Tournament...' : 'Submit Tournament for Admin Approval'}
          </button>
        </form>
      )}
    </div>
  );
}
