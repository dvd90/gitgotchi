import { render } from 'ink-testing-library';
import { describe, expect, it, vi } from 'vitest';

// Mock the session so WatchApp's refresh loop is observable without touching a repo.
const { collectAndAdvance } = vi.hoisted(() => ({ collectAndAdvance: vi.fn() }));
vi.mock('../../src/core/session.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/core/session.js')>();
  return { ...actual, collectAndAdvance };
});

import { shouldQuit, WatchApp } from '../../src/ui/launch.js';
import type { PetState } from '../../src/state/types.js';

function sampleState(): PetState {
  return {
    schemaVersion: 1,
    name: 'Byte',
    species: 'tabby',
    stage: 'kid',
    born: 0,
    vitals: { health: 80, hunger: 70, hygiene: 60, social: 90 },
    mood: 'content',
    lifetime: { checkIns: 1, bestCoverage: 0, longestGreenStreak: 0 },
    history: [],
  };
}

describe('shouldQuit', () => {
  it('quits on q and on Ctrl-C, ignores other keys', () => {
    expect(shouldQuit('q', { ctrl: false })).toBe(true);
    expect(shouldQuit('c', { ctrl: true })).toBe(true);
    expect(shouldQuit('c', { ctrl: false })).toBe(false);
    expect(shouldQuit('x', { ctrl: false })).toBe(false);
  });
});

describe('WatchApp refresh loop', () => {
  it('re-collects once per interval: two intervals → two collects', async () => {
    vi.useFakeTimers();
    collectAndAdvance.mockReset();
    collectAndAdvance.mockResolvedValue(sampleState());
    const { unmount } = render(
      <WatchApp repoPath="/x" intervalMs={60_000} clock={() => 0} initial={sampleState()} />,
    );
    await vi.advanceTimersByTimeAsync(0); // let the mount effect register the interval
    await vi.advanceTimersByTimeAsync(120_000);
    expect(collectAndAdvance).toHaveBeenCalledTimes(2);
    unmount();
    vi.useRealTimers();
  });
});
