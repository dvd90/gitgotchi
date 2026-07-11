import { describe, expect, it } from 'vitest';
import { tick } from '../../src/core/tick.js';
import type { RepoSignals } from '../../src/collectors/types.js';
import type { PetState } from '../../src/state/types.js';

const born = 1_000_000_000_000;
const clock = () => born;

const baseState: PetState = {
  schemaVersion: 1,
  name: 'Byte',
  species: 'tabby',
  stage: 'baby',
  born,
  vitals: { health: 90, hunger: 90, hygiene: 90, social: 90 },
  mood: 'thriving',
  lifetime: { checkIns: 5, bestCoverage: 40, longestGreenStreak: 2 },
  history: [],
};

const healthy: RepoSignals = {
  timestamp: born,
  git: {
    minutesSinceLastCommit: 10,
    dirtyFileCount: 0,
    localBranchCount: 1,
    staleBranchCount: 0,
    aheadBehind: null,
  },
  todos: { todo: 0, fixme: 0, hack: 0 },
  coverage: { linePct: 90, source: 'summary' },
  ci: { lastRun: 'success', failStreak: 0 },
};

const ciFailing: RepoSignals = {
  ...healthy,
  // health = 70 + 30·0.5 − 25·1 − 15 = 45: low enough to be the sick vital,
  // but above the ≤15 "critical" floor.
  coverage: { linePct: 50, source: 'summary' },
  ci: { lastRun: 'failure', failStreak: 1 },
};

describe('tick', () => {
  it('healthy signals keep the pet out of the sick mood', () => {
    expect(tick(baseState, healthy, clock, 0).mood).not.toBe('sick');
  });

  it('CI going red between ticks flips the mood to sick', () => {
    const next = tick(baseState, ciFailing, clock, 0);
    expect(next.mood).toBe('sick');
  });

  it('advances lifetime: +1 check-in, best coverage, green streak on success', () => {
    const next = tick(baseState, healthy, clock, 0);
    expect(next.lifetime.checkIns).toBe(6);
    expect(next.lifetime.bestCoverage).toBe(90); // max(40, 90)
    expect(next.lifetime.longestGreenStreak).toBe(3); // +1 on green
  });

  it('a red run does not increment the green streak', () => {
    expect(tick(baseState, ciFailing, clock, 0).lifetime.longestGreenStreak).toBe(2);
  });

  it('records a snapshot each tick', () => {
    expect(tick(baseState, healthy, clock, 0).history).toHaveLength(1);
  });

  it('applies decay for long unattended gaps', () => {
    const away: RepoSignals = { ...healthy, timestamp: born + 3 * 24 * 60 * 60 * 1000 };
    // 3 days unattended → social decays 3·3 = 9 from its computed 100.
    expect(tick(baseState, away, clock, 0).vitals.social).toBe(91);
  });
});
