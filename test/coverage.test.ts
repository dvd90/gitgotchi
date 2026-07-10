import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { collectCoverage } from '../src/collectors/coverage.js';

describe('collectCoverage', () => {
  const dirs: string[] = [];
  const makeDir = async () => {
    const d = await mkdtemp(join(tmpdir(), 'gitgotchi-cov-'));
    dirs.push(d);
    await mkdir(join(d, 'coverage'), { recursive: true });
    return d;
  };
  const writeCov = (d: string, name: string, content: string) =>
    writeFile(join(d, 'coverage', name), content);
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
  });

  it('parses lcov weighted across files (LH/LF)', async () => {
    const d = await makeDir();
    // file1: 8/10, file2: 2/10 → total 10/20 = 50% (weighted, not the 50/10 average)
    await writeCov(
      d,
      'lcov.info',
      [
        'SF:a.ts',
        'LF:10',
        'LH:8',
        'end_of_record',
        'SF:b.ts',
        'LF:10',
        'LH:2',
        'end_of_record',
      ].join('\n'),
    );
    expect(await collectCoverage(d)).toEqual({ linePct: 50, source: 'lcov' });
  });

  it('parses coverage-summary.json total.lines.pct', async () => {
    const d = await makeDir();
    await writeCov(d, 'coverage-summary.json', JSON.stringify({ total: { lines: { pct: 87.5 } } }));
    expect(await collectCoverage(d)).toEqual({ linePct: 87.5, source: 'summary' });
  });

  it('prefers summary when both are present', async () => {
    const d = await makeDir();
    await writeCov(d, 'lcov.info', ['SF:a.ts', 'LF:10', 'LH:1', 'end_of_record'].join('\n'));
    await writeCov(d, 'coverage-summary.json', JSON.stringify({ total: { lines: { pct: 99 } } }));
    expect(await collectCoverage(d)).toEqual({ linePct: 99, source: 'summary' });
  });

  it('returns null when the coverage dir is missing', async () => {
    const d = await mkdtemp(join(tmpdir(), 'gitgotchi-nocov-'));
    dirs.push(d);
    expect(await collectCoverage(d)).toBeNull();
  });

  it('returns null for an empty lcov file', async () => {
    const d = await makeDir();
    await writeCov(d, 'lcov.info', '');
    expect(await collectCoverage(d)).toBeNull();
  });

  it('returns null for corrupt summary JSON', async () => {
    const d = await makeDir();
    await writeCov(d, 'coverage-summary.json', '{ not json');
    expect(await collectCoverage(d)).toBeNull();
  });

  it('returns null for lcov with zero LF', async () => {
    const d = await makeDir();
    await writeCov(d, 'lcov.info', ['SF:a.ts', 'LF:0', 'LH:0', 'end_of_record'].join('\n'));
    expect(await collectCoverage(d)).toBeNull();
  });
});
