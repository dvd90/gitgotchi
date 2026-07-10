import type { RepoSignals } from '../collectors/types.js';
import type { VitalStats } from '../state/types.js';

const HUNGER_FULL_MIN = 120; // ≤ 2h since last commit → full
const HUNGER_ZERO_MIN = 10080; // 7 days → starving
const HUNGER_SPAN = HUNGER_ZERO_MIN - HUNGER_FULL_MIN;

/** Map observed repo signals to the creature's vitals. Pure. */
export function computeVitals(signals: RepoSignals): VitalStats {
  const { git, todos, coverage, ci } = signals;

  const hunger = hungerFrom(git.minutesSinceLastCommit);
  const hygiene = clamp0(100 - 2 * todos.todo - 5 * todos.fixme - 8 * todos.hack);
  const social = clamp0(
    100 - 15 * git.staleBranchCount - ((git.aheadBehind?.ahead ?? 0) > 0 ? 10 : 0),
  );
  const health = healthFrom(coverage, ci, hunger, hygiene, social);

  return { health, hunger, hygiene, social };
}

function hungerFrom(minutes: number): number {
  if (minutes <= HUNGER_FULL_MIN) return 100;
  if (minutes >= HUNGER_ZERO_MIN) return 0;
  // Floor so that one minute past the boundary reads as < 100.
  return Math.floor((100 * (HUNGER_ZERO_MIN - minutes)) / HUNGER_SPAN);
}

function healthFrom(
  coverage: RepoSignals['coverage'],
  ci: RepoSignals['ci'],
  hunger: number,
  hygiene: number,
  social: number,
): number {
  const penalty = 25 * Math.min(ci?.failStreak ?? 0, 3) + (ci?.lastRun === 'failure' ? 15 : 0);

  if (coverage) return clamp(Math.round(70 + 30 * (coverage.linePct / 100) - penalty));
  if (ci) return clamp(Math.round(70 - penalty));
  return Math.round((hunger + hygiene + social) / 3);
}

const clamp0 = (n: number): number => Math.max(0, n);
const clamp = (n: number): number => Math.max(0, Math.min(100, n));
