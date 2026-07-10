import { describe, expect, it } from 'vitest';
import { computeMood } from '../../src/engine/mood.js';
import { FLAVOR } from '../../src/engine/flavor.js';
import type { Mood, VitalStats } from '../../src/state/types.js';

const v = (health: number, hunger: number, hygiene: number, social: number): VitalStats => ({
  health,
  hunger,
  hygiene,
  social,
});

const moodOf = (vitals: VitalStats) => computeMood(vitals, 0).mood;

describe('computeMood buckets', () => {
  it('all ≥ 85 → thriving; 84 breaks it', () => {
    expect(moodOf(v(85, 85, 85, 85))).toBe('thriving');
    expect(moodOf(v(84, 90, 90, 90))).not.toBe('thriving');
  });

  it('all ≥ 70 (but not all ≥ 85) → content; 69 breaks it', () => {
    expect(moodOf(v(70, 70, 70, 70))).toBe('content');
    expect(moodOf(v(69, 90, 90, 90))).not.toBe('content');
  });

  it('any ≤ 15 → critical; 16 is not critical', () => {
    expect(moodOf(v(15, 90, 90, 90))).toBe('critical');
    expect(moodOf(v(16, 40, 90, 90))).not.toBe('critical');
  });

  it('the lowest vital picks the bucket', () => {
    expect(moodOf(v(90, 30, 90, 90))).toBe('hungry');
    expect(moodOf(v(90, 90, 30, 90))).toBe('grubby');
    expect(moodOf(v(90, 90, 90, 30))).toBe('lonely');
    expect(moodOf(v(30, 90, 90, 90))).toBe('sick');
  });

  it('ties break by priority health > hunger > hygiene > social', () => {
    // all four tie at 40 → health wins → sick
    expect(moodOf(v(40, 40, 40, 40))).toBe('sick');
    // hunger vs hygiene tie (health high) → hunger wins → hungry
    expect(moodOf(v(90, 40, 40, 90))).toBe('hungry');
    // hygiene vs social tie → hygiene wins → grubby
    expect(moodOf(v(90, 90, 40, 40))).toBe('grubby');
  });
});

describe('computeMood flavor', () => {
  it('same seed → same line; different seeds can differ', () => {
    const vit = v(90, 30, 90, 90); // hungry, 3 lines
    expect(computeMood(vit, 7).flavor).toBe(computeMood(vit, 7).flavor);
    const picks = new Set([0, 1, 2].map((s) => computeMood(vit, s).flavor));
    expect(picks.size).toBeGreaterThan(1);
  });

  it('handles negative and huge seeds without crashing', () => {
    const vit = v(90, 30, 90, 90);
    expect(FLAVOR.hungry).toContain(computeMood(vit, -13).flavor);
    expect(FLAVOR.hungry).toContain(computeMood(vit, 1e15).flavor);
  });

  it('every mood has ≥ 3 flavor lines', () => {
    for (const mood of Object.keys(FLAVOR) as Mood[]) {
      expect(FLAVOR[mood].length).toBeGreaterThanOrEqual(3);
    }
  });
});
