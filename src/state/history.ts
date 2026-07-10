import type { PetState, Snapshot } from './types.js';

export const MAX_HISTORY = 50;

/** Append a snapshot, keeping only the most recent MAX_HISTORY. Pure. */
export function pushSnapshot(state: PetState, snapshot: Snapshot): PetState {
  return { ...state, history: [...state.history, snapshot].slice(-MAX_HISTORY) };
}
