import type { VitalStats } from '../state/types.js';

const HUNGER_PER_DAY = 5;
const SOCIAL_PER_DAY = 3;
const CAP = 40; // max total decay per stat

/**
 * Decay hunger and social for each full 24h the pet went unattended, capped.
 * Hygiene and health are untouched — they're recomputed from live signals. Pure.
 */
export function applyDecay(vitals: VitalStats, hoursUnattended: number): VitalStats {
  const days = Math.max(0, Math.floor(hoursUnattended / 24));
  return {
    ...vitals,
    hunger: drop(vitals.hunger, Math.min(HUNGER_PER_DAY * days, CAP)),
    social: drop(vitals.social, Math.min(SOCIAL_PER_DAY * days, CAP)),
  };
}

const drop = (value: number, by: number): number => Math.max(0, value - by);
