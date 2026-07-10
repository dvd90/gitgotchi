import { describe, expect, it } from 'vitest';
import { computeVitals } from '../../src/engine/health.js';
import { computeMood } from '../../src/engine/mood.js';
import { applyDecay } from '../../src/engine/decay.js';
import { computeStage, pickSpecies } from '../../src/engine/evolution.js';
import type { RepoSignals } from '../../src/collectors/types.js';

// Fixture row #14 — "everything is terrible".
const signals: RepoSignals = {
  timestamp: 42,
  git: {
    minutesSinceLastCommit: 20000,
    dirtyFileCount: 9,
    localBranchCount: 6,
    staleBranchCount: 5,
    aheadBehind: { ahead: 3, behind: 1 },
  },
  todos: { todo: 20, fixme: 10, hack: 5 },
  coverage: { linePct: 10, source: 'lcov' },
  ci: { lastRun: 'failure', failStreak: 3 },
};

const born = 1_000_000_000_000;
const clock = () => born + 400 * 24 * 60 * 60 * 1000;
const seed = 12345;

function runEngine() {
  const vitals = applyDecay(computeVitals(signals), 72);
  const { mood, flavor } = computeMood(vitals, seed);
  const stage = computeStage(
    { checkIns: 130, bestCoverage: 60, longestGreenStreak: 11 },
    born,
    clock,
  );
  const species = pickSpecies('git@github.com:dvd90/gitgotchi.git');
  return { vitals, mood, flavor, stage, species };
}

describe('engine determinism', () => {
  it('two passes on identical input are byte-identical', () => {
    expect(JSON.stringify(runEngine())).toBe(JSON.stringify(runEngine()));
  });
});
