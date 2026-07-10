import { describe, expect, it } from 'vitest';
import { SPECIES, computeStage, pickSpecies } from '../../src/engine/evolution.js';
import type { PetState } from '../../src/state/types.js';

const BORN = 1_000_000_000_000;
const at = (days: number) => () => BORN + days * 24 * 60 * 60 * 1000;
type Lifetime = PetState['lifetime'];
const life = (checkIns: number, bestCoverage = 0, longestGreenStreak = 0): Lifetime => ({
  checkIns,
  bestCoverage,
  longestGreenStreak,
});

describe('computeStage lifecycle', () => {
  it('egg → baby at exactly 3 check-ins', () => {
    expect(computeStage(life(2), BORN, at(0))).toBe('egg');
    expect(computeStage(life(3), BORN, at(0))).toBe('baby');
  });

  it('baby → kid at 20 check-ins AND coverage ≥ 50', () => {
    expect(computeStage(life(20, 49), BORN, at(0))).toBe('baby'); // coverage gate
    expect(computeStage(life(19, 90), BORN, at(0))).toBe('baby'); // checkIn gate
    expect(computeStage(life(20, 50), BORN, at(0))).toBe('kid');
  });

  it('kid → adult at 100 check-ins AND green streak ≥ 10', () => {
    expect(computeStage(life(100, 80, 9), BORN, at(0))).toBe('kid'); // streak gate
    expect(computeStage(life(99, 80, 20), BORN, at(0))).toBe('kid'); // checkIn gate
    expect(computeStage(life(100, 80, 10), BORN, at(0))).toBe('adult');
  });

  it('→ elder at age ≥ 365 days', () => {
    expect(computeStage(life(100, 80, 10), BORN, at(364))).toBe('adult');
    expect(computeStage(life(100, 80, 10), BORN, at(365))).toBe('elder');
  });

  it('does not regress: once adult, poor vitals do not matter (stage is lifetime-based)', () => {
    // adult reached; a later check with the same monotonic lifetime is still adult.
    expect(computeStage(life(150, 80, 12), BORN, at(30))).toBe('adult');
  });
});

describe('pickSpecies determinism', () => {
  it('same key → same species across 100 calls', () => {
    const first = pickSpecies('git@github.com:dvd90/gitgotchi.git');
    for (let i = 0; i < 100; i++) {
      expect(pickSpecies('git@github.com:dvd90/gitgotchi.git')).toBe(first);
    }
  });

  it('always returns a known species', () => {
    for (const key of ['/a', '/b/c', 'https://x/y', '']) {
      expect(SPECIES).toContain(pickSpecies(key));
    }
  });
});
