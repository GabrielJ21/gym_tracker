import type { ThemeId } from '../types/models';

export interface ThemeTokens {
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfacePressed: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  success: string;
  warning: string;
  danger: string;
  supersetPalette: [string, string, string, string];
}

export interface AppTheme {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  statusBarStyle: 'light' | 'dark';
  tokens: ThemeTokens;
}

export const THEMES: Record<ThemeId, AppTheme> = {
  volta: {
    id: 'volta',
    name: 'Volta',
    subtitle: 'Deep graphite & electric lime',
    isDark: true,
    statusBarStyle: 'light',
    tokens: {
      bg: '#0E1013',
      surface: '#14171D',
      surfaceElevated: '#181C22',
      surfacePressed: '#212730',
      border: '#252B35',
      textPrimary: '#F4F6F9',
      textSecondary: '#9BA3B0',
      textMuted: '#636B78',
      accent: '#C8FF2E',
      accentText: '#0B0E05',
      accentSoft: 'rgba(200, 255, 46, 0.14)',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      supersetPalette: ['#C8FF2E', '#38BDF8', '#FB7185', '#A78BFA'],
    },
  },
  ember: {
    id: 'ember',
    name: 'Ember',
    subtitle: 'Warm charcoal & forged amber',
    isDark: true,
    statusBarStyle: 'light',
    tokens: {
      bg: '#12100E',
      surface: '#181512',
      surfaceElevated: '#1E1916',
      surfacePressed: '#29221E',
      border: '#2E2621',
      textPrimary: '#F8F4F0',
      textSecondary: '#B3A69C',
      textMuted: '#786D65',
      accent: '#FF6B2C',
      accentText: '#140802',
      accentSoft: 'rgba(255, 107, 44, 0.16)',
      success: '#22C55E',
      warning: '#FBBF24',
      danger: '#F87171',
      supersetPalette: ['#FF6B2C', '#FBBF24', '#38BDF8', '#F472B6'],
    },
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt',
    subtitle: 'Midnight navy & electric cyan',
    isDark: true,
    statusBarStyle: 'light',
    tokens: {
      bg: '#0B111E',
      surface: '#101829',
      surfaceElevated: '#141E33',
      surfacePressed: '#1C2944',
      border: '#21304E',
      textPrimary: '#F1F5F9',
      textSecondary: '#94A3B8',
      textMuted: '#5B6B82',
      accent: '#38BDF8',
      accentText: '#05131F',
      accentSoft: 'rgba(56, 189, 248, 0.15)',
      success: '#34D399',
      warning: '#FBBF24',
      danger: '#F87171',
      supersetPalette: ['#38BDF8', '#818CF8', '#34D399', '#FB923C'],
    },
  },
  crimson: {
    id: 'crimson',
    name: 'Crimson OLED',
    subtitle: 'True black & crimson red',
    isDark: true,
    statusBarStyle: 'light',
    tokens: {
      bg: '#000000',
      surface: '#151012',
      surfaceElevated: '#1D1518',
      surfacePressed: '#281C20',
      border: '#2E2025',
      textPrimary: '#FAF5F6',
      textSecondary: '#B3A1A5',
      textMuted: '#756368',
      accent: '#EF233C',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(239, 35, 60, 0.16)',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#FF4D6D',
      supersetPalette: ['#EF233C', '#F59E0B', '#38BDF8', '#10B981'],
    },
  },
  chalk: {
    id: 'chalk',
    name: 'Chalk',
    subtitle: 'Warm off-white & cobalt ink',
    isDark: false,
    statusBarStyle: 'dark',
    tokens: {
      bg: '#F6F5F2',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      surfacePressed: '#ECEAE4',
      border: '#E4E2DC',
      textPrimary: '#111315',
      textSecondary: '#575C66',
      textMuted: '#8B909A',
      accent: '#2563EB',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(37, 99, 235, 0.11)',
      success: '#16A34A',
      warning: '#D97706',
      danger: '#DC2626',
      supersetPalette: ['#2563EB', '#7C3AED', '#EA580C', '#0891B2'],
    },
  },
  matcha: {
    id: 'matcha',
    name: 'Matcha',
    subtitle: 'Warm pastel matcha & cream',
    isDark: false,
    statusBarStyle: 'dark',
    tokens: {
      bg: '#F6F7F1',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      surfacePressed: '#EDF1E4',
      border: '#E2E6D8',
      textPrimary: '#17200D',
      textSecondary: '#536044',
      textMuted: '#849176',
      accent: '#88AD46',
      accentText: '#17200D',
      accentSoft: '#E7F0D5',
      success: '#4D8B31',
      warning: '#C87D16',
      danger: '#D63B3B',
      supersetPalette: ['#88AD46', '#2563EB', '#D97706', '#7C3AED'],
    },
  },
};

export const THEME_LIST: readonly AppTheme[] = [
  THEMES.volta,
  THEMES.ember,
  THEMES.cobalt,
  THEMES.crimson,
  THEMES.chalk,
  THEMES.matcha,
] as const;
