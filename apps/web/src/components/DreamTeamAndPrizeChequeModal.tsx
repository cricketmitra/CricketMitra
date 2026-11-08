'use client';

import React, { useState } from 'react';
import {
  X,
  Trophy,
  Award,
  Printer,
  Share2,
  CheckCircle2,
  Star,
  Users,
  CreditCard,
  Sparkles,
  Edit2,
} from 'lucide-react';

interface DreamTeamAndPrizeChequeModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName?: string;
  organizerName?: string;
  venue?: string;
}

export function DreamTeamAndPrizeChequeModal({
  isOpen,
  onClose,
  tournamentName = 'Sarotiya Premier League 2026',
  organizerName = 'Sarotiya Youth Cricket Club, Mahagama (Godda)',
  venue = 'Sarotiya High School Ground, Mahagama (PIN: 814165)',
}: DreamTeamAndPrizeChequeModalProps) {
  const [activeTab, setActiveTab] = useState<'dream_xi' | 'prize_cheque'>('dream_xi');

  // Cheque state
  const [payee, setPayee] = useState('Sarotiya Super Kings');
  const [amountNumber, setAmountNumber] = useState('21,000');
  const [amountWords, setAmountWords] = useState('Twenty-One Thousand Rupees Only');
  const [awardTitle, setAwardTitle] = useState('FIRST PRIZE & CHAMPIONSHIP TROPHY');
  const [chequeDate, setChequeDate] = useState('17-02-2026');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // Preset awards
  const applyPreset = (title: string, num: string, words: string, team: string) => {
    setAwardTitle(title);
    setAmountNumber(num);
    setAmountWords(words);
    setPayee(team);
  };

  const dreamXISquad = [
    { num: 1, name: 'Vicky Singh', team: 'Sarotiya Super Kings', role: 'Top-Order Batsman', badge: 'Captain (C)', runs: 385, wickets: 0, mvp: 482 },
    { num: 2, name: 'Prince Tiwari', team: 'Kahalgaon Panthers', role: 'Top-Order Batsman', runs: 310, wickets: 0, mvp: 395 },
    { num: 3, name: 'Md. Faisal', team: 'Mahagama Royals', role: 'Middle-Order Batsman', runs: 280, wickets: 0, mvp: 360 },
    { num: 4, name: 'Suraj Soren', team: 'Sarotiya Super Kings', role: 'Middle-Order Batsman', runs: 245, wickets: 0, mvp: 310 },
    { num: 5, name: 'Aman Kumar', team: 'Sarotiya Super Kings', role: 'All-Rounder', badge: 'Vice-Captain (VC)', runs: 342, wickets: 14, mvp: 560 },
    { num: 6, name: 'Pankaj Kumar', team: 'Mahagama Royals', role: 'All-Rounder', runs: 198, wickets: 11, mvp: 390 },
    { num: 7, name: 'Rohit Mandal', team: 'Sarotiya Super Kings', role: 'Wicketkeeper Batsman', badge: 'WK', runs: 184, wickets: 0, dismissals: 8, mvp: 315 },
    { num: 8, name: 'Rahul Ansari', team: 'Mahagama Royals', role: 'Bowler', badge: 'Purple Cap', runs: 68, wickets: 22, eco: '4.9', mvp: 520 },
    { num: 9, name: 'Md. Imran', team: 'Sarotiya Super Kings', role: 'Bowler', runs: 42, wickets: 16, eco: '5.4', mvp: 410 },
    { num: 10, name: 'Sachin Yadav', team: 'Urjanagar Blasters', role: 'Bowler', runs: 94, wickets: 15, eco: '5.8', mvp: 340 },
    { num: 11, name: 'Deepak Murmu', team: 'Godda Warriors', role: 'Bowler', runs: 28, wickets: 12, eco: '6.1', mvp: 290 },
  ];

  const getWhatsAppDreamXIText = () => {
    return (
      `🌟 *OFFICIAL DREAM PLAYING XI OF THE TOURNAMENT* 🌟\n` +
      `🏆 Tournament: *${tournamentName}*\n` +
      `📍 ${venue}\n` +
      `-----------------------------------------\n` +
      `1. Vicky Singh (SSK) - Captain (C) [385 Runs]\n` +
      `2. Prince Tiwari (Kahalgaon) [310 Runs]\n` +
      `3. Md. Faisal (Mahagama) [280 Runs]\n` +
      `4. Suraj Soren (SSK) [245 Runs]\n` +
      `5. Aman Kumar (SSK) - Vice-Captain (VC) [342 Runs, 14 Wkts]\n` +
      `6. Pankaj Kumar (Mahagama) [198 Runs, 11 Wkts]\n` +
      `7. Rohit Mandal (SSK) - WK [184 Runs, 8 Dismissals]\n` +
      `8. Rahul Ansari (Mahagama) - Purple Cap [22 Wickets]\n` +
      `9. Md. Imran (SSK) [16 Wickets]\n` +
      `10. Sachin Yadav (Urjanagar) [15 Wickets]\n` +
      `11. Deepak Murmu (Godda) [12 Wickets]\n` +
      `-----------------------------------------\n` +
      `📊 Selected mathematically using CricketMitra MVP Index points.\n` +
      `📲 Full Scorecards & Honors: http://cricketmitra.in/live`
    );
  };

  const copyDreamXI = () => {
    navigator.clipboard.writeText(getWhatsAppDreamXIText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#102D24] via-emerald-950 to-[#0b1f19] text-white p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-amber-400 text-slate-950 rounded-2xl shadow">
              <Trophy size={24} />
            </span>
            <div>
              <h3 className="font-black text-base sm:text-lg flex items-center gap-2">
                <span>Tournament Honors & Prize Cheque Kit</span>
                <Sparkles size={16} className="text-amber-400" />
              </h3>
              <p className="text-xs text-emerald-300">{tournamentName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-emerald-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Selectors */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5 pt-3 gap-2 shrink-0 text-xs font-bold">
          <button
            onClick={() => setActiveTab('dream_xi')}
            className={`pb-2.5 px-4 rounded-t-xl transition-all flex items-center gap-1.5 ${
              activeTab === 'dream_xi'
                ? 'border-b-2 border-emerald-600 text-emerald-900 bg-white font-black'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users size={14} className="text-emerald-600" />
            <span>Tournament Dream Playing XI (बेस्ट 11 टीम)</span>
          </button>

          <button
            onClick={() => setActiveTab('prize_cheque')}
            className={`pb-2.5 px-4 rounded-t-xl transition-all flex items-center gap-1.5 ${
              activeTab === 'prize_cheque'
                ? 'border-b-2 border-amber-600 text-amber-900 bg-white font-black'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <CreditCard size={14} className="text-amber-600" />
            <span>Giant Dummy Prize Cheque (डमी चेक)</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* TAB 1: TOURNAMENT DREAM XI */}
          {activeTab === 'dream_xi' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 p-4 rounded-2xl">
                <div>
                  <h4 className="font-black text-sm text-emerald-950 flex items-center gap-1.5">
                    <span>Official Best XI of {tournamentName}</span>
                    <Star size={14} className="text-amber-500 fill-amber-500" />
                  </h4>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Calculated automatically from {dreamXISquad.length} match appearances using CricketMitra MVP index formula.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={copyDreamXI}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white font-bold text-xs shadow active:scale-95 transition-all"
                  >
                    <Share2 size={13} />
                    <span>{copied ? 'Copied WhatsApp!' : 'Share WhatsApp'}</span>
                  </button>

                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs"
                  >
                    <Printer size={13} />
                    <span>Print Poster</span>
                  </button>
                </div>
              </div>

              {/* Roster Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#102D24] text-white font-bold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-3">Batting Order</th>
                      <th className="py-3 px-3">Player & Team</th>
                      <th className="py-3 px-3">Role</th>
                      <th className="py-3 px-2 text-center">Runs</th>
                      <th className="py-3 px-2 text-center">Wickets</th>
                      <th className="py-3 px-3 text-right">MVP Index</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dreamXISquad.map((pl) => (
                      <tr key={pl.num} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-500">
                          #{pl.num}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-[#102D24]">
                          <div className="flex items-center gap-1.5">
                            <span>{pl.name}</span>
                            {pl.badge && (
                              <span
                                className={`text-[10px] font-black px-1.5 py-0.2 rounded ${
                                  pl.badge.includes('Captain')
                                    ? 'bg-amber-400 text-slate-950'
                                    : pl.badge.includes('Purple')
                                    ? 'bg-purple-600 text-white'
                                    : 'bg-emerald-600 text-white'
                                }`}
                              >
                                {pl.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 font-normal">{pl.team}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 font-medium">{pl.role}</td>
                        <td className="py-2.5 px-2 text-center font-bold text-emerald-800 font-mono">
                          {pl.runs}
                        </td>
                        <td className="py-2.5 px-2 text-center font-bold text-blue-800 font-mono">
                          {pl.wickets}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-slate-800 font-mono">
                          {pl.mvp} pts
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: GIANT DUMMY PRIZE CHEQUE */}
          {activeTab === 'prize_cheque' && (
            <div className="space-y-6">
              {/* Preset Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Select Award Presentation Preset
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'FIRST PRIZE & CHAMPIONSHIP TROPHY',
                        '21,000',
                        'Twenty-One Thousand Rupees Only',
                        'Sarotiya Super Kings'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-black text-xs"
                  >
                    🥇 1st Prize (₹21,000)
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'RUNNER-UP TROPHY & CASH PRIZE',
                        '11,000',
                        'Eleven Thousand Rupees Only',
                        'Mahagama Royals'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-black text-xs"
                  >
                    🥈 2nd Prize (₹11,000)
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'PLAYER OF THE TOURNAMENT AWARD',
                        '3,100',
                        'Three Thousand One Hundred Rupees Only',
                        'Aman Kumar (SSK)'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-black text-xs"
                  >
                    🏅 Player of Tournament (₹3,100)
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'MAXIMUM SIXES IN TOURNAMENT (SIXER KING)',
                        '1,100',
                        'One Thousand One Hundred Rupees Only',
                        'Vicky Singh (SSK - 18 Sixes)'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-900 font-black text-xs"
                  >
                    💥 Max Sixes Award (₹1,100)
                  </button>
                </div>
              </div>

              {/* Editable Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payee (प्राप्तकर्ता)</label>
                  <input
                    type="text"
                    value={payee}
                    onChange={(e) => setPayee(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Amount (अंकों में ₹)</label>
                  <input
                    type="text"
                    value={amountNumber}
                    onChange={(e) => setAmountNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date (तारीख)</label>
                  <input
                    type="text"
                    value={chequeDate}
                    onChange={(e) => setChequeDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              {/* THE GIANT DUMMY CHEQUE CANVAS */}
              <div
                id="printable-cheque"
                className="bg-gradient-to-br from-emerald-50 via-white to-amber-50/50 border-4 border-[#16A36A] rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden text-slate-900 select-none font-sans"
              >
                {/* Security Background Watermark */}
                <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
                  <span className="text-6xl sm:text-8xl font-black text-slate-950 uppercase rotate-12">
                    CRICKETMITRA
                  </span>
                </div>

                {/* Top Cheque Row: Bank Name & Date */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-emerald-800/40 pb-4">
                  <div>
                    <span className="text-[10px] font-black tracking-widest text-[#16A36A] uppercase block">
                      State Grassroots Cricket Bank
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black tracking-wider text-[#102D24]">
                      BANK OF CRICKETMITRA
                    </h3>
                    <p className="text-[11px] text-slate-600 font-semibold">
                      Branch: Sarotiya Ground, Mahagama (Godda, 814165)
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">
                      DATE / दिनांक
                    </span>
                    <div className="inline-block border-2 border-slate-400 bg-white px-3 py-1 rounded font-mono font-black text-sm tracking-widest shadow-sm">
                      {chequeDate}
                    </div>
                  </div>
                </div>

                {/* Tournament Banner in Cheque */}
                <div className="my-3 py-1 text-center bg-gradient-to-r from-emerald-800 to-[#102D24] text-amber-300 rounded-lg text-xs font-black tracking-wider uppercase shadow-sm">
                  ★ {tournamentName} • {awardTitle} ★
                </div>

                {/* Payee Row */}
                <div className="my-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-b border-dashed border-slate-400 pb-2">
                    <span className="text-xs font-black text-slate-600 uppercase tracking-wider shrink-0">
                      PAY TO THE ORDER OF:
                    </span>
                    <span className="text-base sm:text-xl font-black text-[#102D24] underline decoration-[#16A36A] decoration-2">
                      {payee}
                    </span>
                  </div>

                  {/* Amount in Words & Number Box */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2 border-b border-dashed border-slate-400 pb-2">
                      <span className="text-xs font-black text-slate-600 uppercase tracking-wider shrink-0">
                        RUPEES IN WORDS:
                      </span>
                      <span className="text-xs sm:text-sm font-black text-slate-800 italic">
                        {amountWords}
                      </span>
                    </div>

                    {/* Giant ₹ Box */}
                    <div className="border-4 border-emerald-800 bg-white px-5 py-2.5 rounded-2xl shadow-md text-center shrink-0">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                        AMOUNT
                      </span>
                      <span className="text-2xl sm:text-3xl font-black text-emerald-900 font-mono">
                        ₹ {amountNumber}/-
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Signature & Stamp */}
                <div className="pt-6 mt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-end gap-6 text-xs">
                  <div>
                    <div className="w-20 h-20 rounded-full border-2 border-dashed border-amber-600/60 bg-amber-50/50 flex flex-col items-center justify-center text-[10px] font-bold text-amber-900 text-center leading-tight rotate-6">
                      <span>SPL 2026</span>
                      <span className="font-black">OFFICIAL</span>
                      <span>STAMP</span>
                    </div>
                  </div>

                  <div className="flex gap-8 text-center">
                    <div className="space-y-1">
                      <div className="w-32 border-b-2 border-slate-400 pb-1 font-serif text-slate-700 italic">
                        Sanjay Kr.
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        Tournament President
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="w-32 border-b-2 border-slate-400 pb-1 font-serif text-slate-700 italic">
                        Ramesh Yadav
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        General Secretary
                      </span>
                    </div>
                  </div>
                </div>

                {/* MICR Bank Stripe */}
                <div className="mt-4 pt-2 border-t border-slate-300 text-center font-mono text-[11px] tracking-widest text-slate-500">
                  ⑈ 814165 ⑈ 20260217 ⑈ 01 ⑈ BANK OF CRICKETMITRA
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bg-[#102D24] hover:bg-emerald-950 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-lg flex items-center gap-2 active:scale-95 transition-all"
                >
                  <Printer size={15} className="text-amber-400" />
                  <span>Print Presentation Cheque (A4 / Stage)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `🏆 *SPL 2026 PRIZE CEREMONY* 🏆\n` +
                        `Award: ${awardTitle}\n` +
                        `Winner: ${payee}\n` +
                        `Prize Amount: ₹ ${amountNumber}/- (${amountWords})\n` +
                        `Venue: ${venue}\n` +
                        `Organized by: ${organizerName}`
                    );
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  }}
                  className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow flex items-center gap-2 active:scale-95 transition-all"
                >
                  <Share2 size={14} />
                  <span>{copied ? 'Copied Cheque Info!' : 'Share Prize Info'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
