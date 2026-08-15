# GITGOTCHI — Codebase Tamagotchi
**Working title.** Alternates: Repogotchi, Commitchi, Codepet, Byte.

A small creature that lives in your terminal. Its health, mood, and appearance are a direct reflection of the state of the repo it lives in. Tests fail → it gets sick. Branches go stale → it gets lonely. Coverage climbs → it evolves. Devs screenshot their dying pet and post it; that's the whole growth loop.

This document is a Claude Code-ready build plan: architecture, data model, and strict TDD milestones. Feed milestones one at a time.

---

## 1. Product principles

1. **Zero-config first run.** `npx gitgotchi` in any git repo must produce a living creature within 5 seconds, using only locally derivable signals (git + grep). Everything else (CI, coverage) is progressive enhancement.
2. **Ambient, not nagging.** It's a status toy, not a linter. It never blocks, never exits non-zero, never lectures. Guilt is delivered exclusively through sad eyes.
3. **The creature is the UI.** Numbers are secondary; the sprite, animation, and one line of flavor text carry the state.
4. **Shareable by design.** One command exports a card (SVG/PNG) of the pet + repo stats. This is the marketing engine.
5. **Local-first, self-hosted-friendly.** No account, no server, no telemetry. State lives in the repo (gitignored) or user dir.

## 2. Tech stack

| Layer | Choice | Rationale |
|---|---|---|
| Language | TypeScript (strict), Node ≥ 20, ESM | Your default stack |
| CLI/TUI | **Ink 5** (React for terminals) | Reuses your React muscle; componentized sprite/HUD; testable via `ink-testing-library` |
| Git access | `simple-git` | Battle-tested, promise-based |
| CI/GitHub data | `@octokit/rest` (optional, token via `gh auth token` fallback) | Progressive enhancement |
| Coverage parsing | Own parsers for `lcov.info` + `coverage-summary.json` | Two formats cover ~90% of JS/TS repos |
| Config/state | `zod`-validated JSON outside the repo (`GITGOTCHI_STATE_DIR` / `$XDG_STATE_HOME/gitgotchi/`) | Schema-first, safe migrations, never writes to the observed repo |
| Share card | `satori` (JSX → SVG) + optional `sharp` (SVG → PNG) | No headless browser |
| Tests | **Vitest** + ink-testing-library | Fast, TS-native |
| Lint/format | ESLint + Prettier | Standard |
| Packaging | npm, `npx` runnable, single bin | Distribution = one command |
| CI | GitHub Actions: typecheck → lint → test → coverage gate | Dogfood: the repo's own gitgotchi must be healthy |
| PR review | `claude-code-action` on PRs | Your standard setup |

**Explicit non-goals for v1:** menu bar app (Tauri stretch goal, M8+), Windows-native testing beyond CI matrix, multiplayer/leaderboards, any hosted backend.

## 3. Architecture

```
src/
  collectors/          # Pure-ish data gatherers, one per signal
    git.ts             # commit recency, stale branches, dirty tree, branch count
    todos.ts           # TODO/FIXME/HACK grep with ignore rules
    coverage.ts        # lcov + coverage-summary parsers
    ci.ts              # GitHub Actions status via octokit (optional)
    types.ts           # RepoSignals interface
  engine/
    health.ts          # RepoSignals -> VitalStats (pure function)
    mood.ts            # VitalStats + history -> Mood + flavor text (pure)
    evolution.ts       # lifetime stats -> Species/Stage (pure)
    decay.ts           # time-since-last-check decay (pure)
  state/
    store.ts           # load/save/migrate state.json outside the repo (zod)
    history.ts         # ring buffer of last N snapshots
  ui/
    App.tsx            # Ink root: layout, refresh loop
    Sprite.tsx         # ASCII sprite frames per species/stage/mood
    Hud.tsx            # stat bars, flavor line
    sprites/           # frame data as plain TS objects (testable!)
  share/
    card.tsx           # satori JSX template
    export.ts          # svg/png writer
  cli.ts               # arg parsing (watch | status | card | init)
```

**Core rule: the engine is 100% pure functions.** Collectors do I/O and return a `RepoSignals` object; the engine maps signals → creature state with zero side effects. This is what makes strict TDD trivial — the entire game logic is testable without a filesystem, a repo, or a terminal.

