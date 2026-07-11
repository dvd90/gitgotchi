import type { RepoSignals } from '../collectors/types.js';
import { applyDecay } from '../engine/decay.js';
import { computeStage } from '../engine/evolution.js';
import { computeVitals } from '../engine/health.js';
import { computeMood } from '../engine/mood.js';
import { pushSnapshot } from '../state/history.js';
import type { PetState } from '../state/types.js';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Advance the pet one check-in from live signals. Pure: engine + decay + history
 * with the clock and flavor seed injected. No I/O.
 */
export function tick(
  prev: PetState,
  signals: RepoSignals,
  clock: () => number,
  seed: number,
): PetState {
  const lastCheck = prev.history.at(-1)?.timestamp ?? prev.born;
  const hoursUnattended = Math.max(0, (signals.timestamp - lastCheck) / HOUR_MS);

  const vitals = applyDecay(computeVitals(signals), hoursUnattended);
  const { mood } = computeMood(vitals, seed);

  const lifetime: PetState['lifetime'] = {
    checkIns: prev.lifetime.checkIns + 1,
    bestCoverage: Math.max(prev.lifetime.bestCoverage, signals.coverage?.linePct ?? 0),
    // ponytail: counts green check-ins, not strictly-consecutive ones — monotonic
    // so the stage never regresses; tighten if evolution needs true streaks.
    longestGreenStreak:
      prev.lifetime.longestGreenStreak + (signals.ci?.lastRun === 'success' ? 1 : 0),
  };

  const stage = computeStage(lifetime, prev.born, clock);
  const next: PetState = { ...prev, vitals, mood, stage, lifetime };
  return pushSnapshot(next, { timestamp: signals.timestamp, vitals, mood });
}
