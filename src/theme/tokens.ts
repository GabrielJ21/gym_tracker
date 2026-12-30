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
  amethyst: {
    id: 'amethyst',
    name: 'Amethyst OLED',
    subtitle: 'True black & vibrant violet',
    isDark: true,
    statusBarStyle: 'light',
    tokens: {
      bg: '#000000',
      surface: '#0B0A0F',
      surfaceElevated: '#14121A',
      surfacePressed: '#1E1B28',
      border: '#242031',
      textPrimary: '#F7F5FF',
      textSecondary: '#A39BB5',
      textMuted: '#68607B',
      accent: '#A855F7',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(168, 85, 247, 0.18)',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      supersetPalette: ['#A855F7', '#EC4899', '#38BDF8', '#2DD4BF'],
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
    subtitle: 'Cool alabaster & forest emerald',
    isDark: false,
    statusBarStyle: 'dark',
    tokens: {
      bg: '#F3F6F4',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      surfacePressed: '#E6ECE8',
      border: '#DCE5DF',
      textPrimary: '#101714',
      textSecondary: '#4E5D55',
      textMuted: '#83938A',
      accent: '#059669',
      accentText: '#FFFFFF',
      accentSoft: 'rgba(5, 150, 105, 0.12)',
      success: '#059669',
      warning: '#D97706',
      danger: '#DC2626',
      supersetPalette: ['#059669', '#0284C7', '#7C3AED', '#D97706'],
    },
  },
};

export const THEME_LIST: readonly AppTheme[] = [
  THEMES.volta,
  THEMES.ember,
  THEMES.cobalt,
  THEMES.amethyst,
  THEMES.chalk,
  THEMES.matcha,
] as const;
