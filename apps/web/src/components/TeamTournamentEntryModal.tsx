'use client';

import React, { useState } from 'react';
import {
  X,
  QrCode,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  CreditCard,
  Zap,
  Share2,
  Copy,
  Building,
  Info,
} from 'lucide-react';

export interface TournamentEntryData {
  tournamentId: string;
  tournamentName: string;
  organizerName: string;
  organizerUpiId: string;
  venue: string;
  dates: string;
  totalEntryFee: number;
  advanceDepositRequired: number;
  lbwRule: string; // 'No (Tennis Standard)' | 'Yes (Official Leather)'
  localityRule: string; // 'Single Village/Panchayat Only' | 'Open' | 'Max 2 Outside Players'
  freeHitRule: string;
}

interface TeamTournamentEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: TournamentEntryData;
  teamName?: string;
  captainName?: string;
  captainPhone?: string;
  onApplicationSubmitted?: (application: {
    tournamentId: string;
    teamName: string;
    captainName: string;
    captainPhone: string;
    utrNumber: string;
    payerName: string;
    amountPaid: number;
    localityDeclaration: boolean;
  }) => void;
}

export function TeamTournamentEntryModal({
  isOpen,
  onClose,
  tournament,
  teamName = 'Sarotiya Super Kings',
  captainName = 'Aman Verma',
  captainPhone = '+91 98765 43213',
  onApplicationSubmitted,
}: TeamTournamentEntryModalProps) {
  const [utrNumber, setUtrNumber] = useState('');
  const [payerName, setPayerName] = useState(captainName);
  const [declaredLocality, setDeclaredLocality] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  if (!isOpen) return null;

  const advanceAmount = tournament.advanceDepositRequired || tournament.totalEntryFee;
  const organizerUpi = tournament.organizerUpiId || 'sarotiya.sports@upi';

  // Standard UPI URI
  const upiUri = `upi://pay?pa=${encodeURIComponent(organizerUpi)}&pn=${encodeURIComponent(
    tournament.organizerName
  )}&am=${advanceAmount}&cu=INR&tn=${encodeURIComponent(
    `Entry Fee: ${teamName} (${tournament.tournamentName})`
  )}`;

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    upiUri
  )}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!utrNumber.trim()) {
      alert('Please enter your 12-digit UPI UTR / Transaction Reference ID.');
      return;
    }
    if (!declaredLocality) {
      alert('Please accept the locality & player eligibility rules declaration.');
      return;
    }

    setSubmitted(true);
    if (onApplicationSubmitted) {
      onApplicationSubmitted({
        tournamentId: tournament.tournamentId,
        teamName,
        captainName,
        captainPhone,
        utrNumber: utrNumber.trim(),
        payerName: payerName.trim(),
        amountPaid: advanceAmount,
        localityDeclaration: declaredLocality,
      });
    }
  };

  const copyUpiId = () => {
    navigator.clipboard.writeText(organizerUpi);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  const getConfirmationText = () => {
    return (
      `🏏 *TOURNAMENT REGISTRATION APPLICATION SUBMITTED* 🏏\n` +
      `Tournament: *${tournament.tournamentName}*\n` +
      `Team: *${teamName}*\n` +
      `Captain: *${captainName} (${captainPhone})*\n` +
      `-----------------------------------------\n` +
      `💰 Advance Fee Paid: *₹${advanceAmount}*\n` +
      `🏦 Organizer UPI: *${organizerUpi}*\n` +
      `🧾 Transaction UTR Ref: *${utrNumber}*\n` +
      `👤 Payer Account: *${payerName}*\n` +
      `📍 Locality Rule Accepted: *${tournament.localityRule}*\n` +
      `⚖️ LBW Rule Accepted: *${tournament.lbwRule}*\n` +
      `-----------------------------------------\n` +
      `Status: ⏳ *Pending Organizer UTR Verification*\n` +
      `Organized by: ${tournament.organizerName}`
    );
  };

  const copyConfirmation = () => {
    navigator.clipboard.writeText(getConfirmationText());
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#102D24] via-emerald-950 to-[#0b1f19] text-white p-5 flex items-center justify-between shrink-0">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#16A36A]">
              Official Entry & Fee Payment
            </span>
            <h3 className="font-black text-base sm:text-lg">{tournament.tournamentName}</h3>
            <p className="text-xs text-emerald-300">
              {tournament.organizerName} • {tournament.venue}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-emerald-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* 1. Official Ground Rules Notice */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                <div className="font-black text-[#102D24] flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
                  <ShieldCheck size={15} className="text-[#16A36A]" />
                  <span>Tournament Ground Rules & Eligibility Requirements</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700 pt-1">
                  <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">LBW Rule</span>
                    <strong className="text-slate-900">{tournament.lbwRule}</strong>
                  </div>

                  <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Locality / Village Rule</span>
                    <strong className="text-slate-900">{tournament.localityRule}</strong>
                  </div>

                  <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Free Hit on No-Ball</span>
                    <strong className="text-slate-900">{tournament.freeHitRule || 'Yes (All No-Balls)'}</strong>
                  </div>

                  <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Entry Fee</span>
                    <strong className="text-emerald-800 font-mono">₹{tournament.totalEntryFee}</strong>
                    <span className="text-[10px] text-slate-500 block font-normal">
                      (Advance required to lock spot: ₹{advanceAmount})
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Dynamic Organizer UPI QR Card */}
              <div className="bg-gradient-to-br from-emerald-50 via-teal-50 to-white p-5 rounded-3xl border-2 border-[#16A36A] text-center space-y-3">
                <div className="flex justify-between items-center text-left border-b border-emerald-200 pb-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#16A36A] block">
                      Organizer Payment Channel
                    </span>
                    <h4 className="font-black text-sm text-[#102D24]">Scan to Pay Advance Deposit</h4>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500 font-bold block">Advance Amount</span>
                    <span className="text-xl font-black text-emerald-900 font-mono">₹{advanceAmount}/-</span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-2xl shadow-md border border-emerald-100 inline-block my-1">
                  <img
                    src={qrImageUrl}
                    alt={`UPI QR to pay ₹${advanceAmount}`}
                    className="w-44 h-44 object-contain mx-auto"
                  />
                </div>

                <div className="flex items-center justify-center gap-2 text-xs">
                  <span className="font-mono font-bold text-slate-800 bg-emerald-100/60 px-2.5 py-1 rounded-lg">
                    {organizerUpi}
                  </span>
                  <button
                    type="button"
                    onClick={copyUpiId}
                    className="px-2 py-1 rounded-lg border border-emerald-300 hover:bg-emerald-100 text-[#102D24] font-bold text-[11px] flex items-center gap-1"
                  >
                    <Copy size={11} />
                    <span>{copiedUpi ? 'Copied!' : 'Copy UPI'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500">
                  Pay using <strong>PhonePe</strong>, <strong>Google Pay</strong>, or <strong>Paytm</strong>. Once paid, note the 12-digit UTR below.
                </p>

                {/* Direct Mobile UPI Intent Button */}
                <a
                  href={upiUri}
                  className="inline-flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-600 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow active:scale-95 transition-all"
                >
                  <Zap size={14} />
                  <span>Tap to Pay in UPI App (₹{advanceAmount})</span>
                </a>
              </div>

              {/* 3. UTR / Transaction ID Input Form */}
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1">
                    12-Digit UPI UTR / Transaction Reference ID *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 408123456789 or UPI Ref / Txn ID"
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs font-bold focus:outline-none focus:border-[#16A36A]"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Found in your payment app under &#39;Payment Details&#39; ➔ &#39;UTR&#39; or &#39;UPI Ref No.&#39;
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Payer Account Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="Name registered on UPI"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Applying Team
                    </label>
                    <input
                      type="text"
                      disabled
                      value={teamName}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-bold text-slate-600"
                    />
                  </div>
                </div>

                {/* Eligibility Declaration Checkbox */}
                <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/70 text-xs space-y-1.5">
                  <label className="flex items-start gap-2 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={declaredLocality}
                      onChange={(e) => setDeclaredLocality(e.target.checked)}
                      className="mt-0.5 rounded text-[#16A36A] focus:ring-[#16A36A]"
                    />
                    <span>
                      I certify that our squad adheres to the &#39;{tournament.localityRule}&#39; and LBW rule: &#39;{tournament.lbwRule}&#39;.
                    </span>
                  </label>
                  <p className="text-[11px] text-slate-500 pl-5 font-normal">
                    Violation of village eligibility or outside ringer players will result in immediate disqualification and forfeiture of entry fee.
                  </p>
                </div>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-[#102D24] hover:bg-emerald-950 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all"
              >
                <CheckCircle2 size={16} className="text-[#16A36A]" />
                <span>Submit UTR & Reserve Tournament Spot</span>
              </button>
            </form>
          ) : (
            /* Success Confirmation Screen */
            <div className="text-center py-6 space-y-4 animate-fadeIn">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-50">
                <CheckCircle2 size={36} />
              </div>

              <div>
                <span className="text-[11px] font-black uppercase tracking-widest text-[#16A36A] block">
                  Registration Received
                </span>
                <h3 className="text-xl font-black text-[#102D24] mt-1">
                  Spot Reserved for {teamName}!
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto mt-1">
                  Your payment of <strong>₹{advanceAmount}</strong> with UTR <strong>#{utrNumber}</strong> has been sent to the organizer for verification.
                </p>
              </div>

              {/* Formatted Copy for WhatsApp */}
              <div className="p-4 bg-slate-900 text-emerald-300 rounded-2xl text-xs font-mono text-left whitespace-pre-wrap leading-relaxed shadow">
                {getConfirmationText()}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={copyConfirmation}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#16A36A] hover:bg-emerald-600 text-white font-black text-xs py-3 rounded-xl shadow active:scale-95 transition-all"
                >
                  <Share2 size={14} />
                  <span>{copiedShare ? 'Copied Receipt!' : 'Send Receipt on WhatsApp'}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-100"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
