import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { simpleGit } from 'simple-git';
import type { RepoSignals } from './types.js';

type Ci = NonNullable<RepoSignals['ci']>;
type Slug = { owner: string; repo: string };

export interface CiDeps {
  /** GitHub token, or null if none is available. */
  token: () => Promise<string | null>;
  /** owner/repo derived from the repo's origin remote, or null. */
  slug: (repoPath: string) => Promise<Slug | null>;
  fetch: typeof fetch;
}

const execFileP = promisify(execFile);

/**
 * GitHub Actions status for the repo's default branch. Returns null on any of:
 * no token, no remote, no runs, rate limit, or network error. Never throws.
 */
export async function collectCi(
  repoPath: string,
  deps: CiDeps = defaultDeps(),
): Promise<Ci | null> {
  try {
    const token = await deps.token();
    if (!token) return null; // no HTTP call
    const slug = await deps.slug(repoPath);
    if (!slug) return null; // no HTTP call

    // Lazy-load octokit only when we actually have a token + remote (cold-start win).
    const { Octokit } = await import('@octokit/rest');
    const octokit = new Octokit({ auth: token, request: { fetch: deps.fetch } });
    const { data: repo } = await octokit.rest.repos.get(slug);
    const { data } = await octokit.rest.actions.listWorkflowRunsForRepo({
      ...slug,
      branch: repo.default_branch,
      per_page: 20,
    });

    const runs = data.workflow_runs
      .filter((r) => r.conclusion != null)
      .map((r) => mapConclusion(r.conclusion));
    if (runs.length === 0) return null;

    return { lastRun: runs[0]!, failStreak: failStreak(runs) };
  } catch (err) {
    if (process.env.GITGOTCHI_DEBUG) console.error('[gitgotchi] collectCi failed:', err);
    return null;
  }
}

function mapConclusion(c: string | null): Ci['lastRun'] {
  if (c === 'success') return 'success';
  if (c === 'cancelled') return 'cancelled';
  return 'failure'; // failure, timed_out, startup_failure, etc.
}

/** Consecutive failures from newest; cancelled runs are transparent. */
function failStreak(runs: Ci['lastRun'][]): number {
  let streak = 0;
  for (const r of runs) {
    if (r === 'cancelled') continue;
    if (r === 'failure') streak++;
    else break; // success
  }
  return streak;
}

function defaultDeps(): CiDeps {
  return { token: resolveToken, slug: resolveSlug, fetch: globalThis.fetch };
}

async function resolveToken(): Promise<string | null> {
  const env = process.env.GITGOTCHI_GITHUB_TOKEN || process.env.GITHUB_TOKEN;
  if (env) return env;
  try {
    const { stdout } = await execFileP('gh', ['auth', 'token']);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

async function resolveSlug(repoPath: string): Promise<Slug | null> {
  try {
    const remotes = await simpleGit(repoPath).getRemotes(true);
    const origin = remotes.find((r) => r.name === 'origin') ?? remotes[0];
    const url = origin?.refs?.fetch;
    if (!url) return null;
    // Match git@host:owner/repo.git and https://host/owner/repo(.git)
    const m = url.match(/[:/]([^/:]+)\/([^/]+?)(?:\.git)?$/);
    return m ? { owner: m[1]!, repo: m[2]! } : null;
  } catch {
    return null;
  }
}
