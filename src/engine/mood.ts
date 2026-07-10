import type { Mood, VitalStats } from '../state/types.js';
import { FLAVOR } from './flavor.js';

// Tie-break priority when two vitals share the lowest value: health > hunger > hygiene > social.
const BUCKETS: Array<{ key: keyof VitalStats; mood: Mood }> = [
  { key: 'health', mood: 'sick' },
  { key: 'hunger', mood: 'hungry' },
  { key: 'hygiene', mood: 'grubby' },
  { key: 'social', mood: 'lonely' },
];

/** Pick a mood from vitals and a deterministic flavor line from the seed. Pure. */
export function computeMood(vitals: VitalStats, seed: number): { mood: Mood; flavor: string } {
  const mood = bucket(vitals);
  const lines = FLAVOR[mood];
  const flavor = lines[flavorIndex(seed, lines.length)]!;
  return { mood, flavor };
}

function bucket(vitals: VitalStats): Mood {
  // Explicit list rather than Object.values so it's robust to field reordering.
  const values = BUCKETS.map((b) => vitals[b.key]);
  if (values.every((v) => v >= 85)) return 'thriving';
  if (values.every((v) => v >= 70)) return 'content';
  if (values.some((v) => v <= 15)) return 'critical';
  // Lowest vital picks the bucket; earlier BUCKETS entry wins ties (strict <).
  return BUCKETS.reduce((lowest, cur) => (vitals[cur.key] < vitals[lowest.key] ? cur : lowest))
    .mood;
}

function flavorIndex(seed: number, len: number): number {
  return ((Math.floor(seed) % len) + len) % len;
}
