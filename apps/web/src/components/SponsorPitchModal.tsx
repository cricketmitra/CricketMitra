'use client';

import React, { useState } from 'react';
import { Award, FileText, X, Copy, Check, Printer, Building2, Sparkles, CheckCircle2 } from 'lucide-react';

export interface SponsorPitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName?: string;
  organizerName?: string;
}

export function SponsorPitchModal({
  isOpen,
  onClose,
  tournamentName = 'Sarotiya Premier League 2026',
  organizerName = 'Sarotiya Youth Cricket Club',
}: SponsorPitchModalProps) {
  const [activeTab, setActiveTab] = useState<'proposal' | 'certificate'>('proposal');
  const [businessName, setBusinessName] = useState('Maa Durga Electronics & Hardware');
  const [businessLocality, setBusinessLocality] = useState('Mahagama Main Bazar, Godda');
  const [sponsorTier, setSponsorTier] = useState('Official Powered-By Partner');
  const [sponsorAmount, setSponsorAmount] = useState(15000);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const proposalLetterText = `SPONSORSHIP PROPOSAL LETTER
To: The Proprietor / Management
${businessName}
${businessLocality}

Subject: Partnership & Official Sponsorship for ${tournamentName}

Respected Sir/Madam,
On behalf of the ${organizerName}, we take immense pleasure in inviting ${businessName} to become an Official Sponsor for the upcoming ${tournamentName}, scheduled to be held at Gandhi Maidan, Sarotiya, Mahagama.

This tournament is the premier sports extravaganza of the Mahagama-Godda region, attracting over 16 reputed cricket clubs and 3,000+ daily on-ground spectators, alongside digital audience coverage through the CricketMitra live scoring application across Bihar and Jharkhand.

SPONSORSHIP BENEFITS FOR ${businessName.toUpperCase()}:
1. Prominent Ground Branding: Prime 20ft boundary banner placement visible to all spectators and photo media.
2. Digital Scorecard Logo: Featured partner badge on CricketMitra live digital scorecard and match result posters.
3. Live Mic Announcements: Acknowledgement by ground commentators after every boundary and match presentation.
4. Man of the Match Sponsorship: Official presentation of the "${businessName} Player of the Match" trophy with stage photos.
5. Framed Certificate of Honor: Official tournament patronship certificate presented at the grand finale.

We propose a partnership contribution of ₹${sponsorAmount.toLocaleString()} under the '${sponsorTier}' package. Your patronage will directly empower our local youth athletes.

Sincerely,
Tournament Organizing Committee
${organizerName}
Gandhi Maidan, Sarotiya, Mahagama (Godda - 814165)`;

  const handleCopyProposal = async () => {
    try {
      await navigator.clipboard.writeText(proposalLetterText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-amber-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">Local Business Sponsor Proposal & Certificate Kit</h3>
              <p className="text-xs text-slate-400">Raise tournament funds and honor local shop partners</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center justify-between px-6 pt-4 pb-2 border-b border-slate-800 text-xs">
          <div className="inline-flex rounded-xl bg-slate-800 p-1 border border-slate-700">
            <button
              onClick={() => setActiveTab('proposal')}
              className={`px-4 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'proposal' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              1-Click Proposal Letter
            </button>
            <button
              onClick={() => setActiveTab('certificate')}
              className={`px-4 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'certificate' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Gold Framable Certificate
            </button>
          </div>

          <span className="text-[11px] text-amber-300 font-semibold hidden sm:inline">
            Designed for Sarotiya & Mahagama Markets
          </span>
        </div>

        {/* Form Controls */}
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Local Business Name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 font-bold text-white text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Market / Locality</label>
              <input
                type="text"
                value={businessLocality}
                onChange={(e) => setBusinessLocality(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 font-bold text-white text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Partnership Tier</label>
              <select
                value={sponsorTier}
                onChange={(e) => setSponsorTier(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 font-bold text-white text-xs"
              >
                <option value="Official Title Partner">Official Title Partner (₹25k - ₹50k)</option>
                <option value="Official Powered-By Partner">Official Powered-By Partner (₹15k)</option>
                <option value="Match Day Ball Sponsor">Match Day Ball Sponsor (₹5k)</option>
                <option value="Man of the Match Patron">Man of the Match Patron (₹3k)</option>
              </select>
            </div>
          </div>

          {/* TAB 1: FORMAL PROPOSAL LETTER */}
          {activeTab === 'proposal' && (
            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-3 font-sans text-xs leading-relaxed max-h-[45vh] overflow-y-auto">
              <div className="text-[11px] text-amber-400 font-bold uppercase tracking-wider">
                CONFIDENTIAL SPONSORSHIP INVITATION
              </div>
              <div className="whitespace-pre-line text-slate-300">
                {proposalLetterText}
              </div>
            </div>
          )}

          {/* TAB 2: GOLD CERTIFICATE OF APPRECIATION */}
          {activeTab === 'certificate' && (
            <div className="p-1 max-h-[45vh] overflow-y-auto">
              <div
                id="sponsor-certificate-render"
                className="relative p-8 rounded-2xl bg-gradient-to-br from-amber-950/30 via-slate-950 to-slate-900 border-4 border-amber-500/70 shadow-2xl text-center space-y-4 text-white overflow-hidden"
              >
                {/* Gold Crest */}
                <div className="w-14 h-14 mx-auto rounded-full bg-gradient-to-tr from-amber-500 to-yellow-600 flex items-center justify-center text-slate-950 shadow-lg">
                  <Award className="w-8 h-8" />
                </div>

                <div>
                  <h4 className="text-[11px] font-black uppercase tracking-widest text-amber-400">
                    Official Certificate of Appreciation
                  </h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Grassroots Sports Patronship • Bihar & Jharkhand</p>
                </div>

                <div className="text-xs text-slate-300">
                  This distinguished certificate is proudly presented to:
                </div>

                {/* Business Name Callout */}
                <h2 className="text-2xl sm:text-3xl font-black text-amber-300 tracking-tight underline decoration-amber-500/40 underline-offset-4">
                  {businessName}
                </h2>
                <p className="text-xs font-semibold text-slate-400">{businessLocality}</p>

                <p className="text-xs text-slate-300 max-w-lg mx-auto leading-relaxed">
                  In grateful recognition of your invaluable contribution as <strong>{sponsorTier}</strong> for the successful execution of the <strong>{tournamentName}</strong> held at Gandhi Maidan, Sarotiya.
                </p>

                {/* Footer Signatures */}
                <div className="flex items-center justify-between pt-6 border-t border-amber-500/30 text-[11px] text-slate-400 px-4">
                  <div>
                    <span className="font-bold text-slate-200 block">Tournament Director</span>
                    <span className="text-[9px] text-slate-500">{organizerName}</span>
                  </div>
                  <div>
                    <span className="font-bold text-amber-400 block">Verified Partner</span>
                    <span className="text-[9px] text-slate-500 font-mono">cricketmitra.in</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 p-4 sm:p-6 bg-slate-800/80 border-t border-slate-700">
          {activeTab === 'proposal' ? (
            <button
              onClick={handleCopyProposal}
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all shadow-lg active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-slate-950" />
                  Copied Proposal Letter!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy Formal Proposal Letter
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handlePrint}
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all shadow-lg active:scale-95"
            >
              <Printer className="w-4 h-4 text-slate-950" />
              <span>Print / Frame Sponsor Certificate</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="py-3 px-4 rounded-xl font-semibold text-sm bg-slate-700 hover:bg-slate-600 text-white transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
