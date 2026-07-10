// What we can observe about a repo. Produced by collectors, consumed by the engine.
export interface RepoSignals {
  timestamp: number;
  git: {
    minutesSinceLastCommit: number;
    dirtyFileCount: number;
    localBranchCount: number;
    staleBranchCount: number; // no commits > 30 days
    aheadBehind: { ahead: number; behind: number } | null;
  };
  todos: { todo: number; fixme: number; hack: number };
  coverage: { linePct: number; source: 'lcov' | 'summary' } | null;
  ci: { lastRun: 'success' | 'failure' | 'cancelled'; failStreak: number } | null;
}
