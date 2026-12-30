/**
 * Pure, NaN-safe SVG chart coordinate & axis helpers for IronPulse analytics.
 */

export interface ChartPlotBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SvgCoord {
  x: number;
  y: number;
}

export interface NiceYScale {
  yMin: number;
  yMax: number;
  ticks: [number, number, number]; // [top, mid, bottom]
}

export function roundSvg(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function computeNiceYScale(
  rawValues: number[],
  options?: { clampZeroFloor?: boolean }
): NiceYScale {
  const clampZero = options?.clampZeroFloor ?? true;
  const finite = rawValues.filter((v) => Number.isFinite(v));

  if (finite.length === 0) {
    return { yMin: 0, yMax: 10, ticks: [10, 5, 0] };
  }

  const minVal = Math.min(...finite);
  const maxVal = Math.max(...finite);
  const span = maxVal - minVal;

  let yMin: number;
  let yMax: number;

  if (span < 1e-6) {
    const pad = maxVal > 0 ? Math.max(0.5, Math.round(maxVal * 0.05 * 10) / 10) : 5;
    yMin = clampZero ? Math.max(0, minVal - pad) : minVal - pad;
    yMax = maxVal + pad;
    if (yMax - yMin < 1) {
      yMax = yMin + 2;
    }
  } else {
    const pad = Math.max(span * 0.16, 0.2);
    yMin = clampZero && minVal >= 0 ? Math.max(0, minVal - pad) : minVal - pad;
    yMax = maxVal + pad;
  }

  // Round bounds cleanly so axis labels look crisp
  if (yMax - yMin >= 20) {
    yMin = Math.floor(yMin);
    yMax = Math.ceil(yMax);
  } else {
    yMin = Math.floor(yMin * 10) / 10;
    yMax = Math.ceil(yMax * 10) / 10;
  }

  if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) {
    yMin = 0;
    yMax = 10;
  }

  const mid = Math.round(((yMin + yMax) / 2) * 10) / 10;
  return {
    yMin,
    yMax,
    ticks: [yMax, mid, yMin],
  };
}

export function mapSeriesToCoords(
  values: number[],
  yMin: number,
  yMax: number,
  box: ChartPlotBox
): SvgCoord[] {
  const safeWidth = Math.max(1, box.width);
  const safeHeight = Math.max(1, box.height);
  const count = values.length;
  const denom = yMax - yMin;

  return values.map((val, idx) => {
    const rawX =
      count <= 1
        ? box.left + safeWidth / 2
        : box.left + (idx / (count - 1)) * safeWidth;

    const safeVal = Number.isFinite(val) ? val : yMin;
    const ratio =
      !Number.isFinite(denom) || denom <= 1e-9
        ? 0.5
        : Math.max(0, Math.min(1, (safeVal - yMin) / denom));

    const rawY = box.top + safeHeight - ratio * safeHeight;

    return {
      x: roundSvg(rawX),
      y: roundSvg(rawY),
    };
  });
}

export function buildLinePath(coords: SvgCoord[]): string {
  if (coords.length < 2) return '';
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i++) {
    d += ` L ${coords[i].x} ${coords[i].y}`;
  }
  return d;
}

export function buildAreaPath(coords: SvgCoord[], baselineY: number): string {
  if (coords.length < 2) return '';
  const base = roundSvg(baselineY);
  const line = buildLinePath(coords);
  const last = coords[coords.length - 1];
  const first = coords[0];
  return `${line} L ${last.x} ${base} L ${first.x} ${base} Z`;
}

export function formatShortChartDate(dateStr: string): string {
  if (!dateStr) return '';
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (ymdMatch) {
    const y = Number(ymdMatch[1]);
    const m = Number(ymdMatch[2]);
    const d = Number(ymdMatch[3]);
    const dt = new Date(y, m - 1, d);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr.slice(0, 10);
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatAxisTick(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs >= 10000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  if (abs >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(Math.round(k * 10) / 10) ? Math.round(k) : k.toFixed(1)}k`;
  }
  if (Number.isInteger(value) || abs >= 100) {
    return String(Math.round(value));
  }
  return (Math.round(value * 10) / 10).toFixed(1).replace(/\.0$/, '');
}
