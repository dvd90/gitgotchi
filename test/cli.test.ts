import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { main } from '../src/cli.js';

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
