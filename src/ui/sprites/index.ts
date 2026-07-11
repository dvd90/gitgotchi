import type { Mood, Stage } from '../../state/types.js';
import { BYTE, type SpriteSet } from './byte.js';

export type { SpriteSet } from './byte.js';

// v1 ships a single species; the map is keyed for future ones.
export const SPRITES: Record<string, Record<Stage, Record<Mood, SpriteSet>>> = {
  tabby: BYTE,
  blob: BYTE,
  sprout: BYTE,
  gizmo: BYTE,
};

const FALLBACK = BYTE;

/** Resolve the two animation frames for a pet, always returning something. */
export function getSprite(species: string, stage: Stage, mood: Mood): SpriteSet {
  return (SPRITES[species] ?? FALLBACK)[stage][mood];
}
