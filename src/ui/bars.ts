import type { VitalStats } from '../state/types.js';

export const BAR_WIDTH = 10;

/** Filled cell count for a 0–100 value (half rounds up: 5 → 1). */
export function barCells(value: number): number {
  return Math.max(0, Math.min(BAR_WIDTH, Math.round(value / (100 / BAR_WIDTH))));
}

export function barString(value: number): string {
  const filled = barCells(value);
  return '█'.repeat(filled) + '░'.repeat(BAR_WIDTH - filled);
}

export type BarColor = 'green' | 'yellow' | 'red';
export function barColor(value: number): BarColor {
  if (value >= 70) return 'green';
  if (value >= 30) return 'yellow';
  return 'red';
}

export const VITAL_ROWS: Array<{ key: keyof VitalStats; label: string }> = [
  { key: 'health', label: 'health' },
  { key: 'hunger', label: 'hunger' },
  { key: 'hygiene', label: 'hygiene' },
  { key: 'social', label: 'social' },
];
