'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Shield,
  ArrowRight,
  Mail,
  CheckCircle,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  loginWithCredentialsAsync,
  loginWithVerifiedEmailAsync,
  getRoleDashboardUrl,
  saveSession,
  UserRole,
  UserSession,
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
  const [showPassword, setShowPassword] = useState(false);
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
        setErrorMessage('Please provide both your Email ID / Mobile Number and Password.');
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
        setErrorMessage(res.message || 'Invalid credentials. Please verify your Email ID / Mobile Number and Password.');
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
              purpose: 'login',
              identifier: cleanEmail,
              email: cleanEmail,
              name: cleanEmail.split('@')[0],
            }),
          });
          const otpJson = await otpRes.json();
          setIsLoading(false);
          if (!otpRes.ok || !otpJson?.success) {
            if (otpJson?.retryAfterSeconds) setCooldownSec(Number(otpJson.retryAfterSeconds));
            setErrorMessage(otpJson?.error || 'Failed to send OTP.');
            return;
          }
          setOtpSent(true);
          setCooldownSec(Number(otpJson.cooldownSeconds || 60));
        } catch (err: any) {
          setIsLoading(false);
          setErrorMessage(err?.message || 'Failed to send OTP.');
        }
      } else {
        if (!/^\d{6}$/.test(otpCode.trim())) {
          setIsLoading(false);
          setErrorMessage('Please enter the 6-digit OTP code.');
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
            setErrorMessage(verifyJson?.error || 'Invalid or expired OTP.');
            return;
          }
          let res: { success: boolean; session?: UserSession; message?: string };
          if (verifyJson?.user) {
            const srvSession: UserSession = {
              ...verifyJson.user,
              authenticatedAt: new Date().toISOString(),
            };
            saveSession(srvSession);
            res = { success: true, session: srvSession };
          } else {
            res = await loginWithVerifiedEmailAsync(cleanEmail);
          }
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
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-24 sm:pb-10 space-y-8">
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
            Email & OTP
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
                  Email ID or Mobile Number
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="Enter email or 10-digit mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A]"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Enter your registered Email ID or 10-digit Mobile Number.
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
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter account password"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-[#16A36A] focus:ring-1 focus:ring-[#16A36A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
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
                      placeholder="Enter your registered email address"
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
                    <label className="block font-bold text-slate-700">Enter 6-Digit OTP</label>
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
        <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-[11px] text-slate-400">
          <span>Need help logging in?</span>
          <Link href="/contact" className="font-bold text-[#16A36A] hover:underline">
            Contact Support →
          </Link>
        </div>
      </div>
    </div>
  );
}