### Data flow
```
collectors (async, I/O)  →  RepoSignals
RepoSignals + prev State →  engine (pure)  →  new State
new State                →  store.save()  +  Ink render
```

## 4. Data model (the contract — write these types in M0)

```ts
// What we can observe
interface RepoSignals {
  timestamp: number;
  git: {
    minutesSinceLastCommit: number;
    dirtyFileCount: number;
    localBranchCount: number;
    staleBranchCount: number;      // no commits > 30 days
    aheadBehind: { ahead: number; behind: number } | null;
  };
  todos: { todo: number; fixme: number; hack: number };
  coverage: { linePct: number; source: 'lcov' | 'summary' } | null;
  ci: { lastRun: 'success' | 'failure' | 'cancelled'; failStreak: number } | null;
}

// What the creature feels
interface VitalStats {
  health: number;      // 0-100  ← CI + coverage
  hunger: number;      // 0-100  ← commit recency ("commits are food")
  hygiene: number;     // 0-100  ← TODO/FIXME/HACK density
  social: number;      // 0-100  ← stale branches, unpushed work
}

type Mood = 'thriving' | 'content' | 'hungry' | 'grubby' | 'lonely' | 'sick' | 'critical';

interface PetState {
  schemaVersion: 1;
  name: string;
  species: string;             // determined at birth from repo hash — every repo's pet is different
  stage: 'egg' | 'baby' | 'kid' | 'adult' | 'elder';
  born: number;
  vitals: VitalStats;
  mood: Mood;
  lifetime: { checkIns: number; bestCoverage: number; longestGreenStreak: number };
  history: Snapshot[];         // ring buffer, max 50
}
```

### Health formula (v1 — tune with fixtures, not vibes)
- `hunger`: 100 at ≤2h since last commit, linear decay to 0 at 7 days.
- `hygiene`: 100 at 0 markers, −2/TODO, −5/FIXME, −8/HACK, floor 0, normalized per KLOC later (M2 keeps it absolute).
- `social`: 100 − 15/stale branch − 10 if ahead>0 for >24h, floor 0.
- `health`: base 70; +30 × coverage% if available; −25 per CI fail streak step; clamp 0-100. No CI/coverage → health = mean(other three) so zero-config repos still work.
- `mood`: lowest vital picks the mood bucket; all ≥ 70 → content; all ≥ 85 → thriving; any ≤ 15 → critical.

## 5. TDD Milestones

**Process for every milestone (your standard loop):**
1. Claude Code writes failing tests from the spec below.
2. Implement until green.
3. Refactor, keep green.
4. PR → `claude-code-action` review → merge.
5. Milestone is done only when its **Definition of Done** checklist passes.

---

### M0 — Scaffold & contracts (½ day)
- Repo init: TS strict, ESM, Vitest, ESLint/Prettier, GitHub Actions (typecheck/lint/test), `claude-code-action` workflow, `CLAUDE.md` with project conventions.
- Write **all types from §4** in `src/collectors/types.ts` + `src/state/types.ts`.
- Zod schemas mirroring the types; round-trip test (`parse(serialize(x)) === x`).
- **DoD:** CI green on empty-ish repo; `npm run test` runs one real schema test; `npx tsx src/cli.ts --version` prints.

### M1 — Collectors (1–2 days)
Test strategy: fixture repos created in `tmp` dirs via `simple-git` inside tests — no mocking git itself.
- `git.ts`: all five signals. Tests: fresh repo, dirty tree, stale branch (backdated commit via `GIT_COMMITTER_DATE`), detached HEAD (must not crash).
- `todos.ts`: recursive grep honoring `.gitignore` + hard excludes (`node_modules`, `dist`, `.git`, lockfiles). Tests: counts per marker, ignores binary files, ignores its own `.gitgotchi/`.
- `coverage.ts`: parse fixture `lcov.info` and `coverage-summary.json`; return `null` when absent/corrupt (never throw).
- `ci.ts`: octokit mocked at HTTP layer (`nock` or vitest fetch mock). Tests: success, fail streak counting, no token → `null`, rate-limited → `null`.
- **DoD:** `collectSignals(repoPath)` returns a full `RepoSignals` on this very repo; every collector degrades to a safe default instead of throwing.

