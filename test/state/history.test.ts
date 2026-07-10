import { describe, expect, it } from 'vitest';
import { pushSnapshot } from '../../src/state/history.js';
import type { PetState, Snapshot } from '../../src/state/types.js';

const snap = (timestamp: number): Snapshot => ({
  timestamp,
  vitals: { health: 50, hunger: 50, hygiene: 50, social: 50 },
  mood: 'content',
});

const blank = (): PetState => ({
  schemaVersion: 1,
  name: 'Byte',
  species: 'blob',
  stage: 'egg',
  born: 0,
  vitals: { health: 70, hunger: 100, hygiene: 100, social: 100 },
  mood: 'content',
  lifetime: { checkIns: 0, bestCoverage: 0, longestGreenStreak: 0 },
  history: [],
});

describe('pushSnapshot ring buffer', () => {
  it('keeps the last 50, drops the oldest, preserves order', () => {
    let state = blank();
    for (let i = 0; i < 55; i++) state = pushSnapshot(state, snap(i));
    expect(state.history).toHaveLength(50);
    expect(state.history[0]!.timestamp).toBe(5); // first 5 dropped
    expect(state.history[49]!.timestamp).toBe(54);
  });

  it('does not mutate the input state', () => {
    const state = blank();
    pushSnapshot(state, snap(1));
    expect(state.history).toHaveLength(0);
  });
});
