'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Shield,
  KeyRound,
  ArrowRight,
  Phone,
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
  loginWithCredentials,
  loginWithCredentialsAsync,
  loginWithOtp,
  DEMO_ACCOUNTS,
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
  const searchParams = useSearchParams();

  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+91');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successInfo, setSuccessInfo] = useState<{ name: string; role: string; redirectUrl: string } | null>(null);

  // Auto-fill from query parameters if provided
  useEffect(() => {
    const roleParam = searchParams.get('role') as UserRole | null;
    const tabParam = searchParams.get('tab');

    if (roleParam && DEMO_ACCOUNTS[roleParam]) {
      setLoginId(DEMO_ACCOUNTS[roleParam].loginId);
      setPassword(DEMO_ACCOUNTS[roleParam].password);
    } else if (tabParam === 'admin') {
      setLoginId(DEMO_ACCOUNTS.admin.loginId);
      setPassword(DEMO_ACCOUNTS.admin.password);
    }
  }, [searchParams]);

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
        setErrorMessage(res.message || 'Invalid credentials.');
      }
    } else {
      setTimeout(() => {
        setIsLoading(false);
        // Mobile OTP Flow
        if (!otpSent) {
          if (!phoneNumber || phoneNumber.length < 10) {
            setErrorMessage('Please enter a valid mobile number.');
            return;
          }
          setOtpSent(true);
          setErrorMessage('');
        } else {
          const res = loginWithOtp(phoneNumber, otpCode);
          if (res.success && res.session) {
            const redirectUrl = getRoleDashboardUrl(res.session.role);
            setSuccessInfo({
              name: res.session.name,
              role: res.session.role,
              redirectUrl,
            });
            setTimeout(() => {
              router.push(redirectUrl);
            }, 1000);
          } else {
            setErrorMessage(res.message || 'Invalid OTP code.');
          }
        }
      }, 600);
    }
  };

  // Quick 1-click login for demo accounts
  const quickLoginAs = (role: UserRole) => {
    const acc = DEMO_ACCOUNTS[role];
    setLoginId(acc.loginId);
    setPassword(acc.password);
    setLoginMethod('password');
    setErrorMessage('');

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      const res = loginWithCredentials(acc.loginId, acc.password);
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
      }
    }, 400);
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
            Login ID & Password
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
            Mobile OTP Verification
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
                  <span className="text-[11px] text-slate-400">Case-sensitive</span>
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
                    Mobile Number (E.164 Format)
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A]"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    A 6-digit OTP code will be generated for instant demo verification.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-700">Enter 6-Digit OTP</label>
                    <button
                      type="button"
                      onClick={() => setOtpSent(false)}
                      className="text-[11px] text-[#16A36A] font-bold hover:underline"
                    >
                      Change Number ({phoneNumber})
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 123456"
                    className="w-full px-3.5 py-2.5 text-center text-xl tracking-widest font-black rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
                  />
                  <p className="text-[11px] text-slate-400 text-center">
                    Demo OTP is: <span className="font-mono font-bold text-slate-700">123456</span>
                  </p>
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

        <div className="border-t border-slate-100 pt-4 text-center">
          <p className="text-xs text-slate-500">
            Don&apos;t have an account yet?{' '}
            <Link href="/register" className="font-bold text-[#16A36A] hover:underline">
              Create an Account
            </Link>
          </p>
        </div>
      </div>

      {/* QUICK 1-CLICK ROLE DEMO LOGINS */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound size={16} className="text-[#16A36A]" />
          <h2 className="text-sm font-black text-[#102D24] uppercase tracking-wider">
            One-Click Demo Account Access
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          Click any role below to automatically authenticate and enter that role&apos;s dedicated backend dashboard:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 1. Platform Admin */}
          <button
            type="button"
            onClick={() => quickLoginAs('admin')}
            className="text-left p-4 rounded-2xl border-2 border-red-200 bg-red-50/50 hover:bg-red-50 hover:border-red-400 transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-black text-red-800 uppercase flex items-center gap-1.5">
                <Shield size={14} className="text-red-600" />
                Platform Admin
              </span>
              <span className="text-[11px] text-red-600 group-hover:translate-x-0.5 transition-transform">
                Enter /admin →
              </span>
            </div>
            <div className="text-xs font-bold text-slate-800">admin@cricketmitra.in</div>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Full control over tournaments, user roles, localities (Sarotiya/Godda), feature flags & usage limits.
            </p>
          </button>

          {/* 2. Tournament Organizer */}
          <button
            type="button"
            onClick={() => quickLoginAs('organizer')}
            className="text-left p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 hover:border-emerald-400 transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-black text-emerald-800 uppercase flex items-center gap-1.5">
                <Trophy size={14} className="text-[#16A36A]" />
                Tournament Organizer
              </span>
              <span className="text-[11px] text-emerald-600 group-hover:translate-x-0.5 transition-transform">
                Enter /dashboard →
              </span>
            </div>
            <div className="text-xs font-bold text-slate-800">organizer@sarotiya.com</div>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Host tournaments, approve teams, schedule matches, assign scorers & connect WhatsApp.
            </p>
          </button>

          {/* 3. Match Scorer */}
          <button
            type="button"
            onClick={() => quickLoginAs('scorer')}
            className="text-left p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/50 hover:bg-blue-50 hover:border-blue-400 transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-black text-blue-800 uppercase flex items-center gap-1.5">
                <Activity size={14} className="text-blue-600" />
                Match Scorer
              </span>
              <span className="text-[11px] text-blue-600 group-hover:translate-x-0.5 transition-transform">
                Enter /dashboard/scorer →
              </span>
            </div>
            <div className="text-xs font-bold text-slate-800">scorer@cricketmitra.in</div>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Live ground scoring console, ball-by-ball actions, strike rotation & offline SQLite sync.
            </p>
          </button>

          {/* 4. Team Captain */}
          <button
            type="button"
            onClick={() => quickLoginAs('team_manager')}
            className="text-left p-4 rounded-2xl border-2 border-amber-200 bg-amber-50/50 hover:bg-amber-50 hover:border-amber-400 transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-black text-amber-800 uppercase flex items-center gap-1.5">
                <Users size={14} className="text-amber-600" />
                Team Captain
              </span>
              <span className="text-[11px] text-amber-600 group-hover:translate-x-0.5 transition-transform">
                Enter /dashboard/team →
              </span>
            </div>
            <div className="text-xs font-bold text-slate-800">manager@sarotiya.in</div>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Manage Sarotiya Super Kings squad, enter tournaments, and view fixtures.
            </p>
          </button>

          {/* 5. Player */}
          <button
            type="button"
            onClick={() => quickLoginAs('player')}
            className="text-left p-4 rounded-2xl border-2 border-purple-200 bg-purple-50/50 hover:bg-purple-50 hover:border-purple-400 transition-all group sm:col-span-2"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-black text-purple-800 uppercase flex items-center gap-1.5">
                <UserCheck size={14} className="text-purple-600" />
                Cricket Player
              </span>
              <span className="text-[11px] text-purple-600 group-hover:translate-x-0.5 transition-transform">
                Enter /dashboard/player →
              </span>
            </div>
            <div className="text-xs font-bold text-slate-800">player@cricketmitra.in</div>
            <p className="text-[11px] text-slate-500 mt-1">
              Personal career statistics, Orange/Purple cap eligibility, match history, and achievement badges.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
}
