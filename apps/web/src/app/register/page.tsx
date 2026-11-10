'use client';

import React, { useState } from 'react';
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
import { saveManagedAccount, saveSession, UserSession } from '../../lib/authService';

export default function OrganizerRegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [phone, setPhone] = useState('');
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [locality, setLocality] = useState('Sarotiya, Mahagama (Godda)');
  const [tournamentType, setTournamentType] = useState('tennis');
  const [agreed, setAgreed] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
    if (!emailOrUsername.trim()) {
      setErrorMessage('Please provide an Email or Login ID for your organizer account.');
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
      const res = await saveManagedAccount({
        role: 'organizer',
        name: `${fullName.trim()} (${organizationName.trim()})`,
        username: cleanUsername,
        password: password.trim(),
        phone: phone.trim(),
        tournament_name: organizationName.trim(),
        assigned_match: 'Tournament Director',
        status: 'active',
      });

      if (!res.success) {
        setErrorMessage(res.message || 'This Login ID / Username is already registered.');
        setIsSubmitting(false);
        return;
      }

      // Establish active session
      const session: UserSession = {
        id: res.account?.id || `usr-org-${Date.now()}`,
        loginId: cleanUsername,
        name: fullName.trim(),
        role: 'organizer',
        phone: phone.trim(),
        email: cleanUsername.includes('@') ? cleanUsername : undefined,
        locality: locality.trim(),
        tournamentName: organizationName.trim(),
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(session);

      setSuccessMessage('🎉 Organizer account created successfully! Redirecting to your Host Dashboard...');
      setTimeout(() => {
        router.push('/dashboard');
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
          <span>Tournament Host & Organizer Registration</span>
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Host Your Cricket Tournament
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
          Register your club or sports committee on CricketMitra to launch tournaments, manage team applications, schedule matches, and assign ground scorers.
        </p>
      </div>

      {/* Role Guidance Notice Box */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs space-y-2 text-amber-900">
        <div className="flex items-center gap-2 font-black text-amber-900">
          <Info size={16} className="text-amber-600 shrink-0" />
          <span>Strict Role Guidance: Who can register here?</span>
        </div>
        <p className="text-[11px] text-amber-800 leading-relaxed">
          • <strong>Tournament Organizers & Hosts:</strong> Use this form to create your organizer dashboard account.<br />
          • <strong>Team Captains & Squads:</strong> Do not register here. Your team account will be created automatically when you join a tournament via the{' '}
          <Link href="/tournaments" className="font-bold underline text-amber-950">
            Tournaments Directory
          </Link>.<br />
          • <strong>Match Scorers:</strong> Ground scorers receive their login credentials directly from their tournament host.
        </p>
      </div>

      {/* Quick Launch Card */}
      <div className="bg-emerald-950 text-white rounded-2xl p-4 border border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-bold text-white text-sm flex items-center gap-1.5">
            <Trophy size={16} className="text-[#F4B942]" />
            <span>Ready to publish tournament and register your home team?</span>
          </div>
          <p className="text-emerald-200 text-[11px] mt-0.5">
            You can create your account, configure tournament rules, and enter host team details all in one step.
          </p>
        </div>
        <Link
          href="/dashboard/tournaments/new"
          className="bg-[#16A36A] hover:bg-emerald-600 text-white font-black px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shrink-0 shadow self-start sm:self-auto"
        >
          <span>Host Tournament with Team →</span>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Organizer Full Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Sanjay Kumar"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-medium"
                />
              </div>
            </div>

            {/* Organization / Club Name */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Cricket Club / Committee <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. Sarotiya Youth Cricket Club"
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
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 9876543211"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-medium"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Used for match notices and captain communication.</p>
            </div>

            {/* Email / Login ID */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Email / Login Username <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={emailOrUsername}
                  onChange={(e) => setEmailOrUsername(e.target.value)}
                  placeholder="e.g. organizer@sarotiya.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A] bg-white font-mono font-bold"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">You will use this ID to sign in at /login.</p>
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
                placeholder="e.g. Gandhi Maidan, Sarotiya, Mahagama"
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
                I confirm that I am an authorized representative of this tournament committee and agree to adhere to CricketMitra fair-play, transparency, and dispute-resolution rules.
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
              <span>Registering Organizer Account...</span>
            ) : (
              <>
                <span>Create Organizer Account & Open Dashboard</span>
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
