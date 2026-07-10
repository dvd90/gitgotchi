import { collectSignals, type Collectors } from '../collectors/index.js';
import { load, save } from '../state/store.js';
import type { PetState } from '../state/types.js';
import { tick } from './tick.js';

export interface SessionOpts {
  clock?: () => number;
  seed?: number;
  collectors?: Collectors;
}

/**
 * One full check-in: load prev state → collect signals → advance → save.
 * Returns the new state. This is the single write path for every command.
 */
export async function collectAndAdvance(
  repoPath: string,
  opts: SessionOpts = {},
): Promise<PetState> {
  const clock = opts.clock ?? Date.now;
  const prev = await load(repoPath, clock);
  const signals = await collectSignals(repoPath, { now: clock, collectors: opts.collectors });
  const seed = opts.seed ?? signals.timestamp;
  const next = tick(prev, signals, clock, seed);
  await save(repoPath, next);
  return next;
}

/** Run `fn` every `intervalMs`; returns a stop function. Testable with fake timers. */
export function startLoop(fn: () => void, intervalMs: number): () => void {
  const id = setInterval(fn, intervalMs);
  return () => clearInterval(id);
}
