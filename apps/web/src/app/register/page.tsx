'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Trophy,
  ShieldCheck,
  Mail,
  Lock,
  Phone,
  MapPin,
  User,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Building,
  Info,
} from 'lucide-react';
import { findAccountByIdentifier, saveManagedAccount, saveSession, UserSession } from '../../lib/authService';

export default function RegisterPage() {
  const router = useRouter();

  const [accountRole, setAccountRole] = useState<'organizer' | 'team_manager' | 'both'>('organizer');
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [phone, setPhone] = useState('');
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [locality, setLocality] = useState('');
  const [tournamentType, setTournamentType] = useState('tennis');
  const [agreed, setAgreed] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [phoneStatus, setPhoneStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  useEffect(() => {
    const clean = emailOrUsername.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailStatus('idle');
      return;
    }
    setEmailStatus('checking');
    const timer = setTimeout(async () => {
      const res = await findAccountByIdentifier(clean);
      setEmailStatus(res.exists ? 'taken' : 'available');
    }, 450);
    return () => clearTimeout(timer);
  }, [emailOrUsername]);

  useEffect(() => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setPhoneStatus('idle');
      return;
    }
    setPhoneStatus('checking');
    const timer = setTimeout(async () => {
      const res = await findAccountByIdentifier(digits.slice(-10));
      setPhoneStatus(res.exists ? 'taken' : 'available');
    }, 450);
    return () => clearTimeout(timer);
  }, [phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!organizationName.trim()) {
      setErrorMessage('Please enter your Cricket Club or Committee name.');
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      setErrorMessage('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }
    if (!emailOrUsername.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailOrUsername.trim())) {
      setErrorMessage('Please enter a valid Email ID for your account.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Password and Confirm Password do not match.');
      return;
    }
    if (!agreed) {
      setErrorMessage('Please accept the tournament organizer fair-play commitment.');
      return;
    }

    setIsSubmitting(true);
    const cleanUsername = emailOrUsername.trim().toLowerCase();

    try {
      const targetRole = accountRole === 'team_manager' ? 'team_manager' : 'organizer';
      const roleTag =
        accountRole === 'both'
          ? 'Organizer & Team Captain'
          : accountRole === 'team_manager'
          ? 'Team Captain'
          : 'Tournament Director';

      const res = await saveManagedAccount({
        role: targetRole,
        name: `${fullName.trim()} (${organizationName.trim()})`,
        username: cleanUsername,
        password: password.trim(),
        phone: phone.trim(),
        tournament_name: organizationName.trim(),
        assigned_match: roleTag,
        status: 'active',
      });

      if (!res.success) {
        setErrorMessage(res.message || 'This Email ID or Mobile Number is already registered.');
        setIsSubmitting(false);
        return;
      }

      // Establish active session
      const session: UserSession = {
        id: res.account?.id || `usr-org-${Date.now()}`,
        loginId: cleanUsername,
        name: fullName.trim(),
        role: targetRole,
        phone: phone.trim(),
        email: cleanUsername.includes('@') ? cleanUsername : undefined,
        locality: locality.trim(),
        tournamentName: organizationName.trim(),
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(session);

      const destination = accountRole === 'team_manager' ? '/dashboard/team' : '/dashboard';
      const roleSuccessLabel =
        accountRole === 'both'
          ? 'Organizer & Team Captain'
          : accountRole === 'team_manager'
          ? 'Team Captain'
          : 'Tournament Organizer';

      setSuccessMessage(`🎉 ${roleSuccessLabel} account created successfully! Redirecting to your Dashboard...`);
      setTimeout(() => {
        router.push(destination);
      }, 1200);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to create account. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Banner Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 bg-[#102D24] text-[#F4B942] font-black text-xs px-3 py-1.5 rounded-full uppercase tracking-wider shadow">
          <Trophy size={14} />
          <span>Official Account Registration</span>
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Register on CricketMitra
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
          Create your official account as a Tournament Organizer, Team Captain, or both. Manage tournaments, squads, fixtures, and live ground scoring from one place.
        </p>
      </div>

      {/* Role Guidance Notice Box */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs space-y-2 text-amber-900">
        <div className="flex items-center gap-2 font-black text-amber-900">
          <Info size={16} className="text-amber-600 shrink-0" />
          <span>Who can register here?</span>
        </div>
        <p className="text-[11px] text-amber-800 leading-relaxed">
          • <strong>Tournament Organizers:</strong> Launch tournaments, approve team entries, schedule matches, and assign ground scorers.<br />
          • <strong>Team Captains / Managers:</strong> Register directly here or during team entry in the{' '}
          <Link href="/tournaments" className="font-bold underline text-amber-950">
            Tournaments Directory
          </Link>
          {' '}to manage your squad &amp; Playing XI.<br />
          • <strong>Both (Organizer + Captain):</strong> Organize tournaments and also manage your own club team from a single ID.<br />
          • <strong>Ground Scorers:</strong> Receive login credentials directly from your Tournament Organizer.
        </p>
      </div>

      {/* Quick Launch Card */}
      <div className="bg-emerald-950 text-white rounded-2xl p-4 border border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-bold text-white text-sm flex items-center gap-1.5">
            <Trophy size={16} className="text-[#F4B942]" />
            <span>Ready to publish a tournament and enter your home team?</span>
          </div>
          <p className="text-emerald-200 text-[11px] mt-0.5">
            You can create your organizer account, configure tournament rules, and enter your team details in one flow.
          </p>
        </div>
        <Link
          href="/dashboard/tournaments/new"
          className="bg-[#16A36A] hover:bg-emerald-600 text-white font-black px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shrink-0 shadow self-start sm:self-auto"
        >
          <span>Create Tournament →</span>
        </Link>
      </div>

      {/* Registration Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl space-y-6">
        {errorMessage && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-red-900 animate-fadeIn">
            <AlertCircle size={18} className="text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-emerald-900 animate-fadeIn">
            <CheckCircle2 size={18} className="text-[#16A36A] shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Role Selection */}
          <div className="space-y-2">
            <label className="block font-bold text-slate-700">
              How are you registering? <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'organizer' as const, title: 'Tournament Organizer', sub: 'Launch & manage tournaments' },
                { id: 'team_manager' as const, title: 'Team Captain / Manager', sub: 'Join tournaments & manage squad' },
                { id: 'both' as const, title: 'Both (Organizer + Captain)', sub: 'Organize & lead a team' },
              ].map((opt) => {
                const active = accountRole === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAccountRole(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-50 border-[#16A36A] ring-2 ring-[#16A36A]/20'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className={`font-black text-xs ${active ? 'text-[#102D24]' : 'text-slate-700'}`}>
                      {opt.title}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{opt.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {accountRole === 'team_manager' ? 'Captain / Manager Full Name' : 'Full Name'} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-medium"
                />
              </div>
            </div>

            {/* Organization / Club Name */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {accountRole === 'team_manager' ? 'Team / Squad Name' : 'Cricket Club / Committee Name'} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. Royal Youth Cricket Club"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-medium"
                />
              </div>
            </div>

            {/* WhatsApp Phone */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                WhatsApp Mobile Number <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter 10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-medium"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Used for match notices and passwordless sign-in.</p>
              {phoneStatus === 'checking' && (
                <p className="text-[10px] text-slate-500 font-semibold mt-1">Checking mobile number...</p>
              )}
              {phoneStatus === 'available' && (
                <p className="text-[10px] text-emerald-700 font-bold mt-1">✓ Mobile number available</p>
              )}
              {phoneStatus === 'taken' && (
                <p className="text-[10px] text-amber-700 font-bold mt-1">
                  ⚠️ This mobile number is already registered —{' '}
                  <Link href="/login" className="underline text-[#102D24]">
                    Sign in instead
                  </Link>
                </p>
              )}
            </div>

            {/* Email ID */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Email ID <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={emailOrUsername}
                  onChange={(e) => setEmailOrUsername(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-mono font-bold"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Sign in using this Email ID or your Mobile Number.</p>
              {emailStatus === 'checking' && (
                <p className="text-[10px] text-slate-500 font-semibold mt-1">Checking email availability...</p>
              )}
              {emailStatus === 'available' && (
                <p className="text-[10px] text-emerald-700 font-bold mt-1">✓ Email ID available</p>
              )}
              {emailStatus === 'taken' && (
                <p className="text-[10px] text-amber-700 font-bold mt-1">
                  ⚠️ Email ID already registered —{' '}
                  <Link href="/login" className="underline text-[#102D24]">
                    Sign in instead
                  </Link>
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Create Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-mono font-bold"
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

            {/* Confirm Password */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-mono font-bold"
                />
              </div>
            </div>

            {/* Locality */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Ground Locality / Village <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Enter your ground or city locality"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-medium"
              />
            </div>

            {/* Tournament Type */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Primary Match Format</label>
              <select
                value={tournamentType}
                onChange={(e) => setTournamentType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-medium"
              >
                <option value="tennis">Heavy Tennis Ball (Green/Red)</option>
                <option value="tape">Tape Ball (Night/Short Boundary)</option>
                <option value="leather">Leather Ball Standard T20</option>
              </select>
            </div>
          </div>

          {/* Agreement Checkbox */}
          <div className="pt-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-1 w-4 h-4 text-[#16A36A] border-slate-300 rounded focus:ring-[#16A36A]"
              />
              <span className="text-[11px] text-slate-600 leading-tight">
                I confirm that the details provided are accurate and I agree to adhere to CricketMitra fair-play, transparency, and dispute-resolution rules.
              </span>
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-50 text-white font-black py-3.5 px-4 rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            {isSubmitting ? (
              <span>Creating Account...</span>
            ) : (
              <>
                <span>
                  {accountRole === 'team_manager'
                    ? 'Create Team Captain Account & Open Dashboard'
                    : accountRole === 'both'
                    ? 'Create Organizer + Captain Account'
                    : 'Create Organizer Account & Open Dashboard'}
                </span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 text-center">
          <p className="text-xs text-slate-500">
            Already have an organizer or scorer account?{' '}
            <Link href="/login" className="font-black text-[#16A36A] hover:underline">
              Sign In to Your Dashboard
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
