'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  KeyRound,
  Mail,
  Lock,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { findAccountByIdentifier, resetPasswordAsync } from '../../lib/authService';

export default function ForgotPasswordPage() {
  const router = useRouter();

  // Step 1: Identifier input, Step 2: OTP Verification & New Password, Step 3: Success
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form states
  const [identifier, setIdentifier] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Internal verification states
  const [targetEmail, setTargetEmail] = useState<string>('');
  const [accountName, setAccountName] = useState<string>('');
  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  React.useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setTimeout(() => setCooldownSec((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSec]);

  // STEP 1: Send OTP to Email
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    if (!identifier.trim()) {
      setErrorMessage('Please enter your Login ID, registered Email, or Mobile Number.');
      setLoading(false);
      return;
    }

    try {
      const res = await findAccountByIdentifier(identifier.trim());
      if (!res.exists) {
        setErrorMessage('No CricketMitra account was found matching this Login ID or Mobile Number. Please verify your details.');
        setLoading(false);
        return;
      }

      // Determine recipient email (fallback to identifier if it looks like an email, or admin email)
      const recipientEmail =
        res.email ||
        (identifier.includes('@') ? identifier.trim() : 'cricketmitraofficial@gmail.com');

      setTargetEmail(recipientEmail);
      setAccountName(res.name || 'Account Holder');

      const otpRes = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request',
          purpose: 'reset',
          identifier: identifier.trim(),
          email: recipientEmail,
          name: res.name,
        }),
      });
      const otpJson = await otpRes.json();
      if (!otpRes.ok || !otpJson?.success) {
        setErrorMessage(otpJson?.error || 'Failed to dispatch verification OTP. Please try again.');
        if (otpJson?.retryAfterSeconds) setCooldownSec(Number(otpJson.retryAfterSeconds));
        setLoading(false);
        return;
      }

      setCooldownSec(Number(otpJson.cooldownSeconds || 60));
      setSuccessMessage(`A 6-digit security code has been sent to ${recipientEmail}. Please check your inbox.`);
      setStep(2);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to dispatch verification OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Verify OTP and Save New Password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    if (!otpInput.trim() || otpInput.trim().length !== 6) {
      setErrorMessage('Please enter the 6-digit verification OTP code.');
      setLoading(false);
      return;
    }

    if (newPassword.length < 6) {
      setErrorMessage('New password must be at least 6 characters long.');
      setLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New Password and Confirm Password do not match.');
      setLoading(false);
      return;
    }

    try {
      const verifyRes = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          identifier: identifier.trim(),
          otp: otpInput.trim(),
        }),
      });
      const verifyJson = await verifyRes.json();
      if (!verifyRes.ok || !verifyJson?.verified) {
        setErrorMessage(verifyJson?.error || 'Invalid or expired OTP.');
        setLoading(false);
        return;
      }

      const res = await resetPasswordAsync(identifier.trim(), newPassword.trim());
      if (res.success) {
        setStep(3);
      } else {
        setErrorMessage(res.message || 'Failed to update password. Please try again.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error occurred while resetting password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      {/* Back to Login Link */}
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>Back to Login</span>
      </Link>

      {/* Header Card */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 bg-[#102D24] text-[#F4B942] font-black text-xs px-3 py-1.5 rounded-full uppercase tracking-wider">
          <KeyRound size={14} />
          <span>Security & Password Recovery</span>
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Reset Your Password
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          Verify your identity via OTP to reset your account password and restore access to your dashboard.
        </p>
      </div>

      {/* Main Recovery Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl space-y-6">
        {errorMessage && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2.5 text-xs font-bold text-red-900 animate-fadeIn">
            <AlertCircle size={18} className="text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && step === 2 && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-xs font-bold text-emerald-900 animate-fadeIn">
            <CheckCircle2 size={18} className="text-[#16A36A] shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* STEP 1: Enter Identifier */}
        {step === 1 && (
          <form onSubmit={handleRequestOtp} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 uppercase mb-1">
                Login ID, Registered Email, or WhatsApp Mobile *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="e.g. spl_organizer, user@domain.com, or +91 98765 43210"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
                <Mail size={18} className="absolute right-3.5 top-3.5 text-slate-400" />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Enter your organizer username, team captain login ID, or mobile number.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-50 text-white font-black py-3.5 px-4 rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <span>Verifying Account & Sending Code...</span>
              ) : (
                <>
                  <span>Send Verification Code (OTP)</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 2: Enter OTP & New Password */}
        {step === 2 && (
          <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600">
              Account: <strong className="text-slate-900">{accountName}</strong> ({identifier})
              <div className="text-[11px] text-slate-400 mt-0.5">OTP sent to: {targetEmail}</div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase mb-1">
                Enter 6-Digit OTP *
              </label>
              <input
                type="text"
                maxLength={6}
                required
                placeholder="e.g. 482910"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-center text-xl font-mono font-black tracking-widest focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Valid for 10 minutes (Max 5 attempts)</span>
                <button
                  type="button"
                  disabled={cooldownSec > 0 || loading}
                  onClick={handleRequestOtp as any}
                  className="font-bold text-[#16A36A] hover:underline disabled:text-slate-400 cursor-pointer"
                >
                  {cooldownSec > 0 ? `Resend OTP in ${cooldownSec}s` : 'Resend OTP'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  New Password * (Min 6 chars)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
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

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Confirm New Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                  <Lock size={16} className="absolute right-3 top-3 text-slate-400" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-slate-500 hover:text-slate-800 text-[11px] font-bold"
              >
                ← Change Account
              </button>

              <button
                type="submit"
                disabled={loading}
                className="bg-[#16A36A] hover:bg-emerald-600 disabled:opacity-50 text-white font-black py-3 px-6 rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {loading ? <span>Updating Password...</span> : <span>Confirm & Update Password</span>}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Success Screen */}
        {step === 3 && (
          <div className="text-center space-y-4 py-4 animate-fadeIn">
            <div className="w-16 h-16 bg-emerald-100 text-[#16A36A] rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 size={36} />
            </div>
            <div>
              <h2 className="text-xl font-black text-[#102D24]">Password Reset Successfully!</h2>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Your account password has been updated in Supabase. You can now sign in using your new credentials.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href="/login"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#102D24] hover:bg-[#16A36A] text-white font-bold py-3.5 px-6 rounded-xl text-xs sm:text-sm shadow-lg transition-all"
              >
                <span>Proceed to Sign In</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
