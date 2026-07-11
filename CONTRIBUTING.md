# Contributing

Thanks for poking at Byte. This project is small, strict, and test-first — the
guardrails are what keep it that way.

## Setup

```bash
npm install
npm test            # vitest
npm run typecheck   # tsc --noEmit, strict
npm run lint        # eslint + prettier --check
npm run build       # emits dist/ (only needed to run the packaged bin)
```

Run all three of `test`, `typecheck`, and `lint` before every commit.

## Non-negotiables

These mirror `CLAUDE.md` and the milestone docs:

1. **TDD.** Write the failing test from the spec first, then implement, then
   refactor keeping it green. No behavior lands without a test.
2. **The engine stays pure.** `src/engine/**` has no I/O, no `Date.now()`, no
   unseeded `Math.random()` — clock and seed are injected. It holds a **100%
   line-coverage** gate (`vitest.config.ts`).
3. **Collectors never throw.** Degrade to `null` / a safe default and log only
   under `GITGOTCHI_DEBUG`.
4. **Sprites are data**, never inline strings in components.
5. **State is schema-first.** Everything persisted is zod-validated; corrupt
   state is backed up, never crashed on or silently overwritten. Saves are
   atomic.
6. **Ambient, never nagging.** Never block, never exit non-zero, never lecture.
   Flavor lines are dry and funny, not preachy.

## Conventions

- TypeScript strict, ESM only, Node ≥ 20.
- Named exports only (the CLI entry is the one exception).
- Conventional commits (`feat:`, `fix:`, `test:`, `chore:`, `refactor:`).
- Keep PRs focused; one milestone per PR where possible.
- No new runtime dependency without justification — reach for the standard
  library or an already-installed dep first.
- Errors that reach the user are one friendly line, never a stack trace.

## Testing notes

- **Engine:** table-driven tests against the fixture tables in the milestone docs.
- **Collectors:** real fixture repos built in tmp dirs with `simple-git` (use
  `GIT_AUTHOR_DATE`/`GIT_COMMITTER_DATE` for backdated commits). Don't mock git;
  mock only the network (octokit) at the HTTP layer.
- **UI:** `ink-testing-library` frame assertions + snapshots, including
  `--no-color` and non-TTY.
- **Determinism:** any randomness (flavor pick, species) is seeded and asserted.

## Trying it end to end

`docs/manual-tests.md` has copy-paste scenarios that drive the pet into every
mood and life stage. Good for eyeballing a change before you push.
