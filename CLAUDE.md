# CLAUDE.md — Gitgotchi

## What this project is

Gitgotchi is a codebase Tamagotchi: a small creature that lives in the terminal and whose health, mood, and appearance directly reflect the state of the git repo it lives in. Failing tests make it sick. Stale branches make it lonely. Fresh commits feed it. It is an ambient status toy, **not** a linter or a gate.

Full product/architecture spec: `PLAN.md`. Milestones: `docs/milestones/`. Work on **one milestone at a time**, in order. Do not start a milestone until the previous one's Definition of Done is fully met.

## Product principles (never violate)

1. **Zero-config first run.** `npx gitgotchi` in any git repo must produce a living creature in under 5 seconds using only local signals (git + grep). CI and coverage are progressive enhancements.
2. **Ambient, not nagging.** Never block, never exit non-zero because of repo state, never lecture. The pet's face is the only feedback mechanism.
3. **The creature is the UI.** Sprite + one flavor line first; numbers second.
4. **Local-first and read-only.** No accounts, no server, no telemetry. Gitgotchi never writes into the repo it observes — state lives outside the working tree (`GITGOTCHI_STATE_DIR`, else `$XDG_STATE_HOME/gitgotchi/`, else `~/.local/state/gitgotchi/`, `%LOCALAPPDATA%` on Windows), keyed by a hash of the repo path. Pre-0.2 pets at `.gitgotchi/state.json` are read once for migration and never written.
5. **One run, one check-in.** A single invocation ticks the pet exactly once; `--report` and `--card` are extra renderings of that tick, never extra ticks.

## Development process — TDD is mandatory

- **Red → Green → Refactor. Always.** Write failing tests from the milestone spec first, then implement until green, then refactor keeping green. No implementation code before a failing test exists for it.
- No PR merges without tests covering the new behavior.
- Boundary cases in the spec (exact thresholds, null inputs, corrupt files) each get their own test.
- Run `npm test && npm run typecheck && npm run lint` before every commit. All three must pass.

## Hard architecture rules

- **`src/engine/**` must remain 100% pure.** No I/O, no `Date.now()`, no `Math.random()` — the clock and RNG seed are injected as parameters. Running the engine twice on identical input must be byte-identical. Engine coverage target: 100% lines.
- **Collectors never throw.** Every collector (`src/collectors/**`) degrades to `null` or a safe default on any failure (missing file, no network, weird git state, rate limit) and logs at debug level only.
- **Sprites are data.** All sprite frames live as plain TS objects in `src/ui/sprites/` — never inline strings inside components. They are snapshot-tested.
- **State is schema-first.** All persisted state is zod-validated on load. Corrupt state → back up to `.bak` and start fresh; never crash, never silently overwrite. Saves are atomic (write temp file, rename).
- Data flow is one-directional: `collectors (I/O) → RepoSignals → engine (pure) → PetState → store.save() + Ink render`.

## Stack (do not substitute without discussion)

- TypeScript strict, Node ≥ 20, ESM only
- Ink 5 for the TUI, tested with `ink-testing-library`
- `simple-git` for git access; fixture repos in tmp dirs for tests (do not mock git itself)
- `@octokit/rest` for CI status (optional; token via `gh auth token` fallback; mock at HTTP layer in tests)
- Own parsers for `lcov.info` and `coverage-summary.json`
- `zod` for all persisted/parsed data
- `satori` for the share card (JSX → SVG); `sharp` as optional peer dep for PNG
- Vitest, ESLint, Prettier
- npm package, runnable via `npx gitgotchi`

## Code conventions

- Conventional commits (`feat:`, `fix:`, `test:`, `chore:`, `refactor:`).
- One milestone per PR. Keep PRs under ~400 lines of non-test diff where possible.
- Named exports only; no default exports except the CLI entry.
- Errors that reach the user must be one friendly line, never a stack trace.
- No new runtime dependencies without justification in the PR description.
- The pet must never guilt-trip in text. Flavor lines are dry/funny, not preachy. ("Byte eyes the 47 TODOs. Byte says nothing." — good. "You should really clean these up!" — never.)

## Testing conventions

- Engine: table-driven tests against the fixture tables in each milestone doc.
- Collectors: real fixture repos built in tests via `simple-git` (use `GIT_COMMITTER_DATE` env for backdated commits).
- UI: `ink-testing-library` frame assertions + snapshot tests; include `--no-color` and non-TTY snapshots.
- Determinism: any randomness (flavor line pick, species) is seeded and asserted.

## Definition of Done (every milestone)

1. All tests from the milestone doc written first and passing.
2. Typecheck + lint clean.
3. Milestone's own DoD checklist in its doc fully checked.
4. CI green.
5. PR reviewed (claude-code-action) and merged.
