import { collectCi } from './ci.js';
import { collectCoverage } from './coverage.js';
import { collectGit } from './git.js';
import { collectTodos } from './todos.js';
import type { RepoSignals } from './types.js';

export interface Collectors {
  git: (repoPath: string, now: () => number) => Promise<RepoSignals['git'] | null>;
  todos: (repoPath: string) => Promise<RepoSignals['todos']>;
  coverage: (repoPath: string) => Promise<RepoSignals['coverage']>;
  ci: (repoPath: string) => Promise<RepoSignals['ci']>;
}

const DEFAULT_COLLECTORS: Collectors = {
  git: collectGit,
  todos: collectTodos,
  coverage: collectCoverage,
  ci: collectCi,
};

const GIT_DEFAULT: RepoSignals['git'] = {
  minutesSinceLastCommit: 10 * 365 * 24 * 60, // never fed
  dirtyFileCount: 0,
  localBranchCount: 0,
  staleBranchCount: 0,
  aheadBehind: null,
};

/**
 * Run every collector concurrently and assemble a RepoSignals. A collector that
 * rejects (should never happen — they degrade internally) can't poison the rest:
 * we settle each and fall back to its safe default.
 */
export async function collectSignals(
  repoPath: string,
  opts: { now?: () => number; collectors?: Collectors } = {},
): Promise<RepoSignals> {
  const now = opts.now ?? Date.now;
  const c = opts.collectors ?? DEFAULT_COLLECTORS;

  const [git, todos, coverage, ci] = await Promise.all([
    settle(() => c.git(repoPath, now), null),
    settle(() => c.todos(repoPath), { todo: 0, fixme: 0, hack: 0 }),
    settle(() => c.coverage(repoPath), null),
    settle(() => c.ci(repoPath), null),
  ]);

  return {
    timestamp: now(),
    git: git ?? GIT_DEFAULT,
    todos,
    coverage,
    ci,
  };
}

async function settle<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}
