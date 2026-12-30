import { DEFAULT_APP_SETTINGS } from '../../constants/config';
import { THEMES } from '../../theme/tokens';
import type { AppSettings, ThemeId, WeightUnit } from '../../types/models';
import { getDatabase } from '../database';
import { nowIso, safeJsonParse } from './base';

interface SettingRow {
  key: string;
  value: string;
}

function resolveThemeId(val: string): ThemeId {
  if (val === 'amethyst') {
    return 'crimson';
  }
  if (Object.prototype.hasOwnProperty.call(THEMES, val)) {
    return val as ThemeId;
  }
  return DEFAULT_APP_SETTINGS.active_theme;
}

function isValidWeightUnit(val: string): val is WeightUnit {
  return val === 'kg' || val === 'lb';
}

export const settingsRepo = {
  async getSettings(): Promise<AppSettings> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<SettingRow>('SELECT key, value FROM app_settings');
    const map = new Map<string, string>();
    for (const row of rows) {
      map.set(row.key, row.value);
    }

    const rawTheme = map.get('active_theme') ?? DEFAULT_APP_SETTINGS.active_theme;
    const rawUnit = map.get('weight_unit') ?? DEFAULT_APP_SETTINGS.weight_unit;
    const barWeight = Number(map.get('default_bar_weight_kg'));
    const defaultRest = Number(map.get('default_rest_seconds'));

    const resolvedTheme = resolveThemeId(rawTheme);
    if (rawTheme === 'amethyst') {
      // Persist migrated theme ID silently so future reads are canonical
      db.runAsync(
        `UPDATE app_settings SET value = ?, updated_at = ? WHERE key = 'active_theme'`,
        [resolvedTheme, nowIso()]
      ).catch(() => {});
    }

    return {
      active_theme: resolvedTheme,
      weight_unit: isValidWeightUnit(rawUnit) ? rawUnit : DEFAULT_APP_SETTINGS.weight_unit,
      show_rir_column: safeJsonParse<boolean>(
        map.get('show_rir_column'),
        DEFAULT_APP_SETTINGS.show_rir_column
      ),
      default_bar_weight_kg:
        Number.isFinite(barWeight) && barWeight >= 0
          ? barWeight
          : DEFAULT_APP_SETTINGS.default_bar_weight_kg,
      available_plates_kg: safeJsonParse<number[]>(
        map.get('available_plates_kg'),
        DEFAULT_APP_SETTINGS.available_plates_kg
      ),
      default_rest_seconds:
        Number.isFinite(defaultRest) && defaultRest >= 0
          ? defaultRest
          : DEFAULT_APP_SETTINGS.default_rest_seconds,
      timer_sound_enabled: safeJsonParse<boolean>(
        map.get('timer_sound_enabled'),
        DEFAULT_APP_SETTINGS.timer_sound_enabled
      ),
      timer_haptics_enabled: safeJsonParse<boolean>(
        map.get('timer_haptics_enabled'),
        DEFAULT_APP_SETTINGS.timer_haptics_enabled
      ),
    };
  },

  async setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void> {
    const db = await getDatabase();
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    await db.runAsync(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, serialized, nowIso()]
    );
  },

  async updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.withTransactionAsync(async () => {
      for (const [key, val] of Object.entries(partial)) {
        if (val === undefined) continue;
        const serialized = typeof val === 'string' ? val : JSON.stringify(val);
        await db.runAsync(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
          [key, serialized, ts]
        );
      }
    });
    return this.getSettings();
  },
};
