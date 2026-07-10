import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { render, useApp, useInput } from 'ink';
import { useEffect, useState } from 'react';
import { collectAndAdvance } from '../core/session.js';
import { statePaths } from '../state/store.js';
import type { PetState } from '../state/types.js';
import { App } from './App.js';
import { renderPlain } from './plain.js';

const seedFor = (state: PetState): number => state.history.at(-1)?.timestamp ?? Date.now();
const wantsColor = (): boolean => Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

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

function WatchApp({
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

  useInput((input) => {
    if (input === 'q') exit();
  });

  useEffect(() => {
    const blink = setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), 800);
    const refresh = setInterval(() => {
      collectAndAdvance(repoPath, { clock })
        .then(setState)
        .catch(() => {});
    }, intervalMs);
    return () => {
      clearInterval(blink);
      clearInterval(refresh);
    };
  }, [repoPath, intervalMs, clock]);

  return (
    <App state={state} clock={clock} seed={seedFor(state)} frame={frame} color={wantsColor()} />
  );
}
