import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { DEFAULT_APP_SETTINGS } from '../constants/config';
import { settingsRepo } from '../db/repositories/settingsRepo';
import type { AppSettings, ThemeId, WeightUnit } from '../types/models';

interface SettingsState {
  settings: AppSettings;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  setThemeId: (themeId: ThemeId) => Promise<void>;
  setWeightUnit: (unit: WeightUnit) => Promise<void>;
  setShowRirColumn: (show: boolean) => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_APP_SETTINGS,
  isHydrated: false,

  hydrate: async () => {
    const loaded = await settingsRepo.getSettings();
    set({ settings: loaded, isHydrated: true });
  },

  setThemeId: async (themeId: ThemeId) => {
    const prev = get().settings;
    if (prev.active_theme === themeId) return;
    set({ settings: { ...prev, active_theme: themeId } });
    try {
      await Haptics.selectionAsync();
    } catch {
      // Ignore haptics errors on unsupported devices/web
    }
    await settingsRepo.setSetting('active_theme', themeId);
  },

  setWeightUnit: async (unit: WeightUnit) => {
    const prev = get().settings;
    if (prev.weight_unit === unit) return;
    set({ settings: { ...prev, weight_unit: unit } });
    try {
      await Haptics.selectionAsync();
    } catch {
      // Ignore
    }
    await settingsRepo.setSetting('weight_unit', unit);
  },

  setShowRirColumn: async (show: boolean) => {
    const prev = get().settings;
    set({ settings: { ...prev, show_rir_column: show } });
    try {
      await Haptics.selectionAsync();
    } catch {
      // Ignore
    }
    await settingsRepo.setSetting('show_rir_column', show);
  },

  updateSettings: async (partial: Partial<AppSettings>) => {
    const next = await settingsRepo.updateSettings(partial);
    set({ settings: next });
  },
}));
