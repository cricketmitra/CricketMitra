'use client';

import React, { useState } from 'react';
import {
  X,
  Heart,
  QrCode,
  CheckCircle2,
  Share2,
  DollarSign,
  Gift,
  Sparkles,
  Award,
  Zap,
} from 'lucide-react';

interface PlayerInaamModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName?: string;
  teamName?: string;
  playerRole?: string;
  upiId?: string;
}

export function PlayerInaamModal({
  isOpen,
  onClose,
  playerName = '',
  teamName = '',
  playerRole = '',
  upiId = '',
}: PlayerInaamModalProps) {
  const [amount, setAmount] = useState<number>(101);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [senderName, setSenderName] = useState<string>('');
  const [selectedReason, setSelectedReason] = useState<string>('Grassroots Cricket Support');
  const [paymentDone, setPaymentDone] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  if (!isOpen || !playerName.trim()) return null;

  const currentAmount = customAmount ? parseInt(customAmount, 10) || 0 : amount;
  const hasUpiId = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(upiId.trim());

  // Standard UPI URI format supported by PhonePe, Google Pay, Paytm, BHIM
  const upiUri = hasUpiId
    ? `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent(
        playerName
      )}&am=${currentAmount}&cu=INR&tn=${encodeURIComponent(`Inaam: ${selectedReason} (CricketMitra)`)}`
    : '';

  const qrImageUrl = hasUpiId
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiUri)}`
    : '';

  const reasons = [
    { label: '3 Towering Sixes', icon: '🔥', desc: 'लगातार 3 छक्कों पर इनाम' },
    { label: 'Hat-Trick Wickets', icon: '⚡', desc: 'हैट्रिक विकेट का इनाम' },
    { label: 'Blistering 50+ Runs', icon: '🏏', desc: 'तूफानी अर्धशतक' },
    { label: 'Spectacular Catch', icon: '🧤', desc: 'शानदार डाइव कैच' },
    { label: 'Grassroots Cricket Support', icon: '❤️', desc: 'खिलाड़ी का प्रोत्साहन' },
  ];

  const quickAmounts = [51, 101, 251, 501, 1100];

  const handleConfirmSent = () => {
    setPaymentDone(true);
  };

  const getWhatsAppShareText = () => {
    return (
      `🎁 *KHILADI INAAM CELEBRATION - CRICKETMITRA* 🎁\n` +
      `🏏 Player: *${playerName}* (${teamName})\n` +
      `💰 Reward: *₹${currentAmount} Cash Inaam*\n` +
      `🌟 Reason: *${selectedReason}*\n` +
      `👤 Awarded by: *${senderName || 'Anonymous Supporter'}*\n` +
      `-----------------------------------------\n` +
      `📲 Support local grassroots players live: http://cricketmitra.vercel.app/live\n` +
      `#CricketMitra #GrassrootsCricket #Inaam`
    );
  };

  const copyShare = () => {
    navigator.clipboard.writeText(getWhatsAppShareText());
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 text-slate-950 p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-black/10 text-slate-950 rounded-2xl">
              <Gift size={24} />
            </span>
            <div>
              <h3 className="font-black text-base sm:text-lg flex items-center gap-1.5">
                <span>Player Direct UPI Inaam (खिलाड़ी इनाम)</span>
                <Sparkles size={16} />
              </h3>
              <p className="text-xs text-amber-950/80 font-bold">
                Direct 100% Cash Reward to {playerName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-900 hover:text-black rounded-lg hover:bg-black/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Player Identity Card */}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#102D24] text-white flex items-center justify-center font-black text-base shadow">
                {playerName.split(' ').map((n) => n[0]).join('')}
              </div>
              <div>
                <h4 className="font-black text-sm text-[#102D24]">{playerName}</h4>
                <p className="text-xs text-slate-500 font-medium">
                  {playerRole} • {teamName}
                </p>
                <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold">
                  {hasUpiId ? `UPI: ${upiId}` : 'UPI ID not configured by player'}
                </span>
              </div>
            </div>

            <span className="p-2 bg-amber-100 text-amber-800 rounded-xl">
              <Award size={20} />
            </span>
          </div>

          {!paymentDone ? (
            <>
              {/* Reason Selector */}
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-2">
                  Select Performance Reason (इनाम की वजह)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {reasons.map((r) => (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => setSelectedReason(r.label)}
                      className={`text-left p-2.5 rounded-xl border text-xs font-bold transition-all flex items-start gap-2 ${
                        selectedReason === r.label
                          ? 'border-amber-500 bg-amber-50/70 text-slate-900 shadow-sm ring-1 ring-amber-400'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="text-base">{r.icon}</span>
                      <div>
                        <div>{r.label}</div>
                        <div className="text-[10px] text-slate-400 font-normal">{r.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount Selection */}
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-2">
                  Reward Amount (राशि चुनें)
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {quickAmounts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setAmount(q);
                        setCustomAmount('');
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                        !customAmount && amount === q
                          ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-300'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      ₹{q}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">₹</span>
                  <input
                    type="number"
                    placeholder="Or enter custom amount (उदा: ₹201)"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    className="w-full pl-8 pr-4 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Supporter Name */}
              <div>
                <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  Your Name / Title (आपका नाम / पद)
                </label>
                <input
                  type="text"
                  placeholder="उदा: मुखिया संजय यादव / वार्ड 4 क्रिकेट प्रेमी"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 font-semibold focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Dynamic QR Code Display */}
              {hasUpiId ? (
                <div className="bg-gradient-to-br from-amber-50 to-orange-50/40 p-4 rounded-3xl border border-amber-200 text-center flex flex-col items-center">
                  <span className="text-[11px] font-black text-amber-900 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                    <QrCode size={14} className="text-amber-700" />
                    Scan to Pay ₹{currentAmount} directly to {playerName}
                  </span>

                  <div className="p-3 bg-white rounded-2xl shadow-md border border-amber-200 inline-block my-1">
                    <img
                      src={qrImageUrl}
                      alt={`UPI QR code to pay ₹${currentAmount}`}
                      className="w-44 h-44 object-contain mx-auto"
                    />
                  </div>

                  <p className="text-[11px] text-slate-600 mt-2 font-medium">
                    Scan using <strong>Google Pay</strong>, <strong>PhonePe</strong>, or <strong>Paytm</strong>.
                    100% of money goes straight into player&#39;s bank account!
                  </p>

                  {/* Direct UPI Intent Button (Mobile) */}
                  <a
                    href={upiUri}
                    className="mt-3 inline-flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-600 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow active:scale-95 transition-all"
                  >
                    <Zap size={14} />
                    <span>Tap to Pay in UPI App (₹{currentAmount})</span>
                  </a>
                </div>
              ) : (
                <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900 text-center">
                  This player has not configured a UPI ID. Direct UPI payment is unavailable until the player adds one.
                </div>
              )}

              {/* Confirm Sent Button */}
              <button
                type="button"
                onClick={handleConfirmSent}
                className="w-full py-3 rounded-2xl bg-[#102D24] hover:bg-emerald-950 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all"
              >
                <CheckCircle2 size={16} className="text-amber-400" />
                <span>I Have Sent ₹{currentAmount} (घोषणा दर्ज करें)</span>
              </button>
            </>
          ) : (
            /* Celebration Success Screen */
            <div className="text-center py-6 space-y-4 animate-fadeIn">
              <div className="w-20 h-20 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto ring-8 ring-amber-50">
                <Gift size={40} />
              </div>

              <div>
                <span className="text-[11px] font-black uppercase tracking-widest text-emerald-700 block">
                  🎉 Inaam Successfully Announced!
                </span>
                <h3 className="text-xl font-black text-[#102D24] mt-1">
                  ₹{currentAmount} Awarded to {playerName}!
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto mt-1">
                  Thank you, <strong>{senderName || 'Supporter'}</strong>, for supporting grassroots cricket talent!
                </p>
              </div>

              {/* Announcement Box */}
              <div className="p-4 bg-slate-900 text-emerald-300 rounded-2xl text-xs font-mono text-left whitespace-pre-wrap leading-relaxed shadow">
                {getWhatsAppShareText()}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={copyShare}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#16A36A] hover:bg-emerald-600 text-white font-black text-xs py-3 rounded-xl shadow active:scale-95 transition-all"
                >
                  <Share2 size={14} />
                  <span>{copiedShare ? 'Copied Announcement!' : 'Share on WhatsApp'}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-100"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
