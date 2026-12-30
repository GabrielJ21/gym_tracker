import type { Equipment, WeightUnit } from '../types/models';
import { displayToKg, kgToDisplay } from './units';

export interface PlateCount {
  plateKg: number;
  count: number;
  color: string;
  textColor: string;
  heightRatio: number; // 0.45..1.0 for barbell diagram
}

export interface PlateCalculationResult {
  targetWeightKg: number;
  barWeightKg: number;
  achievableWeightKg: number;
  remainderKg: number;
  perSideKg: number;
  platesPerSide: PlateCount[];
  belowBarWeight: boolean;
}

/**
 * Competition-inspired plate color & height mapping for clear visual barbell rendering.
 */
export function getPlateVisualStyle(plateKg: number): {
  color: string;
  textColor: string;
  heightRatio: number;
} {
  if (plateKg >= 25) {
    return { color: '#EF233C', textColor: '#FFFFFF', heightRatio: 1.0 };
  }
  if (plateKg >= 20) {
    return { color: '#2563EB', textColor: '#FFFFFF', heightRatio: 0.94 };
  }
  if (plateKg >= 15) {
    return { color: '#EAB308', textColor: '#111315', heightRatio: 0.84 };
  }
  if (plateKg >= 10) {
    return { color: '#16A34A', textColor: '#FFFFFF', heightRatio: 0.74 };
  }
  if (plateKg >= 5) {
    return { color: '#F1F5F9', textColor: '#0F172A', heightRatio: 0.6 };
  }
  if (plateKg >= 2.5) {
    return { color: '#475569', textColor: '#FFFFFF', heightRatio: 0.5 };
  }
  return { color: '#94A3B8', textColor: '#0F172A', heightRatio: 0.42 };
}

export function calculatePlatesPerSide(
  targetWeightKg: number,
  barWeightKg: number,
  availablePlatesKg: number[]
): PlateCalculationResult {
  const safeTarget = Math.max(0, targetWeightKg);
  const safeBar = Math.max(0, barWeightKg);

  if (safeTarget < safeBar) {
    return {
      targetWeightKg: safeTarget,
      barWeightKg: safeBar,
      achievableWeightKg: safeBar,
      remainderKg: 0,
      perSideKg: 0,
      platesPerSide: [],
      belowBarWeight: true,
    };
  }

  const sortedDenoms = [...availablePlatesKg]
    .filter((p) => Number.isFinite(p) && p > 0)
    .sort((a, b) => b - a);

  let remainingSide = Math.round(((safeTarget - safeBar) / 2) * 1000) / 1000;
  const platesPerSide: PlateCount[] = [];

  for (const denom of sortedDenoms) {
    if (remainingSide + 1e-6 >= denom) {
      const count = Math.floor((remainingSide + 1e-6) / denom);
      if (count > 0) {
        const visual = getPlateVisualStyle(denom);
        platesPerSide.push({
          plateKg: denom,
          count,
          ...visual,
        });
        remainingSide = Math.max(0, Math.round((remainingSide - count * denom) * 1000) / 1000);
      }
    }
  }

  const loadedPerSide = platesPerSide.reduce((sum, p) => sum + p.plateKg * p.count, 0);
  const achievableWeightKg = Math.round((safeBar + loadedPerSide * 2) * 100) / 100;
  const remainderKg = Math.max(0, Math.round((safeTarget - achievableWeightKg) * 100) / 100);

  return {
    targetWeightKg: safeTarget,
    barWeightKg: safeBar,
    achievableWeightKg,
    remainderKg,
    perSideKg: Math.round(loadedPerSide * 100) / 100,
    platesPerSide,
    belowBarWeight: false,
  };
}

export interface GeneratedWarmupSet {
  weightKg: number;
  reps: number;
  label: string;
}

function roundToIncrement(value: number, increment: number): number {
  if (increment <= 0) return value;
  return Math.round(value / increment) * increment;
}

/**
 * Smart Warm-up Set Generator:
 * Generates progressive warm-up steps (Empty Bar x 8, 50% x 5, 70% x 3, 85% x 1)
 * rounded to nearest 2.5 kg (or 5 lb when in lb mode), deduplicating identical steps.
 */
export function generateWarmupSets(params: {
  workingWeightKg: number;
  barWeightKg: number;
  equipment: Equipment;
  unit: WeightUnit;
}): GeneratedWarmupSet[] {
  const { workingWeightKg, barWeightKg, equipment, unit } = params;
  if (workingWeightKg <= 0) return [];

  const usesBar = equipment === 'Barbell' || equipment === 'EZ Bar';
  const effectiveBarKg =
    usesBar ? (equipment === 'EZ Bar' ? Math.min(barWeightKg, 10) : barWeightKg) : 0;

  const roundWeightKg = (rawKg: number): number => {
    if (unit === 'kg') {
      return Math.max(effectiveBarKg, roundToIncrement(rawKg, 2.5));
    }
    const rawLb = kgToDisplay(rawKg, 'lb');
    const roundedLb = roundToIncrement(rawLb, 5);
    return Math.max(effectiveBarKg, displayToKg(roundedLb, 'lb'));
  };

  const candidates: GeneratedWarmupSet[] = [];

  if (usesBar && effectiveBarKg > 0 && workingWeightKg > effectiveBarKg + 2.4) {
    candidates.push({
      weightKg: effectiveBarKg,
      reps: 8,
      label: 'Empty Bar',
    });
  } else if (!usesBar && workingWeightKg >= 10) {
    candidates.push({
      weightKg: roundWeightKg(workingWeightKg * 0.4),
      reps: 8,
      label: '40%',
    });
  }

  const pctSteps: Array<{ pct: number; reps: number; label: string }> = [
    { pct: 0.5, reps: 5, label: '50%' },
    { pct: 0.7, reps: 3, label: '70%' },
    { pct: 0.85, reps: 1, label: '85%' },
  ];

  for (const step of pctSteps) {
    const w = roundWeightKg(workingWeightKg * step.pct);
    if (w > 0 && w < workingWeightKg - 1.2) {
      candidates.push({
        weightKg: w,
        reps: step.reps,
        label: step.label,
      });
    }
  }

  // Deduplicate steps that rounded to the same or lower weight than previous step
  const result: GeneratedWarmupSet[] = [];
  for (const c of candidates) {
    const prev = result[result.length - 1];
    if (!prev || c.weightKg > prev.weightKg + 0.5) {
      result.push(c);
    }
  }

  return result;
}
