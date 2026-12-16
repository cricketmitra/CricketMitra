'use client';

import React, { useState } from 'react';
import { CheckCircle, ShieldCheck, Send, Share2, Calendar, Trophy, MessageCircle, Copy, Check, Zap } from 'lucide-react';

interface HostWhatsAppManagerProps {
  tournamentName?: string;
  hostName?: string;
  hostPhone?: string;
  organizerClub?: string;
  slug?: string;
}

/**
 * Manual one-click WhatsApp/Facebook sharing only. No WhatsApp device
 * pairing or automated dispatch is simulated in the web app.
 */
export function HostWhatsAppManager({
  tournamentName = 'Tournament',
  hostName = 'Tournament Host',
  hostPhone = '',
  organizerClub = 'Tournament Organizer',
  slug = '',
}: HostWhatsAppManagerProps) {
  const [shareLang, setShareLang] = useState<'en' | 'hi'>('en');
  const [targetNumber, setTargetNumber] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [copiedStatus, setCopiedStatus] = useState<string | null>(null);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const tournamentUrl = slug ? `${baseUrl}/tournament/${slug}` : baseUrl;
  const registrationUrl = slug ? `${baseUrl}/tournament/${slug}/register` : baseUrl;

  const registrationInviteText = shareLang === 'hi'
    ? `🏏 ${tournamentName} रजिस्ट्रेशन खुला है\nआयोजक: ${organizerClub}\nटीम रजिस्ट्रेशन: ${registrationUrl}\nटूर्नामेंट विवरण: ${tournamentUrl}\nसंपर्क: ${hostName} ${hostPhone}`
    : `🏏 Registration open: ${tournamentName}\nOrganizer: ${organizerClub}\nTeam registration: ${registrationUrl}\nTournament details: ${tournamentUrl}\nContact: ${hostName} ${hostPhone}`;

  const scheduleUpdateText = shareLang === 'hi'
    ? `📅 ${tournamentName} मैच शेड्यूल देखें: ${tournamentUrl}\nलाइव स्कोर: ${baseUrl}`
    : `📅 View the ${tournamentName} schedule: ${tournamentUrl}\nLive scores: ${baseUrl}`;

  const liveTossText = shareLang === 'hi'
    ? `🏏 ${tournamentName} लाइव स्कोर और टॉस अपडेट: ${baseUrl}`
    : `🏏 ${tournamentName} live scores and toss updates: ${baseUrl}\nOpen a match page to view the recorded physical toss result.`;

  const openWhatsAppUrl = (text: string, phone?: string) => {
    const cleanPhone = phone ? phone.replace(/\D/g, '') : '';
    const url = cleanPhone
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openFacebookUrl = (text: string) => {
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(registrationUrl)}&quote=${encodeURIComponent(text)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStatus(label);
      setTimeout(() => setCopiedStatus(null), 2500);
    } catch {
      setCopiedStatus(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 text-[#16A36A] flex items-center justify-center font-bold">
                <MessageCircle size={18} />
              </span>
              <h2 className="text-xl font-black text-[#102D24]">Manual WhatsApp &amp; Social Sharing</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Opens WhatsApp or Facebook with a pre-filled message ready for you to send manually. No account linking or automated sending is used.
            </p>
          </div>
          <div className="flex items-center bg-[#F4F7F5] p-1 rounded-2xl border border-slate-200 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setShareLang('en')}
              className={`px-3 py-1.5 rounded-xl ${shareLang === 'en' ? 'bg-white text-[#102D24] shadow-sm' : 'text-slate-600'}`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setShareLang('hi')}
              className={`px-3 py-1.5 rounded-xl ${shareLang === 'hi' ? 'bg-white text-[#102D24] shadow-sm' : 'text-slate-600'}`}
            >
              हिंदी
            </button>
          </div>
        </div>

        <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100 text-xs text-slate-700">
          <strong className="text-emerald-900 flex items-center gap-1.5">
            <ShieldCheck size={16} className="text-[#16A36A]" />
            No linked-device automation
          </strong>
          <p className="mt-1 text-slate-600">
            Automated WhatsApp dispatch is not implemented. Use the buttons below to share manually, or send email/push alerts through the configured notification service.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">Registration</span>
                <Trophy size={14} className="text-[#16A36A]" />
              </div>
              <h4 className="font-black text-sm text-[#102D24]">Tournament Registration Flyer</h4>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">{registrationInviteText}</p>
            </div>
            <div className="space-y-1.5 pt-2">
              <button
                type="button"
                onClick={() => openWhatsAppUrl(registrationInviteText)}
                className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5"
              >
                <MessageCircle size={14} />
                <span>Share on WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => openFacebookUrl(registrationInviteText)}
                className="w-full bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5"
              >
                <Share2 size={14} />
                <span>Share on Facebook</span>
              </button>
              <button
                type="button"
                onClick={() => copyToClipboard(registrationInviteText, 'flyer')}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-1.5 rounded-xl flex items-center justify-center gap-1"
              >
                {copiedStatus === 'flyer' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                <span>{copiedStatus === 'flyer' ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold bg-blue-100 text-blue-900 px-2 py-0.5 rounded">Schedule</span>
                <Calendar size={14} className="text-blue-600" />
              </div>
              <h4 className="font-black text-sm text-[#102D24]">Schedule Link</h4>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">{scheduleUpdateText}</p>
            </div>
            <div className="space-y-1.5 pt-2">
              <button
                type="button"
                onClick={() => openWhatsAppUrl(scheduleUpdateText)}
                className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5"
              >
                <MessageCircle size={14} />
                <span>Share Schedule</span>
              </button>
              <button
                type="button"
                onClick={() => copyToClipboard(scheduleUpdateText, 'schedule')}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-1.5 rounded-xl flex items-center justify-center gap-1"
              >
                {copiedStatus === 'schedule' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                <span>{copiedStatus === 'schedule' ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold bg-red-100 text-red-900 px-2 py-0.5 rounded">Live</span>
                <Zap size={14} className="text-amber-500" />
              </div>
              <h4 className="font-black text-sm text-[#102D24]">Live Score Link</h4>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">{liveTossText}</p>
            </div>
            <div className="space-y-1.5 pt-2">
              <button
                type="button"
                onClick={() => openWhatsAppUrl(liveTossText)}
                className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5"
              >
                <MessageCircle size={14} />
                <span>Share Live Link</span>
              </button>
              <button
                type="button"
                onClick={() => copyToClipboard(liveTossText, 'live')}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-1.5 rounded-xl flex items-center justify-center gap-1"
              >
                {copiedStatus === 'live' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                <span>{copiedStatus === 'live' ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="bg-[#F4F7F5] p-5 rounded-2xl border border-slate-200 space-y-3">
          <h4 className="font-black text-xs text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
            <Send size={13} className="text-[#16A36A]" />
            <span>Send Direct WhatsApp Message</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Mobile Number</label>
              <input
                type="tel"
                placeholder="10-digit WhatsApp number"
                value={targetNumber}
                onChange={(e) => setTargetNumber(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Custom Message</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={`Hello from ${tournamentName}`}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="flex-1 text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    openWhatsAppUrl(
                      customMessage || `Hello from ${tournamentName}`,
                      targetNumber
                    )
                  }
                  className="px-4 py-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shrink-0"
                >
                  <MessageCircle size={14} />
                  <span>Open Chat</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
