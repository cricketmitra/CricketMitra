'use client';

import React, { useState } from 'react';
import { Award, Printer, X, Download } from 'lucide-react';
import { formatDateDMY } from '../lib/dateUtils';

interface AwardCertificateModalProps {
  matchTitle: string;
  venue: string;
  motmName?: string;
  bestBatsman?: string;
  bestBowler?: string;
}

export default function AwardCertificateModal({
  matchTitle,
  venue,
  motmName = 'Match MVP',
  bestBatsman = 'Top Scorer',
  bestBowler = 'Leading Wicket-Taker',
}: AwardCertificateModalProps) {
  const [open, setOpen] = useState(false);
  const [selectedAward, setSelectedAward] = useState<'MOTM' | 'BATSMAN' | 'BOWLER'>('MOTM');
  const [winnerName, setWinnerName] = useState(motmName);

  const awardTitle =
    selectedAward === 'MOTM'
      ? 'PLAYER OF THE MATCH'
      : selectedAward === 'BATSMAN'
      ? 'BEST BATSMAN AWARD'
      : 'BEST BOWLER AWARD';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
      >
        <Award size={14} />
        <span className="hidden sm:inline">Award Certificate</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between print:hidden">
              <h3 className="text-lg font-black text-[#102D24]">Match Award Certificate</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 print:hidden">
              <select
                value={selectedAward}
                onChange={(e) => {
                  const val = e.target.value as 'MOTM' | 'BATSMAN' | 'BOWLER';
                  setSelectedAward(val);
                  setWinnerName(
                    val === 'MOTM' ? motmName : val === 'BATSMAN' ? bestBatsman : bestBowler
                  );
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                <option value="MOTM">Man of the Match</option>
                <option value="BATSMAN">Best Batsman</option>
                <option value="BOWLER">Best Bowler</option>
              </select>
              <input
                type="text"
                value={winnerName}
                onChange={(e) => setWinnerName(e.target.value)}
                placeholder="Player Name"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            {/* Printable Certificate Preview */}
            <div className="rounded-2xl border-4 border-[#F4B942] bg-[#102D24] text-white p-6 text-center space-y-3">
              <div className="text-[11px] font-black tracking-widest text-[#16A36A] uppercase">
                CricketMitra Official Recognition
              </div>
              <div className="text-2xl font-black text-[#F4B942]">{awardTitle}</div>
              <p className="text-xs text-emerald-200">Proudly Presented To</p>
              <div className="text-3xl font-black text-white underline decoration-[#F4B942] underline-offset-8 py-1">
                {winnerName || 'Star Player'}
              </div>
              <p className="text-xs text-emerald-100 pt-2">
                For outstanding performance in <strong>{matchTitle}</strong>
              </p>
              <div className="text-[11px] text-emerald-300">
                Venue: {venue} • {formatDateDMY(new Date().toISOString())}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => {
                  const certText = [
                    '==============================================',
                    '      CRICKETMITRA OFFICIAL RECOGNITION',
                    '==============================================',
                    `Award     : ${awardTitle}`,
                    `Winner    : ${winnerName || 'Star Player'}`,
                    `Match     : ${matchTitle}`,
                    `Venue     : ${venue}`,
                    `Date      : ${formatDateDMY(new Date().toISOString())}`,
                    '==============================================',
                  ].join('\n');
                  navigator.clipboard?.writeText(certText);
                  const blob = new Blob([certText], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `CricketMitra-${selectedAward}-${(winnerName || 'Winner').replace(/[^a-z0-9]+/gi, '-')}.txt`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="bg-[#102D24] hover:bg-slate-800 text-white text-xs font-black px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Download Certificate</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} />
                <span>Print / Save Certificate PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
