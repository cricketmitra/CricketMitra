'use client';

import React, { useState } from 'react';
import { Coins, Megaphone, CheckCircle2 } from 'lucide-react';
import type { Match } from '../shared/types/index';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

interface MatchTossAndSponsorBarProps {
  match: Match;
}

export default function MatchTossAndSponsorBar({ match }: MatchTossAndSponsorBarProps) {
  const [tossWinnerId, setTossWinnerId] = useState<string | null>(match.toss_winner_team_id);
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl' | null>(match.toss_decision);
  const [coinResult, setCoinResult] = useState<'HEADS' | 'TAILS' | null>(null);
  const [flipping, setFlipping] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleFlipCoin = () => {
    setFlipping(true);
    setTimeout(() => {
      setCoinResult(Math.random() < 0.5 ? 'HEADS' : 'TAILS');
      setFlipping(false);
    }, 500);
  };

  const handleSaveToss = async (winnerId: string, decision: 'bat' | 'bowl') => {
    setSaving(true);
    setTossWinnerId(winnerId);
    setTossDecision(decision);
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase
          .from('matches')
          .update({
            toss_winner_team_id: winnerId,
            toss_decision: decision,
            updated_at: new Date().toISOString(),
          })
          .eq('id', match.id);
      } catch {
        // Ignore fallback
      }
    }
    setSaving(false);
  };

  const winnerName =
    tossWinnerId === match.team_a_id
      ? match.team_a_name
      : tossWinnerId === match.team_b_id
      ? match.team_b_name
      : null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Digital Coin Toss Card */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-black text-[#102D24] uppercase">
            <Coins size={16} className="text-[#F4B942]" />
            <span>Digital Match Toss</span>
          </div>
          {winnerName && tossDecision && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#16A36A] bg-emerald-50 px-2.5 py-0.5 rounded-full">
              <CheckCircle2 size={12} />
              <span>
                {winnerName} chose to {tossDecision.toUpperCase()}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleFlipCoin}
            disabled={flipping}
            className="px-3.5 py-2 rounded-xl bg-[#102D24] hover:bg-[#16A36A] text-white text-xs font-black transition-colors"
          >
            {flipping ? 'Flipping...' : coinResult ? `Coin: ${coinResult} (Flip Again)` : 'Flip Coin'}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveToss(match.team_a_id, 'bat')}
            className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#102D24] border border-emerald-200 text-[11px] font-bold"
          >
            {match.team_a_name} Bat
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveToss(match.team_b_id, 'bat')}
            className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#102D24] border border-amber-200 text-[11px] font-bold"
          >
            {match.team_b_name} Bat
          </button>
        </div>
      </div>

      {/* Local Ground Sponsor Banner */}
      <div className="bg-gradient-to-r from-[#102D24] to-[#0b1f19] text-white rounded-2xl p-4 border border-[#F4B942]/50 shadow-sm flex items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase text-[#F4B942]">
            <Megaphone size={12} />
            <span>Official Match Sponsor</span>
          </div>
          <div className="text-sm font-black">
            {match.tournament_name || 'Grassroots Premier League'} • Partner Spotlight
          </div>
          <div className="text-[11px] text-emerald-200">
            Powered by Local Sports &amp; CricketMitra Community
          </div>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-[#F4B942] text-[#102D24] text-xs font-black shrink-0">
          LIVE
        </div>
      </div>
    </div>
  );
}
