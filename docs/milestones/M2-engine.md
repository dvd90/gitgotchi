# M2 — Engine (pure)

**Goal:** the complete creature brain as pure functions. This is where the personality lives — spend the tuning time here.

**Iron rules:** no I/O, no `Date.now()`, no unseeded `Math.random()`. Clock and seed are parameters. 100% line coverage on `src/engine/`. Same input → byte-identical output, asserted by a determinism test.

## 1. `health.ts` — `computeVitals(signals: RepoSignals): VitalStats`

Formulas (v1):
- **hunger:** 100 at ≤ 120 min since last commit; linear decay to 0 at 10080 min (7 days); clamp.
- **hygiene:** `100 − 2·TODO − 5·FIXME − 8·HACK`, floor 0.
- **social:** `100 − 15·staleBranches − (aheadBehind.ahead > 0 ? 10 : 0)`, floor 0.
- **health:** if coverage present: `clamp(70 + 30·(linePct/100) − 25·min(failStreak,3) − (lastRun==='failure' ? 15 : 0))`. If coverage null and ci null: `health = round(mean(hunger, hygiene, social))`.

### Fixture table — write as one table-driven test first

| # | case | minsSinceCommit | todo/fixme/hack | stale | ahead | coverage | ci lastRun/streak | → hunger | hygiene | social | health |
|---|------|----------------|-----------------|-------|-------|----------|-------------------|---------|---------|--------|--------|
| 1 | pristine fresh repo | 10 | 0/0/0 | 0 | 0 | null | null | 100 | 100 | 100 | 100 |
| 2 | boundary: exactly 2h | 120 | 0/0/0 | 0 | 0 | null | null | 100 | 100 | 100 | 100 |
| 3 | boundary: 2h + 1min | 121 | 0/0/0 | 0 | 0 | null | null | <100 | 100 | 100 | <100 |
| 4 | boundary: exactly 7d | 10080 | 0/0/0 | 0 | 0 | null | null | 0 | 100 | 100 | 67 |
| 5 | beyond 7d clamps | 20000 | 0/0/0 | 0 | 0 | null | null | 0 | 100 | 100 | 67 |
| 6 | grubby | 30 | 10/4/2 | 0 | 0 | null | null | 100 | 44 | 100 | 81 |
| 7 | hygiene floors at 0 | 30 | 60/0/0 | 0 | 0 | null | null | 100 | 0 | 100 | 67 |
| 8 | lonely | 30 | 0/0/0 | 3 | 5 | null | null | 100 | 100 | 45 | 82 |
| 9 | social floors at 0 | 30 | 0/0/0 | 7 | 1 | null | null | 100 | 100 | 0 | 67 |
| 10 | great coverage, green CI | 30 | 0/0/0 | 0 | 0 | 90% | success/0 | 100 | 100 | 100 | 97 |
| 11 | 0% coverage vs null differ | 30 | 0/0/0 | 0 | 0 | 0% | success/0 | 100 | 100 | 100 | 70 |
| 12 | CI failing once | 30 | 0/0/0 | 0 | 0 | 80% | failure/1 | 100 | 100 | 100 | 54 |
| 13 | fail streak caps at 3 | 30 | 0/0/0 | 0 | 0 | 80% | failure/9 | 100 | 100 | 100 | 4 |
| 14 | everything is terrible | 20000 | 20/10/5 | 5 | 3 | 10% | failure/3 | 0 | 0 | 0 | 0 |
| 15 | coverage w/o CI | 30 | 0/0/0 | 0 | 0 | 50% | null | 100 | 100 | 100 | 85 |

(Recompute expected values while writing the test; if a formula tweak changes them, update table + formula together in the same commit.)

## 2. `mood.ts` — `computeMood(vitals, seed): { mood, flavor }`

- All vitals ≥ 85 → `thriving`; all ≥ 70 → `content`; any ≤ 15 → `critical`.
- Otherwise: the **lowest** vital picks the bucket — hunger→`hungry`, hygiene→`grubby`, social→`lonely`, health→`sick`. Tie → priority order health > hunger > hygiene > social.
- ≥ 3 flavor lines per mood in `flavor.ts`. Tone: dry, funny, never preachy. Pick via seeded RNG.

Tests to write first:
- [ ] One test per bucket boundary (84.9 vs 85, 15 vs 15.1, etc.).
- [ ] Tie-break priority test.
- [ ] Same seed → same flavor line; different seed → (eventually) different line.
- [ ] Every mood has ≥ 3 flavor lines (meta-test over the data).

## 3. `decay.ts` — `applyDecay(vitals, hoursUnattended, clock)`

- −5 hunger and −3 social per full 24h unattended; hygiene and health untouched (they're recomputed from signals anyway). Cap total decay at 40 points per stat.
- [ ] Tests: 0h → identity; 23h → identity; 24h → one step; 30 days → capped.

## 4. `evolution.ts` — `computeStage(lifetime, born, clock)` and `pickSpecies(repoKey)`

- Stages: egg→baby at 3 check-ins; →kid at 20 check-ins AND bestCoverage ≥ 50; →adult at 100 check-ins AND longestGreenStreak ≥ 10; →elder at age ≥ 365 days. Stages never regress.
- `pickSpecies`: deterministic from `hash(remoteUrl || absPath)` over the species list (v1 ships 1 species — but the function and tests exist now).

Tests to write first:
- [ ] Full lifecycle simulation: feed a synthetic history through and assert each transition fires at exactly the threshold.
- [ ] Kid gate: 25 check-ins but bestCoverage 40 → still baby.
- [ ] No regression: stats drop after reaching adult → still adult.
- [ ] Species determinism: same key → same species across 100 calls.

## Definition of Done

- [ ] 100% line coverage on `src/engine/`.
- [ ] Determinism test: full engine pass twice on table row #14 → `JSON.stringify` identical.
- [ ] Fixture table implemented as a single `test.each`.
