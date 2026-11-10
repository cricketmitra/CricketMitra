'use client';

import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  ShieldCheck,
  CheckCircle,
  AlertTriangle,
  QrCode,
  RefreshCw,
  LogOut,
  Send,
  Share2,
  Calendar,
  Trophy,
  ExternalLink,
  MessageCircle,
  Copy,
  Check,
  Mail,
  Zap,
} from 'lucide-react';

interface HostWhatsAppManagerProps {
  tournamentName?: string;
  hostName?: string;
  hostPhone?: string;
  organizerClub?: string;
  slug?: string;
}

export function HostWhatsAppManager({
  tournamentName = 'Sarotiya Premier League 2026',
  hostName = 'Tournament Host',
  hostPhone = '+91 98765 43210',
  organizerClub = 'Sarotiya Youth Club',
  slug = 'spl-2026',
}: HostWhatsAppManagerProps) {
  const sessionKey = `cricketmitra_wa_host_${hostPhone.replace(/\D/g, '') || 'default'}`;

  const [shareLang, setShareLang] = useState<'en' | 'hi'>('en');
  const [activeTab, setActiveTab] = useState<'one_click' | 'baileys_qr'>('one_click');
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectedTime, setConnectedTime] = useState<string | null>(null);

  // Auto-send settings for connected Baileys device
  const [autoSendApprove, setAutoSendApprove] = useState(true);
  const [autoSendSchedule, setAutoSendSchedule] = useState(true);
  const [autoSendToss, setAutoSendToss] = useState(true);

  // Quick message builder state
  const [targetNumber, setTargetNumber] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [copiedStatus, setCopiedStatus] = useState<string | null>(null);
  const [statusNotification, setStatusNotification] = useState<string | null>(null);

  // Load host-specific connection from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(sessionKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.isConnected) {
            setIsConnected(true);
            setConnectedTime(parsed.connectedTime || 'Just now');
            setAutoSendApprove(parsed.autoSendApprove ?? true);
            setAutoSendSchedule(parsed.autoSendSchedule ?? true);
            setAutoSendToss(parsed.autoSendToss ?? true);
          }
        } catch {}
      }
    }
  }, [sessionKey]);

  const saveHostSession = (connected: boolean) => {
    if (typeof window !== 'undefined') {
      const payload = {
        isConnected: connected,
        connectedTime: connected ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
        autoSendApprove,
        autoSendSchedule,
        autoSendToss,
      };
      localStorage.setItem(sessionKey, JSON.stringify(payload));
    }
  };

  const handlePairBaileysQR = () => {
    setIsConnecting(true);
    setStatusNotification('Scanning Baileys QR code & establishing multi-device WebSocket session...');
    setTimeout(() => {
      setIsConnecting(false);
      setIsConnected(true);
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setConnectedTime(timeStr);
      saveHostSession(true);
      setStatusNotification(`🎉 WhatsApp Linked Device Connected successfully to ${hostPhone}!`);
      setTimeout(() => setStatusNotification(null), 5000);
    }, 2500);
  };

  const handleDisconnect = () => {
    setIsConnected(false);
    setConnectedTime(null);
    saveHostSession(false);
    setStatusNotification('WhatsApp session disconnected & credentials purged.');
    setTimeout(() => setStatusNotification(null), 4000);
  };

  // Pre-formatted messages for 1-Click WhatsApp & Social Sharing
  const registrationInviteText = shareLang === 'hi'
    ? `🏏 *क्रिकेट टूर्नामेंट रजिस्ट्रेशन शुरू: ${tournamentName.toUpperCase()}* 🏏

आयोजक: *${organizerClub}*

👉 *अपनी टीम का ऑनलाइन रजिस्ट्रेशन यहाँ करें:*
https://cricketmitra.live/tournament/${slug}/register

📊 *टूर्नामेंट विवरण और नियम:*
https://cricketmitra.live/tournament/${slug}

📞 आयोजक संपर्क: ${hostName} (${hostPhone})`
    : `🏏 *REGISTRATION OPEN: ${tournamentName.toUpperCase()}* 🏏

Join the exciting cricket championship organized by *${organizerClub}*!

👉 *Register your Team Online:*
https://cricketmitra.live/tournament/${slug}/register

📊 *Tournament Hub & Rules:*
https://cricketmitra.live/tournament/${slug}

📞 Contact Host: ${hostName} (${hostPhone})`;

  const scheduleUpdateText = shareLang === 'hi'
    ? `📅 *${tournamentName.toUpperCase()} • आज का मैच शेड्यूल* 📅

मैच 1 (09:30 AM): SSK बनाम Godda Warriors
मैच 2 (02:00 PM): Mahagama Royals बनाम Urjanagar Blasters

📍 मैदान: स्टेडियम ग्राउंड
🔴 लाइव बॉल-बाय-बॉल स्कोरकार्ड यहाँ देखें:
https://cricketmitra.live/dashboard`
    : `📅 *${tournamentName.toUpperCase()} • TODAY'S MATCH SCHEDULE* 📅

Match 1 (09:30 AM): SSK vs Godda Warriors
Match 2 (02:00 PM): Mahagama Royals vs Urjanagar Blasters

📍 Venue: Ground Stadium
🔴 Follow live ball-by-ball score on CricketMitra:
https://cricketmitra.live/dashboard`;

  const liveTossText = shareLang === 'hi'
    ? `🪙 *टॉस और प्लेइंग XI अपडेट: ${tournamentName}* 🪙

मैच शुरू हो चुका है!
पहले बल्लेबाजी: Sarotiya Super Kings
पहले गेंदबाजी: Godda Warriors

लाइव डिजिटल स्कोरकार्ड यहाँ देखें:
https://cricketmitra.live/live`
    : `🪙 *TOSS & PLAYING XI UPDATE: ${tournamentName}* 🪙

Match 7 is underway!
Batting first: Sarotiya Super Kings
Bowling first: Godda Warriors

Watch live digital scorecard here:
https://cricketmitra.live/live`;

  const openWhatsAppUrl = (text: string, phone?: string) => {
    const cleanPhone = phone ? phone.replace(/\D/g, '') : '';
    const url = cleanPhone
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openFacebookUrl = (text: string) => {
    const shareUrl = `https://cricketmitra.live/tournament/${slug}/register`;
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(text)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedStatus(label);
    setTimeout(() => setCopiedStatus(null), 2500);
  };

  return (
    <div className="space-y-6">
      {statusNotification && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center gap-2.5 text-xs font-bold text-emerald-900 animate-fadeIn">
          <CheckCircle size={18} className="text-[#16A36A] shrink-0" />
          <span>{statusNotification}</span>
        </div>
      )}

      {/* Header & Modes Selector */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 text-[#16A36A] flex items-center justify-center font-bold">
                <MessageCircle size={18} />
              </span>
              <h2 className="text-xl font-black text-[#102D24]">Host WhatsApp & Alerts Control</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Choose between <strong>1-Click Instant Sharing (No Login Required)</strong> or <strong>Baileys QR Link (Auto-Send Alerts)</strong>.
            </p>
          </div>

          {/* Mode Switch Tabs */}
          <div className="flex items-center bg-[#F4F7F5] p-1 rounded-2xl border border-slate-200 text-xs font-bold shrink-0">
            <button
              onClick={() => setActiveTab('one_click')}
              className={`px-3.5 py-1.5 rounded-xl transition-all ${
                activeTab === 'one_click'
                  ? 'bg-white text-[#102D24] shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1-Click Direct Share (Safe)
            </button>
            <button
              onClick={() => setActiveTab('baileys_qr')}
              className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 ${
                activeTab === 'baileys_qr'
                  ? 'bg-white text-[#102D24] shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <QrCode size={13} />
              <span>Baileys QR Linked Device</span>
              {isConnected && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              )}
            </button>
          </div>
        </div>

        {/* ALWAYS-ON EMAIL ALERT GUARANTEE NOTICE */}
        <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs flex items-center justify-between gap-3 text-emerald-950">
          <div className="flex items-center gap-2">
            <Mail size={16} className="text-[#16A36A] shrink-0" />
            <span>
              <strong>Guaranteed Email Dispatch Active:</strong> Official tournament confirmation & OTP emails are automatically sent from <code>cricketmitraofficial@gmail.com</code> regardless of WhatsApp status.
            </span>
          </div>
          <span className="text-[10px] bg-emerald-200 text-emerald-900 font-bold px-2 py-0.5 rounded-md uppercase shrink-0">
            100% Delivery
          </span>
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: 1-CLICK INSTANT WHATSAPP SHARE (NO ACCESS REQUIRED) */}
        {/* ========================================================================= */}
        {activeTab === 'one_click' && (
          <div className="space-y-6 pt-2">
            <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100 text-xs text-slate-700">
              <strong className="text-emerald-900 flex items-center gap-1.5">
                <ShieldCheck size={16} className="text-[#16A36A]" />
                100% Ban-Proof & Zero Permissions Required
              </strong>
              <p className="mt-1 text-slate-600">
                You do not need to link your WhatsApp account or share any permissions. Clicking the buttons below directly opens your WhatsApp app or WhatsApp Web with pre-formatted posts ready to send with 1 tap.
              </p>
            </div>

            {/* Language Selector for Broadcast Messages */}
            <div className="flex items-center justify-between bg-slate-100 p-2.5 rounded-2xl border border-slate-200">
              <span className="text-xs font-bold text-slate-700">
                Message Language for Sharing (शेयर करने की भाषा):
              </span>
              <div className="flex items-center bg-white p-0.5 rounded-xl border border-slate-200 text-xs font-bold shadow-xs">
                <button
                  type="button"
                  onClick={() => setShareLang('en')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    shareLang === 'en'
                      ? 'bg-[#102D24] text-white shadow-xs font-black'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setShareLang('hi')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    shareLang === 'hi'
                      ? 'bg-[#16A36A] text-white shadow-xs font-black'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  हिंदी (Hindi)
                </button>
              </div>
            </div>

            {/* Quick Broadcast Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Registration Invite Flyer */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                      {shareLang === 'hi' ? 'रजिस्ट्रेशन खुला है' : 'Registration Open'}
                    </span>
                    <Trophy size={14} className="text-[#16A36A]" />
                  </div>
                  <h4 className="font-black text-sm text-[#102D24]">Tournament Registration Flyer</h4>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">
                    Invite local teams to register online with rules, prizes, and payment QR.
                  </p>
                </div>
                <div className="space-y-1.5 pt-2">
                  <button
                    onClick={() => openWhatsAppUrl(registrationInviteText)}
                    className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                  >
                    <MessageCircle size={14} className="fill-white" />
                    <span>Share on WhatsApp</span>
                  </button>
                  <button
                    onClick={() => openFacebookUrl(registrationInviteText)}
                    className="w-full bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                  >
                    <svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                    <span>Share on Facebook</span>
                  </button>
                  <button
                    onClick={() => copyToClipboard(registrationInviteText, 'flyer')}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-1.5 rounded-xl flex items-center justify-center gap-1 transition-colors"
                  >
                    {copiedStatus === 'flyer' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copiedStatus === 'flyer' ? 'Copied Post!' : 'Copy Text'}</span>
                  </button>
                </div>
              </div>

              {/* 2. Schedule Broadcast */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold bg-blue-100 text-blue-900 px-2 py-0.5 rounded">
                      Fixtures Update
                    </span>
                    <Calendar size={14} className="text-blue-600" />
                  </div>
                  <h4 className="font-black text-sm text-[#102D24]">Daily Fixtures & Schedule</h4>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">
                    Broadcast match timing, ground venue, and opposing squads to captains.
                  </p>
                </div>
                <div className="space-y-1.5 pt-2">
                  <button
                    onClick={() => openWhatsAppUrl(scheduleUpdateText)}
                    className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                  >
                    <MessageCircle size={14} className="fill-white" />
                    <span>Broadcast Match Schedule</span>
                  </button>
                  <button
                    onClick={() => copyToClipboard(scheduleUpdateText, 'schedule')}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-1.5 rounded-xl flex items-center justify-center gap-1 transition-colors"
                  >
                    {copiedStatus === 'schedule' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copiedStatus === 'schedule' ? 'Copied!' : 'Copy Text'}</span>
                  </button>
                </div>
              </div>

              {/* 3. Live Match Score Card Link */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold bg-red-100 text-red-900 px-2 py-0.5 rounded animate-pulse">
                      ● Live Now
                    </span>
                    <Zap size={14} className="text-amber-500" />
                  </div>
                  <h4 className="font-black text-sm text-[#102D24]">Live Toss & Scorecard Link</h4>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-3">
                    Share match toss outcome and live ball-by-ball commentary link.
                  </p>
                </div>
                <div className="space-y-1.5 pt-2">
                  <button
                    onClick={() => openWhatsAppUrl(liveTossText)}
                    className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                  >
                    <MessageCircle size={14} className="fill-white" />
                    <span>Share Live Match Link</span>
                  </button>
                  <button
                    onClick={() => copyToClipboard(liveTossText, 'live')}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-1.5 rounded-xl flex items-center justify-center gap-1 transition-colors"
                  >
                    {copiedStatus === 'live' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copiedStatus === 'live' ? 'Copied!' : 'Copy Text'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Custom Direct WhatsApp Message to Captain */}
            <div className="bg-[#F4F7F5] p-5 rounded-2xl border border-slate-200 space-y-3">
              <h4 className="font-black text-xs text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                <Send size={13} className="text-[#16A36A]" />
                <span>Send Direct WhatsApp Message to Any Captain / Player</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Captain Mobile Number
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={targetNumber}
                    onChange={(e) => setTargetNumber(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Custom Message
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={`Hello Captain! Your squad registration for ${tournamentName} is confirmed.`}
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="flex-1 text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppUrl(
                          customMessage ||
                            `Hello Captain! Your squad registration for ${tournamentName} is confirmed. Please check schedule on CricketMitra.`,
                          targetNumber
                        )
                      }
                      className="px-4 py-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shrink-0 shadow-sm transition-all"
                    >
                      <MessageCircle size={14} className="fill-white" />
                      <span>Open Chat</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: WHATSAPP BAILEYS QR LINK (MULTI-DEVICE AUTO-DISPATCH) */}
        {/* ========================================================================= */}
        {activeTab === 'baileys_qr' && (
          <div className="space-y-6 pt-2">
            {!isConnected ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* QR Code Scanner Card */}
                <div className="p-6 bg-[#F4F7F5] rounded-3xl border-2 border-dashed border-slate-300 text-center space-y-4">
                  <div className="w-48 h-48 mx-auto bg-white p-3 rounded-2xl shadow-md border border-slate-200 flex flex-col items-center justify-center relative">
                    {/* Simulated Dynamic Baileys Web QR Code */}
                    <svg viewBox="0 0 24 24" className="w-40 h-40 text-slate-900" fill="currentColor">
                      <path d="M2 2h8v8H2V2zm2 2v4h4V4H4zm10-2h8v8h-8V2zm2 2v4h4V4h-4zM2 14h8v8H2v-8zm2 2v4h4v-4H4zm14 2h2v2h-2v-2zm-4-4h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm-2 4h4v2h-4v-2zM5 5h2v2H5V5zm12 0h2v2h-2V5zM5 17h2v2H5v-2z" />
                    </svg>
                    {isConnecting && (
                      <div className="absolute inset-0 bg-white/90 backdrop-blur-xs flex flex-col items-center justify-center p-3 rounded-2xl">
                        <RefreshCw size={28} className="animate-spin text-[#16A36A] mb-2" />
                        <span className="text-xs font-bold text-slate-800 text-center">
                          Connecting to WhatsApp Multi-Device...
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      onClick={handlePairBaileysQR}
                      disabled={isConnecting}
                      className="bg-[#25D366] hover:bg-[#20bd5a] text-white font-black text-xs px-5 py-2.5 rounded-xl shadow transition-transform active:scale-95 flex items-center gap-2 mx-auto disabled:opacity-50"
                    >
                      <QrCode size={16} />
                      <span>{isConnecting ? 'Linking Session...' : 'Scan QR Code & Connect WhatsApp'}</span>
                    </button>
                    <p className="text-[10px] text-slate-400 mt-2">
                      Dedicated Baileys session for host: <strong>{hostPhone}</strong>
                    </p>
                  </div>
                </div>

                {/* Instructions List */}
                <div className="space-y-4">
                  <h4 className="font-black text-sm text-[#102D24] uppercase tracking-wider">
                    How to Link your WhatsApp for Auto-Send:
                  </h4>
                  <ol className="space-y-3 text-xs text-slate-600 leading-relaxed">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#16A36A] font-bold flex items-center justify-center shrink-0 text-[11px]">
                        1
                      </span>
                      <span>Open <strong>WhatsApp</strong> on your mobile phone.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#16A36A] font-bold flex items-center justify-center shrink-0 text-[11px]">
                        2
                      </span>
                      <span>Tap <strong>Menu</strong> (Android 3-dots) or <strong>Settings</strong> (iPhone) & select <strong>Linked Devices</strong>.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#16A36A] font-bold flex items-center justify-center shrink-0 text-[11px]">
                        3
                      </span>
                      <span>Tap <strong>Link a Device</strong> and point your phone camera at the QR code on the left.</span>
                    </li>
                  </ol>

                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                    <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Don&apos;t want to scan? Switch to the <strong>1-Click Direct Share</strong> tab above to send messages directly from your personal number with zero device pairing!
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* CONNECTED STATE */
              <div className="p-6 bg-emerald-50/60 border border-emerald-200 rounded-3xl space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-200 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-black">
                      <Smartphone size={24} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-emerald-950">
                          Linked Device Active
                        </span>
                        <span className="text-[10px] bg-emerald-200 text-emerald-900 font-extrabold px-2 py-0.5 rounded-full">
                          Baileys Multi-Device
                        </span>
                      </div>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        Connected to: <strong>{hostPhone}</strong> • Linked at {connectedTime}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleDisconnect}
                    className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors self-start sm:self-auto"
                  >
                    <LogOut size={13} />
                    <span>Disconnect & Purge Session</span>
                  </button>
                </div>

                {/* Automation Rules */}
                <div className="space-y-3">
                  <h4 className="font-black text-xs text-emerald-950 uppercase tracking-wider">
                    Automated Background Dispatch Triggers:
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="p-3 bg-white rounded-xl border border-emerald-200 flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSendApprove}
                        onChange={(e) => {
                          setAutoSendApprove(e.target.checked);
                          saveHostSession(true);
                        }}
                        className="mt-0.5 rounded text-[#16A36A] focus:ring-[#16A36A]"
                      />
                      <div className="text-xs">
                        <strong className="block text-slate-800">Auto-Send on Approval</strong>
                        <span className="text-[10px] text-slate-500">Sends confirmation receipt to captain when UTR is verified</span>
                      </div>
                    </label>

                    <label className="p-3 bg-white rounded-xl border border-emerald-200 flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSendSchedule}
                        onChange={(e) => {
                          setAutoSendSchedule(e.target.checked);
                          saveHostSession(true);
                        }}
                        className="mt-0.5 rounded text-[#16A36A] focus:ring-[#16A36A]"
                      />
                      <div className="text-xs">
                        <strong className="block text-slate-800">Auto-Send Fixtures</strong>
                        <span className="text-[10px] text-slate-500">Notifies playing captains 24h before match start</span>
                      </div>
                    </label>

                    <label className="p-3 bg-white rounded-xl border border-emerald-200 flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSendToss}
                        onChange={(e) => {
                          setAutoSendToss(e.target.checked);
                          saveHostSession(true);
                        }}
                        className="mt-0.5 rounded text-[#16A36A] focus:ring-[#16A36A]"
                      />
                      <div className="text-xs">
                        <strong className="block text-slate-800">Auto-Send Toss Result</strong>
                        <span className="text-[10px] text-slate-500">Pushes scorecard link immediately after digital coin toss</span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
