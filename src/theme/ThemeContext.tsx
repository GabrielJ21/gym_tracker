import * as SystemUI from 'expo-system-ui';
import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useSettingsStore } from '../store/useSettingsStore';
import type { ThemeId } from '../types/models';
import { THEMES, type AppTheme, type ThemeTokens } from './tokens';

interface ThemeContextValue {
  theme: AppTheme;
  tokens: ThemeTokens;
  themeId: ThemeId;
  isDark: boolean;
  setTheme: (themeId: ThemeId) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const themeId = useSettingsStore((s) => s.settings.active_theme);
  const setTheme = useSettingsStore((s) => s.setThemeId);

  const theme = THEMES[themeId] ?? THEMES.volta;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.tokens.bg).catch(() => {
      // Ignore on unsupported platforms
    });
  }, [theme.tokens.bg]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      tokens: theme.tokens,
      themeId: theme.id,
      isDark: theme.isDark,
      setTheme,
    }),
    [theme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
