'use client';

import React, { useState } from 'react';
import { Upload } from 'lucide-react';

export interface ImportedFixtureRow {
  team1: string;
  team2: string;
  venue: string;
  date: string;
}

interface BulkFixtureImporterProps {
  onImport: (rows: ImportedFixtureRow[]) => void;
}

export default function BulkFixtureImporter({ onImport }: BulkFixtureImporterProps) {
  const [csvText, setCsvText] = useState(
    'Sarotiya Super Kings, Mahagama Royals, Gandhi Maidan, 2026-12-10 09:30\nGodda Warriors, Pathargama Lions, Mahagama Ground, 2026-12-10 13:30'
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleImport = () => {
    const lines = csvText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: ImportedFixtureRow[] = [];
    for (const line of lines) {
      const [team1, team2, venue, date] = line.split(',').map((p) => p.trim());
      if (team1 && team2) {
        parsed.push({
          team1,
          team2,
          venue: venue || 'Main Ground',
          date: date || 'TBD',
        });
      }
    }
    if (parsed.length === 0) {
      setStatusMsg('⚠️ Valid CSV rows paste karein (Format: Team A, Team B, Venue, Date)');
      return;
    }
    onImport(parsed);
    setStatusMsg(`✅ ${parsed.length} fixtures successfully imported into schedule!`);
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-black text-[#102D24] flex items-center gap-2">
            <Upload size={16} className="text-[#16A36A]" />
            <span>Bulk Fixture CSV Importer (16/32 Team Leagues)</span>
          </h3>
          <p className="text-[11px] text-slate-500">
            Format per line: <code>Team A, Team B, Venue, Date &amp; Time</code>
          </p>
        </div>
        <button
          type="button"
          onClick={handleImport}
          className="px-4 py-2 rounded-xl bg-[#16A36A] text-white font-black text-xs cursor-pointer"
        >
          Import Fixtures
        </button>
      </div>
      <textarea
        rows={3}
        value={csvText}
        onChange={(e) => setCsvText(e.target.value)}
        className="w-full rounded-xl border border-slate-200 p-3 text-xs font-mono bg-[#F4F7F5]"
      />
      {statusMsg && (
        <div className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
          {statusMsg}
        </div>
      )}
    </div>
  );
}
