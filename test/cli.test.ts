import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { run } from '../src/cli.js';

const version = (
  JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as {
    version: string;
  }
).version;

describe('cli run()', () => {
  afterEach(() => vi.restoreAllMocks());

  it('prints the package.json version for --version and exits 0', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(run(['--version'])).toBe(0);
    expect(log).toHaveBeenCalledWith(version);
  });

  it('prints help with no args and exits 0', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(run([])).toBe(0);
    expect(log.mock.calls[0]?.[0]).toContain('Usage:');
  });

  it('handles an unknown flag with one friendly line and exits 0', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(run(['--wat'])).toBe(0);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toContain('--wat');
  });
});
