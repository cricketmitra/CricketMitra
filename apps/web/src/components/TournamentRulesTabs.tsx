'use client';

import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

interface TournamentRulesTabsProps {
  englishRules: string[];
  hindiRules: string[];
  governance?: {
    lbw_rule?: string;
    free_hit_rule?: string;
    max_overs_per_bowler?: number;
    max_squad_size?: number;
    last_man_batting?: boolean;
    super_over_on_tie?: boolean;
    allow_team_reentry?: boolean;
    allow_multi_team_player?: boolean;
  };
}

export function TournamentRulesTabs({
  englishRules,
  hindiRules,
  governance,
}: TournamentRulesTabsProps) {
  const [activeTab, setActiveTab] = useState<'en' | 'hi'>('en');

  const defaultEn = [
    'No LBW rule applicable for tennis/tape-ball matches.',
    'Free hit applies on all front-foot and height no-balls.',
    'Maximum overs per bowler applies according to match length.',
    'Field umpire decision is final and binding on all teams.',
    'Teams abandoning a match midway forfeit the match (Walkover) and entry fee.',
  ];

  const defaultHi = [
    'टेनिस व टेप-बॉल मैचों में LBW आउट मान्य नहीं होगा।',
    'सभी फ्रंट-फुट व हाइट नो-बॉल पर अगली गेंद फ्री हिट रहेगी।',
    'प्रति गेंदबाज अधिकतम ओवर सीमा मैच के अनुसार लागू होगी।',
    'मैदान पर अंपायरों का निर्णय अंतिम एवं सर्वमान्य होगा।',
    'मैच बीच में छोड़ने वाली टीम को वॉकओवर (हार) माना जाएगा और एंट्री फीस जब्त होगी।',
  ];

  const displayRules =
    activeTab === 'en'
      ? englishRules.length > 0
        ? englishRules
        : defaultEn
      : hindiRules.length > 0
      ? hindiRules
      : defaultHi;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-xl font-black text-[#102D24] flex items-center gap-2">
            <ShieldCheck size={20} className="text-[#16A36A]" />
            <span>Official Tournament Rules</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Enforced rules configured by the Tournament Organizer. Breaking a rule triggers an explicit confirmation warning.
          </p>
        </div>

        {/* Separate English (Default) & Hindi Rules Tabs */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('en')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === 'en'
                ? 'bg-[#102D24] text-white shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            English Rules
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hi')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === 'hi'
                ? 'bg-[#16A36A] text-white shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hindi Rules
          </button>
        </div>
      </div>

      {/* Governance Rule Chips */}
      {governance && (
        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200">
            LBW: {governance.lbw_rule || 'No LBW'}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200">
            Free Hit: {governance.free_hit_rule || 'Yes'}
          </span>
          {governance.max_overs_per_bowler && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
              Max {governance.max_overs_per_bowler} Ov/Bowler
            </span>
          )}
          {governance.max_squad_size && (
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
              Max Squad: {governance.max_squad_size} Players
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
            Re-Entry: {governance.allow_team_reentry ? 'Allowed' : 'Strict Knockout'}
          </span>
        </div>
      )}

      <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
        {displayRules.map((rule, idx) => (
          <li key={idx} className="flex items-start gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
            <span className="font-black text-[#16A36A]">{idx + 1}.</span>
            <span>{rule.replace(/^\d+\.\s*/, '')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
