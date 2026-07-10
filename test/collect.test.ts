import { describe, expect, it } from 'vitest';
import { collectSignals, type Collectors } from '../src/collectors/index.js';
import type { RepoSignals } from '../src/collectors/types.js';

const gitSignals: RepoSignals['git'] = {
  minutesSinceLastCommit: 5,
  dirtyFileCount: 1,
  localBranchCount: 2,
  staleBranchCount: 0,
  aheadBehind: { ahead: 1, behind: 0 },
};

const stubs = (over: Partial<Collectors> = {}): Collectors => ({
  git: async () => gitSignals,
  todos: async () => ({ todo: 3, fixme: 1, hack: 0 }),
  coverage: async () => ({ linePct: 80, source: 'summary' }),
  ci: async () => ({ lastRun: 'success', failStreak: 0 }),
  ...over,
});

describe('collectSignals', () => {
  it('assembles a full RepoSignals and stamps timestamp from the clock', async () => {
    const signals = await collectSignals('/x', { now: () => 123, collectors: stubs() });
    expect(signals).toEqual({
      timestamp: 123,
      git: gitSignals,
      todos: { todo: 3, fixme: 1, hack: 0 },
      coverage: { linePct: 80, source: 'summary' },
      ci: { lastRun: 'success', failStreak: 0 },
    });
  });

  it('one collector rejecting does not poison the rest', async () => {
    const signals = await collectSignals('/x', {
      now: () => 1,
      collectors: stubs({
        coverage: async () => {
          throw new Error('boom');
        },
      }),
    });
    expect(signals.coverage).toBeNull();
    expect(signals.todos).toEqual({ todo: 3, fixme: 1, hack: 0 });
    expect(signals.git).toEqual(gitSignals);
  });

  it('falls back to a safe git default when git collection fails', async () => {
    const signals = await collectSignals('/x', {
      now: () => 1,
      collectors: stubs({ git: async () => null }),
    });
    expect(signals.git.aheadBehind).toBeNull();
    expect(signals.git.dirtyFileCount).toBe(0);
  });
});
