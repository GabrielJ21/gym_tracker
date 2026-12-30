import type { AppSettings, Equipment, MuscleGroup, ThemeId, WeightUnit } from '../types/models';

export const APP_CONFIG = {
  APP_NAME: 'IronPulse',
  APP_TAGLINE: 'Zero-Friction Strength Tracker',
  VERSION: '1.0.0',
  DB_NAME: 'ironpulse.db',
  DEFAULT_UNIT: 'kg' as WeightUnit,
  DEFAULT_THEME: 'volta' as ThemeId,
  KG_TO_LB: 2.2046226218,
  LB_TO_KG: 0.45359237,
} as const;

export const MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Biceps',
  'Triceps',
  'Forearms',
  'Core',
  'Full Body',
] as const;

export const EQUIPMENT_TYPES: readonly Equipment[] = [
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
  'EZ Bar',
  'Kettlebell',
  'Other',
] as const;

export const DEFAULT_PLATES_KG: number[] = [25, 20, 15, 10, 5, 2.5, 1.25];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  active_theme: APP_CONFIG.DEFAULT_THEME,
  weight_unit: APP_CONFIG.DEFAULT_UNIT,
  show_rir_column: false,
  default_bar_weight_kg: 20,
  available_plates_kg: DEFAULT_PLATES_KG,
  default_rest_seconds: 90,
  timer_sound_enabled: true,
  timer_haptics_enabled: true,
};

export const ROUTINE_ACCENT_SWATCHES: readonly string[] = [
  '#C8FF2E',
  '#FF6B2C',
  '#38BDF8',
  '#A855F7',
  '#10B981',
  '#F43F5E',
  '#F59E0B',
  '#6366F1',
] as const;
