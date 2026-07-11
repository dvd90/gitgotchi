import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { isDirectRun, main } from '../src/cli.js';

const version = (
  JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as {
    version: string;
  }
).version;

const capture = () => {
  const lines: string[] = [];
  return { io: { out: (l: string) => lines.push(l) }, lines };
};

describe('cli main()', () => {
  it('prints the package.json version for --version and returns 0', async () => {
    const { io, lines } = capture();
    expect(await main(['--version'], io)).toBe(0);
    expect(lines).toEqual([version]);
  });

  it('prints help for --help', async () => {
    const { io, lines } = capture();
    expect(await main(['--help'], io)).toBe(0);
    expect(lines[0]).toContain('Usage:');
  });

  it('handles an unknown command with one friendly line and returns 0', async () => {
    const { io, lines } = capture();
    expect(await main(['--wat'], io)).toBe(0);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('--wat');
  });
});

describe('isDirectRun (entry-point detection)', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
  });

  it('matches the real file and a symlink to it (how npx runs the bin)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gitgotchi-bin-'));
    dirs.push(dir);
    const real = join(dir, 'cli.js');
    const link = join(dir, 'gitgotchi'); // like node_modules/.bin/gitgotchi
    await writeFile(real, '// bin');
    await symlink(real, link);
    // Node sets import.meta.url to the module's real (symlink-resolved) path.
    const metaUrl = pathToFileURL(realpathSync(real)).href;

    expect(isDirectRun(metaUrl, real)).toBe(true);
    expect(isDirectRun(metaUrl, link)).toBe(true); // the regression this guards
    expect(isDirectRun(metaUrl, join(dir, 'other.js'))).toBe(false);
    expect(isDirectRun(metaUrl, undefined)).toBe(false);
  });
});
