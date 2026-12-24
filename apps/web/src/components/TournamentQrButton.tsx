'use client';

import React, { useState } from 'react';
import { QrCode, X, Copy, Check, Printer } from 'lucide-react';

interface TournamentQrButtonProps {
  tournamentName: string;
  slug: string;
}

export default function TournamentQrButton({ tournamentName, slug }: TournamentQrButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/tournament/${slug}`
      : `https://cricketmitra.com/tournament/${slug}`;

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(publicUrl)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full cm-btn-outline !text-xs !py-2.5 !bg-white/95 hover:!bg-white"
      >
        <QrCode size={15} className="text-[#16A36A]" aria-hidden="true" />
        <span>QR Standee / Check-In</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="cm-card max-w-sm w-full p-6 text-center space-y-4 bg-white text-[#0F1F17]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 text-left">
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-[#16A36A]">
                  Scan for Live Scores &amp; Table
                </div>
                <h3 className="text-lg font-black text-[#102D24] leading-snug">
                  {tournamentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close QR dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mx-auto w-fit p-3 rounded-2xl border-2 border-[#102D24]/10 bg-white shadow-sm">
              <img
                src={qrImageUrl}
                alt={`QR Code for ${tournamentName}`}
                width={220}
                height={220}
                className="w-[220px] h-[220px] object-contain"
              />
            </div>

            <p className="text-xs text-slate-600 break-all bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
              {publicUrl}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="cm-btn-secondary !text-xs"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="cm-btn-outline !text-xs"
              >
                <Printer size={14} />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
