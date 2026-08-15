import { basename } from 'node:path';
import { collectAndAdvance, type SessionOpts } from './core/session.js';
import { safeName } from './state/name.js';
import { load, save } from './state/store.js';
import type { PetState } from './state/types.js';

/** Set the pet's name and persist. Unusable names keep the current one. */
export async function renamePet(
  repoPath: string,
  name: string,
  clock: () => number = Date.now,
): Promise<PetState> {
  const state = await load(repoPath, clock);
  const next: PetState = { ...state, name: safeName(name) || state.name };
  await save(repoPath, next);
  return next;
}

/** Interactive: suggest a name (existing, else repo folder) and persist the answer. */
export async function initPet(
  repoPath: string,
  deps: { ask: (question: string, suggested: string) => Promise<string>; clock?: () => number },
): Promise<PetState> {
  const clock = deps.clock ?? Date.now;
  const state = await load(repoPath, clock);
  const suggested = state.name && state.name !== 'Byte' ? state.name : basename(repoPath);
  const answer = (await deps.ask('Name your pet', suggested)).trim() || suggested;
  return renamePet(repoPath, answer, clock);
}

/** Fresh check-in, returned for machine-readable output. */
export async function jsonDump(repoPath: string, opts: SessionOpts = {}): Promise<PetState> {
  return collectAndAdvance(repoPath, opts);
}
