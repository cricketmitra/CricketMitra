'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Smartphone,
  ShieldAlert,
  CheckCircle,
  AlertTriangle,
  QrCode,
  ArrowLeft,
  RefreshCw,
  LogOut,
  Info,
} from 'lucide-react';

export default function WhatsAppConnectionPage() {
  const [riskAccepted, setRiskAccepted] = useState(false);
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [phoneNumber, setPhoneNumber] = useState('+91 98765 43210');

  const handleStartConnection = () => {
    if (!riskAccepted) return;
    setStatus('connecting');
    // Simulated connection process
    setTimeout(() => {
      setStatus('connected');
    }, 2500);
  };

  const handleDisconnect = () => {
    setStatus('disconnected');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>Back to Dashboard</span>
      </Link>

      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs bg-amber-500 text-black font-extrabold px-2 py-0.5 rounded">
            Experimental Feature
          </span>
          <span className="text-xs text-slate-500">Optional Integration</span>
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight mt-1">
          WhatsApp Linked Device Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Organizers can optionally connect their personal WhatsApp account to send tournament updates.
        </p>
      </div>

      {/* POLICY & RISK DISCLOSURE BANNER (MANDATORY REQUIREMENT) */}
      <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 space-y-4 text-amber-950">
        <div className="flex items-center gap-2 font-black text-sm uppercase text-amber-900">
          <ShieldAlert size={20} className="text-amber-600 shrink-0" />
          <span>Important Policy & Technical Risk Notice</span>
        </div>
        <div className="text-xs space-y-2 leading-relaxed text-amber-900/90">
          <p>
            1. <strong>No Official Meta / WhatsApp Affiliation:</strong> This feature is not an official Meta or WhatsApp Business API integration. It uses the web-based &quot;Linked Devices&quot; session from your personal smartphone.
          </p>
          <p>
            2. <strong>Account Restriction Risk:</strong> Unofficial automation may cause WhatsApp to restrict or ban your phone number. CricketMitra makes no claim of ban-proof or guaranteed connection stability.
          </p>
          <p>
            3. <strong>Email Delivery Independence:</strong> All critical match and tournament notifications continue to be sent via <strong>Email normally</strong>, regardless of whether WhatsApp is connected.
          </p>
          <p>
            4. <strong>Session Security:</strong> When you disconnect, active session credentials on the server are permanently purged and destroyed immediately.
          </p>
        </div>

        <label className="flex items-start gap-3 pt-3 border-t border-amber-200 text-xs font-bold text-amber-950 cursor-pointer">
          <input
            type="checkbox"
            checked={riskAccepted}
            onChange={(e) => setRiskAccepted(e.target.checked)}
            className="w-4 h-4 rounded text-[#16A36A] focus:ring-[#16A36A] mt-0.5"
          />
          <span>
            I have read and acknowledged the technical and policy risks above, and I choose to connect my personal WhatsApp number at my own discretion.
          </span>
        </label>
      </div>

      {/* Connection State Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-2xl ${
              status === 'connected' ? 'bg-emerald-100 text-[#16A36A]' : 'bg-slate-100 text-slate-500'
            }`}>
              <Smartphone size={24} />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#102D24]">
                {status === 'connected' ? 'WhatsApp Linked' : 'WhatsApp Disconnected'}
              </h3>
              <p className="text-xs text-slate-500">
                {status === 'connected' ? phoneNumber : 'No active session'}
              </p>
            </div>
          </div>

          <span className={`text-xs font-black px-3 py-1 rounded-full uppercase ${
            status === 'connected'
              ? 'bg-emerald-100 text-[#16A36A]'
              : status === 'connecting'
              ? 'bg-amber-100 text-amber-800'
              : 'bg-slate-100 text-slate-600'
          }`}>
            {status}
          </span>
        </div>

        {/* State 1: Disconnected */}
        {status === 'disconnected' && (
          <div className="space-y-4 text-center py-6">
            <div className="max-w-md mx-auto text-xs text-slate-500 leading-relaxed">
              Open your WhatsApp App → Settings / Three Dots → <strong>Linked Devices</strong>, tap Link a Device, and click the button below to generate a QR code.
            </div>

            <button
              onClick={handleStartConnection}
              disabled={!riskAccepted}
              className="bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-40 text-white font-bold py-3 px-6 rounded-2xl text-xs sm:text-sm shadow-md transition-all inline-flex items-center gap-2"
            >
              <QrCode size={18} />
              <span>Generate Linked Device QR Code</span>
            </button>
            {!riskAccepted && (
              <p className="text-[11px] text-amber-700">
                * Please accept the risk disclosure above to proceed.
              </p>
            )}
          </div>
        )}

        {/* State 2: Connecting / QR Display */}
        {status === 'connecting' && (
          <div className="p-8 bg-[#F4F7F5] rounded-2xl text-center space-y-4 border border-slate-200">
            <div className="inline-block p-4 bg-white rounded-2xl border-2 border-[#102D24] shadow-md">
              <QrCode size={180} className="text-[#102D24] mx-auto animate-pulse" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-[#102D24]">
                Scan with your WhatsApp camera
              </h4>
              <p className="text-xs text-slate-500">
                Verifying live socket session...
              </p>
            </div>
          </div>
        )}

        {/* State 3: Connected */}
        {status === 'connected' && (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle size={18} className="text-[#16A36A]" />
                <span>Your WhatsApp account is successfully linked.</span>
              </div>
              <span className="text-[11px] text-slate-500">Last Synced: Just now</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 font-bold block mb-1">Daily Cap</span>
                <span className="font-bold text-slate-800">Max 100 messages / day</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 font-bold block mb-1">Allowed Events</span>
                <span className="font-bold text-slate-800">Results, Fixtures & Toss Updates</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={handleDisconnect}
                className="bg-red-50 hover:bg-red-100 text-red-700 font-bold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 transition-colors border border-red-200"
              >
                <LogOut size={14} />
                <span>Disconnect Session</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
