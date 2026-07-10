const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days since birth, floored at 0. */
export function ageDays(born: number, clock: () => number): number {
  return Math.max(0, Math.floor((clock() - born) / DAY_MS));
}
