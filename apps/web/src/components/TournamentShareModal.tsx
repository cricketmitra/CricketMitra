'use client';

import React, { useState, useEffect } from 'react';
import {
  Share2,
  Copy,
  Check,
  X,
  MessageCircle,
  ExternalLink,
  Trophy,
  Calendar,
  MapPin,
  Users,
  Send,
  Smartphone,
  Languages,
  Eye,
  Download,
} from 'lucide-react';

export interface TournamentShareData {
  name: string;
  slug: string;
  venue?: string;
  dates?: string;
  firstPrize?: number | string;
  secondPrize?: number | string;
  entryFee?: number | string;
  teamLimit?: number | string;
  contactPhone?: string;
  organizerName?: string;
  ballType?: string;
  overs?: number | string;
}

interface TournamentShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: TournamentShareData | null;
}

export function TournamentShareModal({
  isOpen,
  onClose,
  tournament,
}: TournamentShareModalProps) {
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPost, setCopiedPost] = useState(false);
  const [customCaptainPhone, setCustomCaptainPhone] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://cricketmitra.live');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setBaseUrl(window.location.origin);
    }
  }, []);

  if (!isOpen || !tournament) return null;

  const registrationUrl = `${baseUrl}/tournament/${tournament.slug}/register`;
  const tournamentUrl = `${baseUrl}/tournament/${tournament.slug}`;

  // English Promotional Text
  const englishPostText = `🏏 *REGISTRATION OPEN: ${tournament.name.toUpperCase()}* 🏏

🏆 *1st Prize:* ₹${tournament.firstPrize || '21,000'} | 🥈 *2nd Prize:* ₹${tournament.secondPrize || '11,000'}
📍 *Ground Venue:* ${tournament.venue || 'Ground Stadium'}
📅 *Tournament Dates:* ${tournament.dates || 'Starting Soon'}
⚡ *Match Format:* ${tournament.overs || 12} Overs • ${tournament.ballType || 'Tennis Ball'}
💰 *Team Entry Fee:* ₹${tournament.entryFee || '1,500'}
👥 *Total Team Slots:* ${tournament.teamLimit || '16'} Teams Only!

👉 *Click to Register your Team & Squad Online:*
${registrationUrl}

📊 *Tournament Fixtures & Live Scorecard:*
${tournamentUrl}

📞 *Host Contact:* ${tournament.contactPhone || '+91 98765 43210'} (${tournament.organizerName || 'Tournament Committee'})

_Powered by CricketMitra • Grassroots Cricket Platform_`;

  // Hindi Promotional Text
  const hindiPostText = `🏏 *क्रिकेट टूर्नामेंट टीम रजिस्ट्रेशन शुरू: ${tournament.name.toUpperCase()}* 🏏

🏆 *प्रथम पुरस्कार:* ₹${tournament.firstPrize || '21,000'} | 🥈 *द्वितीय पुरस्कार:* ₹${tournament.secondPrize || '11,000'}
📍 *मैच का मैदान:* ${tournament.venue || 'गांधी मैदान स्टेडियम'}
📅 *टूर्नामेंट तारीख:* ${tournament.dates || 'शीघ्र प्रारंभ'}
⚡ *मैच फॉर्मेट:* ${tournament.overs || 12} ओवर • ${tournament.ballType || 'टेनिस बॉल'}
💰 *टीम एंट्री फीस:* ₹${tournament.entryFee || '1,500'}
👥 *कुल टीमें:* केवल ${tournament.teamLimit || '16'} टीमों के लिए स्लॉट!

👉 *अपनी टीम और 14 खिलाड़ियों का ऑनलाइन रजिस्ट्रेशन यहाँ करें:*
${registrationUrl}

📊 *टूर्नामेंट फिक्सचर्स और लाइव स्कोरकार्ड देखें:*
${tournamentUrl}

📞 *आयोजक से संपर्क करें:* ${tournament.contactPhone || '+91 98765 43210'} (${tournament.organizerName || 'आयोजन समिति'})

_क्रिकेटमित्र • आपका क्रिकेट, आपका समुदाय_`;

  const activePostText = language === 'hi' ? hindiPostText : englishPostText;

  const copyLink = () => {
    navigator.clipboard.writeText(registrationUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const copyPost = () => {
    navigator.clipboard.writeText(activePostText);
    setCopiedPost(true);
    setTimeout(() => setCopiedPost(false), 2500);
  };

  const shareToWhatsApp = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(activePostText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const shareToFacebook = () => {
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(registrationUrl)}&quote=${encodeURIComponent(activePostText)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
  };

  const sendToSpecificCaptain = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCaptainPhone.trim()) return;
    const cleanPhone = customCaptainPhone.replace(/\D/g, '');
    const message = language === 'hi'
      ? `नमस्ते कप्तान! कृपया अपनी टीम का ऑनलाइन रजिस्ट्रेशन यहाँ करें:\n${registrationUrl}\n\nटूर्नामेंट: ${tournament.name}\nसंपर्क: ${tournament.contactPhone}`
      : `Hello Captain! Please register your team for ${tournament.name} here:\n${registrationUrl}\n\nContact us for any questions!`;
    const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 my-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-[#16A36A] flex items-center justify-center shrink-0">
              <Share2 size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#102D24]">Share Tournament Registration</h3>
              <p className="text-xs text-slate-500">Invite teams on WhatsApp & Facebook with 1-click flyer</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Visual Poster Card Header */}
        <div className="bg-gradient-to-br from-[#102D24] via-[#14362b] to-[#1c4d3d] text-white p-5 rounded-3xl space-y-3 mb-4 shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[10px] bg-[#16A36A] text-white font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              {language === 'hi' ? 'रजिस्ट्रेशन शुरू' : 'Registration Open'}
            </span>
            <span className="text-xs font-black text-amber-300">
              🏆 1st Prize: ₹{tournament.firstPrize || '21,000'}
            </span>
          </div>

          <div>
            <h4 className="text-lg font-black text-white">{tournament.name}</h4>
            <p className="text-xs text-emerald-200 mt-0.5">
              Organized by: <strong className="text-white">{tournament.organizerName || 'Tournament Committee'}</strong>
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 bg-white/10 p-2.5 rounded-2xl text-center text-xs">
            <div>
              <span className="text-[10px] text-emerald-300 font-bold uppercase block">Ground</span>
              <strong className="text-white truncate block">{tournament.venue || 'Stadium'}</strong>
            </div>
            <div>
              <span className="text-[10px] text-emerald-300 font-bold uppercase block">Entry Fee</span>
              <strong className="text-amber-300 block">₹{tournament.entryFee || '1,500'}</strong>
            </div>
            <div>
              <span className="text-[10px] text-emerald-300 font-bold uppercase block">Team Slots</span>
              <strong className="text-white block">{tournament.teamLimit || '16'} Teams</strong>
            </div>
          </div>
        </div>

        {/* 1. Shareable Link Box */}
        <div className="space-y-1.5 mb-4">
          <label className="block text-xs font-bold text-slate-700">
            Shareable Team Registration Link (भेजने के लिए लिंक)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={registrationUrl}
              className="flex-1 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-slate-700 focus:outline-none"
            />
            <button
              onClick={copyLink}
              className="px-3.5 py-2.5 rounded-xl bg-[#102D24] hover:bg-[#16A36A] text-white font-bold text-xs flex items-center gap-1.5 transition-colors shrink-0 shadow-sm active:scale-95"
            >
              {copiedLink ? <Check size={14} className="text-amber-400" /> : <Copy size={14} />}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
        </div>

        {/* 2. Ready-to-Send Post with Language Toggle */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-700">
                Promo Flyer Text
              </label>
              {/* Language Switcher */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-2 py-0.5 rounded-md transition-all ${
                    language === 'en'
                      ? 'bg-white text-[#102D24] shadow-xs font-black'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  className={`px-2 py-0.5 rounded-md transition-all ${
                    language === 'hi'
                      ? 'bg-[#16A36A] text-white shadow-xs font-black'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  हिंदी (Hindi)
                </button>
              </div>
            </div>

            <button
              onClick={copyPost}
              className="text-xs font-bold text-[#16A36A] hover:underline flex items-center gap-1"
            >
              {copiedPost ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedPost ? 'Copied Full Text!' : 'Copy Text'}</span>
            </button>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-700 font-mono whitespace-pre-wrap max-h-32 overflow-y-auto leading-relaxed">
            {activePostText}
          </div>
        </div>

        {/* 3. Social Share Buttons (WhatsApp & Facebook) */}
        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* WhatsApp 1-Click Share */}
            <button
              onClick={shareToWhatsApp}
              className="w-full py-3 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
            >
              <MessageCircle size={18} className="fill-white" />
              <span>Share on WhatsApp</span>
            </button>

            {/* Facebook 1-Click Share */}
            <button
              onClick={shareToFacebook}
              className="w-full py-3 rounded-2xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
            >
              <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Share on Facebook</span>
            </button>
          </div>

          {/* 4. Direct Send to a Specific Captain's Number */}
          <form onSubmit={sendToSpecificCaptain} className="pt-2 border-t border-slate-100 flex items-center gap-2">
            <input
              type="tel"
              placeholder="Send direct to Captain's Mobile (e.g. 9876543210)"
              value={customCaptainPhone}
              onChange={(e) => setCustomCaptainPhone(e.target.value)}
              className="flex-1 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 transition-colors shadow-sm"
            >
              <Send size={13} />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
