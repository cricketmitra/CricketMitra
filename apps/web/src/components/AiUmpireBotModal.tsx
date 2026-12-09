'use client';

import React, { useState } from 'react';
import { Shield, Sparkles, Send, X, HelpCircle, BookOpen, CheckCircle2 } from 'lucide-react';
import { resolveUmpireQuery } from '../lib/cricketAiService';

export interface AiUmpireBotModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AiUmpireBotModal({ isOpen, onClose }: AiUmpireBotModalProps) {
  const [inputText, setInputText] = useState('');
  const [activeResult, setActiveResult] = useState(() =>
    resolveUmpireQuery('Bowler limits in 10-over tennis match')
  );

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const quickQuestions = [
    'How many overs can 1 bowler bowl in 10-over match?',
    'What is the Box boundary wall rule for village schools?',
    'What happens on a Free Hit after a no-ball?',
    'How is a Super Over conducted in a tie match?',
    'Is Mankad / non-striker run out legal or unfair play?',
  ];

  const handleSelectQuestion = (q: string) => {
    setInputText(q);
    setActiveResult(resolveUmpireQuery(q));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    setActiveResult(resolveUmpireQuery(inputText));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-xl bg-slate-900 border border-emerald-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto text-white">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                <span>Umpire Mitra AI</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Instant Dispute Resolver
                </span>
              </h3>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Quick chips */}
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
              Common Match Disputes & Quick Clarifications:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {quickQuestions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectQuestion(q)}
                  className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 hover:text-white transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Active AI Rule Resolution Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border border-emerald-500/30 shadow-lg space-y-3">
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-bold">
              <BookOpen className="w-4 h-4" />
              <span>{activeResult.ruleTitle}</span>
            </div>

            <div className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
              {activeResult.decisionText}
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
              <span className="flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="w-3 h-3" /> Official Authority:
              </span>
              <span className="font-mono text-slate-300">{activeResult.referenceRule}</span>
            </div>
          </div>

          {/* Custom Query Input */}
          <form onSubmit={handleSubmit} className="flex gap-2 pt-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask any rule dispute (e.g. bowler limit in rain match)..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask AI</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
