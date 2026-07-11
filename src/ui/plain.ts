import { computeMood } from '../engine/mood.js';
import type { PetState } from '../state/types.js';
import { VITAL_ROWS, barString } from './bars.js';
import { ageDays } from './age.js';
import { getSprite } from './sprites/index.js';

/** A single plain-text block for non-TTY output (pipes, CI logs). No color, no animation. */
export function renderPlain(state: PetState, clock: () => number, seed: number): string {
  const { flavor } = computeMood(state.vitals, seed);
  const header = `${state.name} · ${state.stage} · day ${ageDays(state.born, clock)}`;
  const sprite = getSprite(state.species, state.stage, state.mood)[0];
  const bars = VITAL_ROWS.map((r) => {
    const v = state.vitals[r.key];
    return `${r.label.padEnd(8)} ${barString(v)} ${String(v).padStart(3)}`;
  });
  return [header, '', sprite, '', flavor, '', ...bars].join('\n');
}
