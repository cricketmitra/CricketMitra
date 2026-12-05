'use client';

import React from 'react';
import { Printer } from 'lucide-react';

export default function MatchPrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-3 py-1.5 rounded-xl border border-white/15 transition-colors cursor-pointer"
      title="Print or Save Scorecard as PDF"
    >
      <Printer size={14} />
      <span className="hidden sm:inline">PDF / Print</span>
    </button>
  );
}
