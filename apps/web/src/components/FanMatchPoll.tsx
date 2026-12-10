'use client';

import React, { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

interface FanMatchPollProps {
  matchId: string;
  teamA: string;
  teamB: string;
}

export default function FanMatchPoll({ matchId, teamA, teamB }: FanMatchPollProps) {
  const [votesA, setVotesA] = useState(0);
  const [votesB, setVotesB] = useState(0);
  const [userVote, setUserVote] = useState<'A' | 'B' | null>(null);

  useEffect(() => {
    try {
      const savedChoice = localStorage.getItem(`cm_poll_vote_${matchId}`);
      if (savedChoice === 'A' || savedChoice === 'B') {
        setUserVote(savedChoice);
      }
    } catch {}

    if (isSupabaseConfigured && supabase) {
      supabase
        .from('platform_settings')
        .select('value')
        .eq('key', `match_poll_${matchId}`)
        .limit(1)
        .single()
        .then(({ data }) => {
          const val = (data as { value?: { a?: number; b?: number } } | null)?.value;
          if (val) {
            setVotesA(Number(val.a || 0));
            setVotesB(Number(val.b || 0));
          }
        });
    }
  }, [matchId]);

  const handleVote = async (choice: 'A' | 'B') => {
    if (userVote) return;
    const nextA = choice === 'A' ? votesA + 1 : votesA;
    const nextB = choice === 'B' ? votesB + 1 : votesB;
    setVotesA(nextA);
    setVotesB(nextB);
    setUserVote(choice);
    try {
      localStorage.setItem(`cm_poll_vote_${matchId}`, choice);
    } catch {}

    if (isSupabaseConfigured && supabase) {
      await supabase.from('platform_settings').upsert({
        key: `match_poll_${matchId}`,
        value: { a: nextA, b: nextB, updated_at: new Date().toISOString() },
      });
    }
  };

  const total = votesA + votesB;
  const pctA = total > 0 ? Math.round((votesA / total) * 100) : 50;
  const pctB = total > 0 ? 100 - pctA : 50;

  return (
    <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-black text-[#102D24] uppercase tracking-wider">
          <Flame size={15} className="text-amber-500" />
          <span>Fan Prediction: Who Will Win Today?</span>
        </div>
        <span className="text-[11px] font-bold text-slate-400">{total} votes</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={userVote !== null}
          onClick={() => handleVote('A')}
          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
            userVote === 'A'
              ? 'bg-emerald-50 border-[#16A36A] ring-2 ring-[#16A36A]/20'
              : 'bg-slate-50 border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-black text-[#102D24]">
            <span>{teamA}</span>
            <span>{pctA}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-[#16A36A] rounded-full transition-all" style={{ width: `${pctA}%` }} />
          </div>
        </button>

        <button
          type="button"
          disabled={userVote !== null}
          onClick={() => handleVote('B')}
          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
            userVote === 'B'
              ? 'bg-amber-50 border-[#F4B942] ring-2 ring-[#F4B942]/30'
              : 'bg-slate-50 border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-black text-[#102D24]">
            <span>{teamB}</span>
            <span>{pctB}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-[#F4B942] rounded-full transition-all" style={{ width: `${pctB}%` }} />
          </div>
        </button>
      </div>
    </div>
  );
}
