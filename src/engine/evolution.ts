import type { PetState, Stage } from '../state/types.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const ELDER_DAYS = 365;

// v1 ships a single species visually, but the pick is deterministic and future-proof.
export const SPECIES = ['tabby', 'blob', 'sprout', 'gizmo'] as const;

/**
 * Highest life stage the pet has earned. Inputs (check-ins, best coverage,
 * longest green streak, age) only ever grow, so the stage never regresses. Pure.
 */
export function computeStage(
  lifetime: PetState['lifetime'],
  born: number,
  clock: () => number,
): Stage {
  const ageDays = (clock() - born) / DAY_MS;
  if (ageDays >= ELDER_DAYS) return 'elder';
  if (lifetime.checkIns >= 100 && lifetime.longestGreenStreak >= 10) return 'adult';
  if (lifetime.checkIns >= 20 && lifetime.bestCoverage >= 50) return 'kid';
  if (lifetime.checkIns >= 3) return 'baby';
  return 'egg';
}

/** Deterministic species from a stable repo key (remote URL or absolute path). */
export function pickSpecies(repoKey: string): string {
  let hash = 2166136261; // FNV-1a
  for (let i = 0; i < repoKey.length; i++) {
    hash ^= repoKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return SPECIES[(hash >>> 0) % SPECIES.length]!;
}
