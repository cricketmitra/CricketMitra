'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, ThemeModePreference } from '../lib/themeContext';

const LABELS: Record<ThemeModePreference, string> = {
  system: 'System theme',
  light: 'Light theme',
  dark: 'Dark theme',
};

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { mode, resolvedTheme, setMode } = useTheme();
  const Icon = mode === 'system' ? Monitor : mode === 'dark' || resolvedTheme === 'dark' ? Moon : Sun;
  const next: ThemeModePreference = mode === 'system' ? 'light' : mode === 'light' ? 'dark' : 'system';

  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      aria-label={`${LABELS[mode]}. Switch to ${LABELS[next].toLowerCase()}`}
      title={`${LABELS[mode]} (click for ${LABELS[next].toLowerCase()})`}
      className={`inline-flex items-center justify-center gap-1.5 min-w-9 h-9 px-2.5 rounded-xl border border-white/20 bg-white/10 text-emerald-50 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)] transition-colors ${className}`}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
      <span className="hidden xl:inline text-[11px] font-bold capitalize">{mode}</span>
    </button>
  );
}
