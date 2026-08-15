import { basename } from 'node:path';
import { render, useApp, useInput, type Key } from 'ink';
import { useEffect, useState } from 'react';
import type { Io } from '../cli.js';
import { collectAndAdvance, startLoop } from '../core/session.js';
import { hasState } from '../state/store.js';
import type { PetState } from '../state/types.js';
import { App } from './App.js';
import { renderPlain } from './plain.js';

const seedFor = (state: PetState): number => state.history.at(-1)?.timestamp ?? Date.now();
const wantsColor = (): boolean => Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

/** Watch-mode exit keys. Extracted so the Ctrl-C/q logic is unit-testable. */
export function shouldQuit(input: string, key: Pick<Key, 'ctrl'>): boolean {
  return input === 'q' || (key.ctrl && input === 'c');
}

/** Extra artifacts to emit from the same check-in, so nothing ticks twice. */
export interface OneShotArtifacts {
  /** Write the new state as JSON here. */
  report?: string;
  /** Write the share card SVG here. */
  card?: string;
}

/**
 * `gitgotchi` — collect, advance, render once, exit. Non-TTY → plain block.
 * One invocation is one check-in; the artifacts are extra renderings of it,
 * which is what lets the GitHub Action produce a summary, outputs and a card
 * without advancing the pet three times.
 */
export async function oneShot(
  repoPath: string,
  io: Io = { out: console.log },
  artifacts: OneShotArtifacts = {},
): Promise<void> {
  const clock = Date.now;
  const fresh = !hasState(repoPath);
  const state = await collectAndAdvance(repoPath, { clock });
  const seed = seedFor(state);

  if (artifacts.report || artifacts.card) {
    const { writeFile } = await import('node:fs/promises');
    if (artifacts.report) await writeFile(artifacts.report, JSON.stringify(state, null, 2));
    if (artifacts.card) {
      const { cardSeed } = await import('../share/card.js');
      const { exportCard } = await import('../share/export.js');
      await exportCard(
        state,
        { repoName: basename(repoPath), clock, seed: cardSeed(state) },
        { out: artifacts.card },
      );
    }
  }

  if (fresh) {
    io.out(`An egg appeared in ${basename(repoPath)}… it's watching your commits.\n`);
  }
  if (!process.stdout.isTTY) {
    io.out(renderPlain(state, clock, seed));
    return;
  }
  const { unmount } = render(
    <App state={state} clock={clock} seed={seed} frame={0} color={wantsColor()} />,
  );
  unmount();
}

/** `gitgotchi watch` — refresh on an interval with an idle blink between refreshes. */
export async function watch(
  repoPath: string,
  intervalSec: number,
  io: Io = { out: console.log },
): Promise<void> {
  const clock = Date.now;
  const intervalMs = intervalSec * 1000;

  if (!process.stdout.isTTY) {
    await oneShot(repoPath, io); // no animation in a pipe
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
