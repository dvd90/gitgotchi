import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RepoSignals } from './types.js';

type Coverage = NonNullable<RepoSignals['coverage']>;

/**
 * Read line coverage from coverage/coverage-summary.json (preferred) or
 * coverage/lcov.info. Returns null when absent, empty, or corrupt. Never throws.
 */
export async function collectCoverage(repoPath: string): Promise<Coverage | null> {
  const dir = join(repoPath, 'coverage');
  const fromSummary = await parseSummary(join(dir, 'coverage-summary.json'));
  if (fromSummary !== null) return { linePct: fromSummary, source: 'summary' };

  const fromLcov = await parseLcov(join(dir, 'lcov.info'));
  if (fromLcov !== null) return { linePct: fromLcov, source: 'lcov' };

  return null;
}

async function parseSummary(file: string): Promise<number | null> {
  try {
    const json = JSON.parse(await readFile(file, 'utf8')) as unknown;
    const pct = (json as { total?: { lines?: { pct?: unknown } } })?.total?.lines?.pct;
    return typeof pct === 'number' && Number.isFinite(pct) ? pct : null;
  } catch {
    return null;
  }
}

async function parseLcov(file: string): Promise<number | null> {
  try {
    let found = 0;
    let hit = 0;
    for (const line of (await readFile(file, 'utf8')).split('\n')) {
      if (line.startsWith('LF:')) found += Number(line.slice(3)) || 0;
      else if (line.startsWith('LH:')) hit += Number(line.slice(3)) || 0;
    }
    return found > 0 ? (hit / found) * 100 : null;
  } catch {
    return null;
  }
}
