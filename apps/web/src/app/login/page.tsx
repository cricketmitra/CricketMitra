'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Shield,
  ArrowRight,
  Mail,
  Lock,
  UserCheck,
  Trophy,
  Activity,
  Users,
  CheckCircle,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import {
  loginWithCredentialsAsync,
  loginWithVerifiedEmailAsync,
  getRoleDashboardUrl,
  UserRole,
} from '../../lib/authService';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-xs text-slate-400">Loading Login...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}

function LoginFormContent() {
  const router = useRouter();

  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  React.useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setTimeout(() => setCooldownSec((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSec]);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successInfo, setSuccessInfo] = useState<{ name: string; role: string; redirectUrl: string } | null>(null);

  // Handle Login submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    if (loginMethod === 'password') {
      if (!loginId || !password) {
        setIsLoading(false);
        setErrorMessage('Please provide both your Login ID and Password.');
        return;
      }

      const res = await loginWithCredentialsAsync(loginId, password);
      setIsLoading(false);

      if (res.success && res.session) {
        const redirectUrl = getRoleDashboardUrl(res.session.role);
        setSuccessInfo({
          name: res.session.name,
          role: res.session.role,
          redirectUrl,
        });
        setTimeout(() => {
          router.push(redirectUrl);
        }, 800);
      } else {
        setErrorMessage(res.message || 'Invalid credentials. Please verify your Login ID and Password.');
      }
    } else {
      // Email + Email OTP Flow
      const cleanEmail = emailInput.trim().toLowerCase();
      if (!otpSent) {
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          setIsLoading(false);
          setErrorMessage('Please enter a valid Email ID.');
          return;
        }
        try {
          const otpRes = await fetch('/api/auth/otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'request',
              identifier: cleanEmail,
              email: cleanEmail,
              name: cleanEmail.split('@')[0],
            }),
          });
          const otpJson = await otpRes.json();
          setIsLoading(false);
          if (!otpRes.ok || !otpJson?.success) {
            if (otpJson?.retryAfterSeconds) setCooldownSec(Number(otpJson.retryAfterSeconds));
            setErrorMessage(otpJson?.error || 'Failed to send Email OTP.');
            return;
          }
          setOtpSent(true);
          setCooldownSec(Number(otpJson.cooldownSeconds || 60));
        } catch (err: any) {
          setIsLoading(false);
          setErrorMessage(err?.message || 'Failed to send Email OTP.');
        }
      } else {
        if (!/^\d{6}$/.test(otpCode.trim())) {
          setIsLoading(false);
          setErrorMessage('Please enter the 6-digit Email OTP code.');
          return;
        }
        try {
          const verifyRes = await fetch('/api/auth/otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'verify',
              identifier: cleanEmail,
              otp: otpCode.trim(),
            }),
          });
          const verifyJson = await verifyRes.json();
          if (!verifyRes.ok || !verifyJson?.success) {
            setIsLoading(false);
            setErrorMessage(verifyJson?.error || 'Invalid or expired Email OTP.');
            return;
          }
          const res = await loginWithVerifiedEmailAsync(cleanEmail);
          setIsLoading(false);
          if (res.success && res.session) {
            const redirectUrl = getRoleDashboardUrl(res.session.role);
            setSuccessInfo({
              name: res.session.name,
              role: res.session.role,
              redirectUrl,
            });
            setTimeout(() => {
              router.push(redirectUrl);
            }, 800);
          } else {
            setErrorMessage(res.message || 'No account found for this Email ID.');
          }
        } catch (err: any) {
          setIsLoading(false);
          setErrorMessage(err?.message || 'OTP verification failed.');
        }
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 bg-[#102D24] text-[#F4B942] font-black text-xs px-3 py-1.5 rounded-full uppercase tracking-wider">
          <Shield size={14} />
          <span>Unified Access Portal</span>
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Sign In to CricketMitra
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          One unified login for all users. Enter your ID and password to access your role-specific dashboard.
        </p>
      </div>

      {/* Main Login Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        {/* Login Method Toggle */}
        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl gap-1 text-xs font-bold text-slate-600">
          <button
            type="button"
            onClick={() => {
              setLoginMethod('password');
              setErrorMessage('');
            }}
            className={`py-2 rounded-xl transition-all ${
              loginMethod === 'password'
                ? 'bg-white text-[#102D24] shadow-sm font-black'
                : 'hover:text-[#102D24]'
            }`}
          >
            Email / Mobile & Password
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMethod('otp');
              setErrorMessage('');
            }}
            className={`py-2 rounded-xl transition-all ${
              loginMethod === 'otp'
                ? 'bg-white text-[#102D24] shadow-sm font-black'
                : 'hover:text-[#102D24]'
            }`}
          >
            Email & Email OTP
          </button>
        </div>

        {/* Success Alert */}
        {successInfo && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-emerald-900 text-xs font-bold animate-fadeIn">
            <CheckCircle size={20} className="text-[#16A36A] shrink-0" />
            <div>
              <p>Welcome, {successInfo.name}! (Role: <span className="uppercase">{successInfo.role.replace('_', ' ')}</span>)</p>
              <p className="text-[11px] font-normal text-emerald-700">Redirecting to your dashboard at {successInfo.redirectUrl}...</p>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-700 text-xs font-semibold">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4 text-xs sm:text-sm">
          {loginMethod === 'password' ? (
            <>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Login ID (Email, Username, or Phone)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="e.g. scorer, organizer@sarotiya.com, or admin"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A]"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Enter your Email, Phone number, or Organizer-created Login ID (e.g. <span className="font-mono text-emerald-700 font-bold">scorer</span>, <span className="font-mono text-emerald-700 font-bold">organizer</span>).
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">Password</label>
                  <Link href="/forgot-password" className="text-[11px] text-[#16A36A] font-bold hover:underline">
                    Forgot Password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter account password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A]"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {!otpSent ? (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Registered Email ID
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="e.g. organizer@sarotiya.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A]"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Enter your registered Email ID to receive a 6-digit login OTP on your email.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-700">Enter 6-Digit Email OTP</label>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
                      }}
                      className="text-[11px] text-[#16A36A] font-bold hover:underline"
                    >
                      Change Email ({emailInput})
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="w-full px-3.5 py-2.5 text-center text-xl tracking-widest font-black rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Enter the 6-digit OTP sent to your email.</span>
                    {cooldownSec > 0 ? (
                      <span>Resend in {cooldownSec}s</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                        }}
                        className="text-[#16A36A] font-bold hover:underline"
                      >
                        Resend OTP
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={isLoading || !!successInfo}
            className="w-full bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-50 text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <span>Authenticating...</span>
            ) : loginMethod === 'otp' && !otpSent ? (
              <span>Send OTP Code</span>
            ) : (
              <>
                <span>Sign In to Dashboard</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 text-center space-y-2 text-xs">
          <p className="text-slate-600">
            Hosting a cricket tournament?{' '}
            <Link href="/register" className="font-bold text-[#16A36A] hover:underline">
              Register as Tournament Organizer →
            </Link>
          </p>
          <p className="text-slate-500 text-[11px]">
            Leading a team?{' '}
            <Link href="/tournaments" className="font-bold text-slate-700 hover:text-[#16A36A] hover:underline">
              Browse Tournaments to Register Team & Squad →
            </Link>
          </p>
        </div>
      </div>

      {/* AUTHORIZED ROLE ACCESS DIRECTORY & GUIDANCE */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Shield size={18} className="text-[#16A36A]" />
          <h2 className="text-sm font-black text-[#102D24] uppercase tracking-wider">
            Account Architecture & Access Roles
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1">
            <div className="flex items-center gap-1.5 font-black text-[#102D24]">
              <Trophy size={14} className="text-[#16A36A]" />
              <span>1. Tournament Hosts & Organizers</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Registered via <Link href="/register" className="text-[#16A36A] font-bold underline">/register</Link>. Host tournaments, approve team squads, schedule fixtures, and generate scorer & umpire credentials.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1">
            <div className="flex items-center gap-1.5 font-black text-[#102D24]">
              <Users size={14} className="text-amber-600" />
              <span>2. Team Captains & Managers</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Account created automatically when registering your team for a tournament. Sign in to manage your squad, player profiles, and Playing XI lineup.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1">
            <div className="flex items-center gap-1.5 font-black text-[#102D24]">
              <Activity size={14} className="text-blue-600" />
              <span>3. Ground Scorers & Umpires</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Created directly by the Tournament Organizer from their dashboard. Use your assigned Login ID & password to operate the ball-by-ball scoring console.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F4F7F5] border border-slate-200 space-y-1">
            <div className="flex items-center gap-1.5 font-black text-[#102D24]">
              <Shield size={14} className="text-purple-600" />
              <span>4. Master Platform Admin</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Dedicated master administrator account (<code className="text-purple-700 font-bold font-mono">cricketmitraofficial@gmail.com</code>) to manage CMS, logos, settings, and platform health.
            </p>
          </div>
        </div>

        {/* Players Notice */}
        <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-950 flex items-start gap-2.5">
          <UserCheck size={18} className="text-[#16A36A] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-emerald-900">Notice for Individual Players:</span>{' '}
            Players do not need separate individual login accounts. All player details, batting/bowling statistics, and match lineups are managed directly by your Team Captain / Manager through their Team Dashboard.
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>Need help logging in? Contact official ground support</span>
          <Link href="/contact" className="font-bold text-[#16A36A] hover:underline">
            Contact Support →
          </Link>
        </div>
      </div>
    </div>
  );
}
