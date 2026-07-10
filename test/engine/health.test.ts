import { describe, expect, it } from 'vitest';
import { computeVitals } from '../../src/engine/health.js';
import type { RepoSignals } from '../../src/collectors/types.js';

interface Row {
  n: number;
  label: string;
  mins: number;
  markers: [number, number, number]; // todo, fixme, hack
  stale: number;
  ahead: number;
  coverage: number | null;
  ci: { lastRun: 'success' | 'failure' | 'cancelled'; failStreak: number } | null;
  expect: { hunger: number; hygiene: number; social: number; health: number };
}

const signalsFor = (r: Row): RepoSignals => ({
  timestamp: 0,
  git: {
    minutesSinceLastCommit: r.mins,
    dirtyFileCount: 0,
    localBranchCount: 1,
    staleBranchCount: r.stale,
    aheadBehind: { ahead: r.ahead, behind: 0 },
  },
  todos: { todo: r.markers[0], fixme: r.markers[1], hack: r.markers[2] },
  coverage: r.coverage === null ? null : { linePct: r.coverage, source: 'summary' },
  ci: r.ci,
});

// Reconciled against the M2 formulas. Two deviations from the printed doc table,
// both permitted by its "recompute expected values" note:
//   #3  hunger floors to 99 (< 100); its health rounds to 100.
//   #14 social = 100 − 15·5 − 10 = 15 (the doc's 0 was a miscalculation).
const rows: Row[] = [
  {
    n: 1,
    label: 'pristine',
    mins: 10,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: null,
    ci: null,
    expect: { hunger: 100, hygiene: 100, social: 100, health: 100 },
  },
  {
    n: 2,
    label: 'exactly 2h',
    mins: 120,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: null,
    ci: null,
    expect: { hunger: 100, hygiene: 100, social: 100, health: 100 },
  },
  {
    n: 3,
    label: '2h + 1min',
    mins: 121,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: null,
    ci: null,
    expect: { hunger: 99, hygiene: 100, social: 100, health: 100 },
  },
  {
    n: 4,
    label: 'exactly 7d',
    mins: 10080,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: null,
    ci: null,
    expect: { hunger: 0, hygiene: 100, social: 100, health: 67 },
  },
  {
    n: 5,
    label: 'beyond 7d clamps',
    mins: 20000,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: null,
    ci: null,
    expect: { hunger: 0, hygiene: 100, social: 100, health: 67 },
  },
  {
    n: 6,
    label: 'grubby',
    mins: 30,
    markers: [10, 4, 2],
    stale: 0,
    ahead: 0,
    coverage: null,
    ci: null,
    expect: { hunger: 100, hygiene: 44, social: 100, health: 81 },
  },
  {
    n: 7,
    label: 'hygiene floors',
    mins: 30,
    markers: [60, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: null,
    ci: null,
    expect: { hunger: 100, hygiene: 0, social: 100, health: 67 },
  },
  {
    n: 8,
    label: 'lonely',
    mins: 30,
    markers: [0, 0, 0],
    stale: 3,
    ahead: 5,
    coverage: null,
    ci: null,
    expect: { hunger: 100, hygiene: 100, social: 45, health: 82 },
  },
  {
    n: 9,
    label: 'social floors',
    mins: 30,
    markers: [0, 0, 0],
    stale: 7,
    ahead: 1,
    coverage: null,
    ci: null,
    expect: { hunger: 100, hygiene: 100, social: 0, health: 67 },
  },
  {
    n: 10,
    label: 'great cov, green',
    mins: 30,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: 90,
    ci: { lastRun: 'success', failStreak: 0 },
    expect: { hunger: 100, hygiene: 100, social: 100, health: 97 },
  },
  {
    n: 11,
    label: '0% cov vs null',
    mins: 30,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: 0,
    ci: { lastRun: 'success', failStreak: 0 },
    expect: { hunger: 100, hygiene: 100, social: 100, health: 70 },
  },
  {
    n: 12,
    label: 'CI failing once',
    mins: 30,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: 80,
    ci: { lastRun: 'failure', failStreak: 1 },
    expect: { hunger: 100, hygiene: 100, social: 100, health: 54 },
  },
  {
    n: 13,
    label: 'streak caps at 3',
    mins: 30,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: 80,
    ci: { lastRun: 'failure', failStreak: 9 },
    expect: { hunger: 100, hygiene: 100, social: 100, health: 4 },
  },
  {
    n: 14,
    label: 'everything terrible',
    mins: 20000,
    markers: [20, 10, 5],
    stale: 5,
    ahead: 3,
    coverage: 10,
    ci: { lastRun: 'failure', failStreak: 3 },
    expect: { hunger: 0, hygiene: 0, social: 15, health: 0 },
  },
  {
    n: 15,
    label: 'coverage w/o CI',
    mins: 30,
    markers: [0, 0, 0],
    stale: 0,
    ahead: 0,
    coverage: 50,
    ci: null,
    expect: { hunger: 100, hygiene: 100, social: 100, health: 85 },
  },
];

describe('computeVitals fixture table', () => {
  it.each(rows.map((r) => [r.n, r.label, r] as const))('#%i %s', (_n, _label, row) => {
    expect(computeVitals(signalsFor(row))).toEqual(row.expect);
  });

  it('#3 boundary: hunger drops below 100 one minute past 2h', () => {
    expect(computeVitals(signalsFor(rows[2]!)).hunger).toBeLessThan(100);
  });

  it('0% coverage and null coverage produce different health', () => {
    const zero = computeVitals(signalsFor(rows[10]!)).health; // 70
    const nul = computeVitals(signalsFor(rows[0]!)).health; // 100 (mean)
    expect(zero).not.toBe(nul);
  });

  it('null aheadBehind applies no unpushed-work penalty', () => {
    const s = signalsFor({ ...rows[0]!, stale: 2 });
    s.git.aheadBehind = null;
    // 100 − 15·2 − 0 = 70
    expect(computeVitals(s).social).toBe(70);
  });

  it('health with coverage null but CI present penalizes from base 70', () => {
    const s = signalsFor({
      ...rows[0]!,
      ci: { lastRun: 'failure', failStreak: 2 },
    });
    // 70 − 25·2 − 15 (failure) = 5
    expect(computeVitals(s).health).toBe(5);
  });
});
