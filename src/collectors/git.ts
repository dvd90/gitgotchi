import { simpleGit } from 'simple-git';
import type { RepoSignals } from './types.js';

type GitSignals = RepoSignals['git'];

const STALE_MS = 30 * 24 * 60 * 60 * 1000;
// No commits yet → treat as "never fed" (well past the engine's 7-day floor).
const NO_COMMITS_MINUTES = 10 * 365 * 24 * 60;

/**
 * Collect git signals for a repo. Returns null when the path is not a git repo.
 * Never throws — any internal failure degrades to a safe default.
 */
export async function collectGit(
  repoPath: string,
  now: () => number = Date.now,
): Promise<GitSignals | null> {
  try {
    const git = simpleGit(repoPath);
    if (!(await git.checkIsRepo())) return null;

    const [
      minutesSinceLastCommit,
      dirtyFileCount,
      localBranchCount,
      staleBranchCount,
      aheadBehind,
    ] = await Promise.all([
      lastCommitMinutes(git, now),
      dirtyCount(git),
      branchCount(git),
      staleCount(git, now),
      aheadBehindOrNull(git),
    ]);

    return {
      minutesSinceLastCommit,
      dirtyFileCount,
      localBranchCount,
      staleBranchCount,
      aheadBehind,
    };
  } catch (err) {
    debug('collectGit failed', err);
    return null;
  }
}

async function lastCommitMinutes(
  git: ReturnType<typeof simpleGit>,
  now: () => number,
): Promise<number> {
  try {
    const iso = (await git.raw(['log', '-1', '--format=%cI'])).trim();
    if (!iso) return NO_COMMITS_MINUTES;
    const ms = now() - new Date(iso).getTime();
    return Math.max(0, Math.floor(ms / 60000));
  } catch {
    return NO_COMMITS_MINUTES; // no commits yet
  }
}

async function dirtyCount(git: ReturnType<typeof simpleGit>): Promise<number> {
  try {
    const status = await git.status();
    return status.files.length;
  } catch {
    return 0;
  }
}

async function branchCount(git: ReturnType<typeof simpleGit>): Promise<number> {
  try {
    const branches = await git.branchLocal();
    return branches.all.length;
  } catch {
    return 0;
  }
}

async function staleCount(git: ReturnType<typeof simpleGit>, now: () => number): Promise<number> {
  try {
    const out = await git.raw(['for-each-ref', '--format=%(committerdate:unix)', 'refs/heads']);
    const cutoff = now() - STALE_MS;
    return out
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((unix) => Number(unix) * 1000 < cutoff).length;
  } catch {
    return 0;
  }
}

async function aheadBehindOrNull(
  git: ReturnType<typeof simpleGit>,
): Promise<{ ahead: number; behind: number } | null> {
  try {
    const status = await git.status();
    if (!status.tracking) return null;
    return { ahead: status.ahead, behind: status.behind };
  } catch {
    return null;
  }
}

function debug(msg: string, err: unknown): void {
  if (process.env.GITGOTCHI_DEBUG) console.error(`[gitgotchi] ${msg}:`, err);
}
