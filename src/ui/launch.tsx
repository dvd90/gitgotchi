import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { render, useApp, useInput, type Key } from 'ink';
import { useEffect, useState } from 'react';
import { collectAndAdvance, startLoop } from '../core/session.js';
import { statePaths } from '../state/store.js';
import type { PetState } from '../state/types.js';
import { App } from './App.js';
import { renderPlain } from './plain.js';

const seedFor = (state: PetState): number => state.history.at(-1)?.timestamp ?? Date.now();
const wantsColor = (): boolean => Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

/** Watch-mode exit keys. Extracted so the Ctrl-C/q logic is unit-testable. */
export function shouldQuit(input: string, key: Pick<Key, 'ctrl'>): boolean {
  return input === 'q' || (key.ctrl && input === 'c');
}

/** `gitgotchi` — collect, advance, render once, exit. Non-TTY → plain block. */
export async function oneShot(repoPath: string): Promise<void> {
  const clock = Date.now;
  const fresh = !existsSync(statePaths(repoPath).file);
  const state = await collectAndAdvance(repoPath, { clock });
  const seed = seedFor(state);

  if (!process.stdout.isTTY) {
    console.log(renderPlain(state, clock, seed));
    return;
  }
  if (fresh) {
    console.log(`An egg appeared in ${basename(repoPath)}… it's watching your commits.\n`);
  }
  const { unmount } = render(
    <App state={state} clock={clock} seed={seed} frame={0} color={wantsColor()} />,
  );
  unmount();
}

/** `gitgotchi watch` — refresh on an interval with an idle blink between refreshes. */
export async function watch(repoPath: string, intervalSec: number): Promise<void> {
  const clock = Date.now;
  const intervalMs = Math.max(10, intervalSec) * 1000;

  if (!process.stdout.isTTY) {
    await oneShot(repoPath); // no animation in a pipe
    return;
  }
  const initial = await collectAndAdvance(repoPath, { clock });
  const { waitUntilExit } = render(
    <WatchApp repoPath={repoPath} intervalMs={intervalMs} clock={clock} initial={initial} />,
  );
  await waitUntilExit();
}

export function WatchApp({
  repoPath,
  intervalMs,
  clock,
  initial,
}: {
  repoPath: string;
  intervalMs: number;
  clock: () => number;
  initial: PetState;
}) {
  const [state, setState] = useState(initial);
  const [frame, setFrame] = useState<0 | 1>(0);
  const { exit } = useApp();

  // Ink puts stdin in raw mode, so Ctrl-C no longer raises SIGINT — handle it here.
  useInput((input, key) => {
    if (shouldQuit(input, key)) exit();
  });

  useEffect(() => {
    const stopBlink = startLoop(() => setFrame((f) => (f === 0 ? 1 : 0)), 800);
    const stopRefresh = startLoop(() => {
      collectAndAdvance(repoPath, { clock })
        .then(setState)
        .catch(() => {});
    }, intervalMs);
    return () => {
      stopBlink();
      stopRefresh();
    };
  }, [repoPath, intervalMs, clock]);

  return (
    <App state={state} clock={clock} seed={seedFor(state)} frame={frame} color={wantsColor()} />
  );
}