### M2 — Engine (1 day, the fun one)
Pure functions only. Table-driven tests.
- `health.ts`: the §4 formulas. Tests: fixture table of ≥15 signal combos → expected vitals (boundary cases: exactly 2h, exactly 7d, 0 coverage vs null coverage).
- `mood.ts`: bucket selection + flavor text lookup (≥3 lines per mood, seeded-random pick so tests are deterministic).
- `decay.ts`: vitals decay when the pet hasn't been checked on (e.g. −5 hunger / −3 social per 24h unattended, capped). Test: 0h, 24h, 30-day gap.
- `evolution.ts`: egg→baby at 3 check-ins; kid at 20 + coverage ever ≥ 50; adult at 100 + green streak ≥ 10; elder at 365 days. Species chosen deterministically from `hash(repo remote URL || path)`. Tests: full lifecycle simulation.
- **DoD:** 100% line coverage on `engine/` (it's pure — no excuse); running the engine twice on identical input is byte-identical.

### M3 — State store (½ day)
- `store.ts`: load → zod-validate → migrate → save to a per-repo slot outside the working tree (`GITGOTCHI_STATE_DIR`, else `$XDG_STATE_HOME/gitgotchi/`, else `~/.local/state/gitgotchi/`). A pre-0.2 `.gitgotchi/state.json` is read once for migration and never written back.
- `history.ts`: ring buffer of 50 snapshots.
- Tests: missing file → newborn state; corrupt JSON → backup to `.bak` + newborn (never crash, never silently overwrite); schemaVersion bump path.
- **DoD:** kill -9 during save can't corrupt state (write-to-temp + atomic rename, tested).

### M4 — TUI (1–2 days)
Ink components, tested with `ink-testing-library` (assert on rendered frames as strings — sprites are just data).
- `Sprite.tsx`: 2-frame idle animation per (species × stage × mood). Start with **1 species, 3 stages, all 7 moods** = 21 sprite sets. Sprite frames live in plain TS objects → snapshot tests.
- `Hud.tsx`: four stat bars (`█░` style), mood flavor line, pet name + age.
- `App.tsx`: `gitgotchi` (one-shot status) and `gitgotchi watch` (refresh every 60s, collectors re-run, decay applied).
- Graceful non-TTY: falls back to plain text block (CI logs, pipes).
- **DoD:** runs in its own repo and looks *good*; `--no-color` and non-TTY snapshot tests pass; a failing test in a fixture repo visibly sickens the pet within one refresh.

### M5 — Share card (1 day)
- `gitgotchi card [--png] [-o path]`: satori renders pet sprite (as styled text), name, repo name, vitals, age, "day N green streak" → SVG; `sharp` → PNG behind optional peer dep.
- Card includes subtle `gitgotchi.dev` / repo URL footer (the viral hook).
- Tests: SVG snapshot per mood; PNG path skipped when sharp absent (with friendly message).
- **DoD:** card of this repo's pet posted in the README.

### M6 — Polish & ship v0.1 (1 day)
- `gitgotchi init` (name your pet), `gitgotchi rename`, `--json` output for scripting.
- README with GIF (vhs/asciinema), the pet card, install one-liner.
- npm publish `0.1.0`, bin wired, `npx gitgotchi` cold-start < 5s verified.
- Post to: r/programming, HN Show HN, X. **This is a milestone task, not an afterthought.**
- **DoD:** a stranger can run `npx gitgotchi` in any repo and meet their pet with zero config.

### Stretch (post-launch, only if it gets traction)
- **M7:** GitHub Action that comments your pet's card on PRs ("this PR made Byte sick").
- **M8:** menu bar app (Tauri) reusing the engine as-is — this is why the engine is pure.
- **M9:** more species/stages, seasonal events (pet wears a scarf in December).

## 6. CLAUDE.md seed (drop into repo root)

```md
# Gitgotchi conventions
- TDD is mandatory: write failing tests first, then implement. No PR without tests.
- src/engine/** must remain pure (no I/O, no Date.now() — clock is injected).
- Collectors never throw: degrade to null/defaults and log at debug level.
- Sprites are data (TS objects), never inline strings in components.
- Conventional commits. One milestone per PR. Keep PRs < 400 lines where possible.
- Run: npm test && npm run typecheck && npm run lint before any commit.
```

## 7. Timeline

Roughly **6–8 focused evenings** to `npx gitgotchi` v0.1. M2 (engine) is where the personality lives — spend the tuning time there, everything else is plumbing you've done ten times before.
