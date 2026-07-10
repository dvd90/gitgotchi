import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { simpleGit } from 'simple-git';
import type { RepoSignals } from './types.js';

type Todos = RepoSignals['todos'];

const MARKER = /\b(TODO|FIXME|HACK)\b/gi;

// Excluded even when not gitignored.
const EXCLUDED_DIRS = ['node_modules', 'dist', 'build', '.git', '.gitgotchi'];
const EXCLUDED_FILES = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb']);

/**
 * Count TODO/FIXME/HACK markers across the repo's tracked + untracked (non-ignored)
 * files. Honors .gitignore via `git ls-files`. Never throws.
 */
export async function collectTodos(repoPath: string): Promise<Todos> {
  const zero: Todos = { todo: 0, fixme: 0, hack: 0 };
  try {
    const git = simpleGit(repoPath);
    if (!(await git.checkIsRepo())) return zero;

    // Respects .gitignore; -z gives NUL-separated paths (safe for odd names).
    const raw = await git.raw(['ls-files', '--cached', '--others', '--exclude-standard', '-z']);
    const files = raw.split('\0').filter(Boolean).filter(isIncluded);

    const counts = { ...zero };
    await Promise.all(
      files.map(async (rel) => {
        const buf = await readFile(join(repoPath, rel)).catch(() => null);
        if (!buf || isBinary(buf)) return;
        for (const match of buf.toString('utf8').matchAll(MARKER)) {
          const key = match[0].toLowerCase() as keyof Todos;
          counts[key]++;
        }
      }),
    );
    return counts;
  } catch (err) {
    if (process.env.GITGOTCHI_DEBUG) console.error('[gitgotchi] collectTodos failed:', err);
    return zero;
  }
}

function isIncluded(rel: string): boolean {
  const segments = rel.split('/');
  if (segments.some((s) => EXCLUDED_DIRS.includes(s))) return false;
  return !EXCLUDED_FILES.has(segments[segments.length - 1] ?? '');
}

function isBinary(buf: Buffer): boolean {
  // NUL byte in the first 8KB is the standard "binary" heuristic (git uses it too).
  return buf.subarray(0, 8192).includes(0);
}
