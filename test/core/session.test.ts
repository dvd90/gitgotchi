import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectAndAdvance, startLoop } from '../../src/core/session.js';
import type { Collectors } from '../../src/collectors/index.js';

const clock = () => 1_700_000_000_000;

const fakeCollectors = (): Collectors => ({
  git: vi.fn(async () => ({
    minutesSinceLastCommit: 10,
    dirtyFileCount: 0,
    localBranchCount: 1,
    staleBranchCount: 0,
    aheadBehind: null,
  })),
  todos: vi.fn(async () => ({ todo: 0, fixme: 0, hack: 0 })),
  coverage: vi.fn(async () => null),
  ci: vi.fn(async () => null),
});

describe('collectAndAdvance', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
  });

  it('collects, advances one check-in, and persists', async () => {
    const repo = await mkdtemp(join(tmpdir(), 'gitgotchi-session-'));
    dirs.push(repo);
    const collectors = fakeCollectors();

    const first = await collectAndAdvance(repo, { clock, collectors });
    expect(first.lifetime.checkIns).toBe(1);
    expect(collectors.git).toHaveBeenCalledTimes(1);

    // Second run loads the persisted state and advances again.
    const second = await collectAndAdvance(repo, { clock, collectors });
    expect(second.lifetime.checkIns).toBe(2);
    expect(collectors.git).toHaveBeenCalledTimes(2);
  });
});

describe('startLoop', () => {
  it('runs the callback once per interval; two intervals → two calls', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const stop = startLoop(fn, 60_000);
    vi.advanceTimersByTime(120_000);
    stop();
    vi.advanceTimersByTime(120_000); // no more calls after stop
    expect(fn).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
