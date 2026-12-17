'use client';

import React, { createContext, useCallback, useContext, useMemo } from 'react';

/**
 * Public website is intentionally Light Mode only. The public read-only site
 * no longer follows OS dark mode or exposes a theme toggle; Android keeps its
 * independent Light/Dark/System preference.
 */
export type ThemeModePreference = 'light';
export type ResolvedTheme = 'light';

export const THEME_STORAGE_KEY = 'cm_theme_mode';

interface ThemeContextValue {
  mode: ThemeModePreference;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeModePreference) => void;
  cycleMode: () => void;
}

const LIGHT_VALUE: ThemeContextValue = {
  mode: 'light',
  resolvedTheme: 'light',
  setMode: () => {},
  cycleMode: () => {},
};

const ThemeContext = createContext<ThemeContextValue>(LIGHT_VALUE);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const setMode = useCallback((_next: ThemeModePreference) => {
    // Intentionally fixed to light mode on the public website.
  }, []);
  const cycleMode = useCallback(() => {}, []);
  const value = useMemo<ThemeContextValue>(
    () => ({ mode: 'light', resolvedTheme: 'light', setMode, cycleMode }),
    [setMode, cycleMode]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext) ?? LIGHT_VALUE;
}
