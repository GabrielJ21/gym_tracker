import { APP_CONFIG } from '../constants/config';
import type { WeightUnit } from '../types/models';

export function kgToDisplay(weightKg: number, unit: WeightUnit): number {
  if (unit === 'kg') {
    return Math.round(weightKg * 100) / 100;
  }
  return Math.round(weightKg * APP_CONFIG.KG_TO_LB * 10) / 10;
}

export function displayToKg(displayWeight: number, unit: WeightUnit): number {
  if (unit === 'kg') {
    return displayWeight;
  }
  return Math.round(displayWeight * APP_CONFIG.LB_TO_KG * 1000) / 1000;
}

export function formatWeight(weightKg: number, unit: WeightUnit, includeUnit = true): string {
  const val = kgToDisplay(weightKg, unit);
  const formatted = Number.isInteger(val) ? String(val) : val.toFixed(val * 10 === Math.floor(val * 10) ? 1 : 2);
  return includeUnit ? `${formatted} ${unit}` : formatted;
}
