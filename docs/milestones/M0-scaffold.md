# M0 — Scaffold & Contracts

**Goal:** a compiling, CI-green skeleton with every core type defined and schema-tested. No features.

## Tasks

1. Init repo tooling:
   - `package.json` (ESM, `"bin": { "gitgotchi": "dist/cli.js" }`, Node ≥ 20 engines field)
   - TypeScript strict config, Vitest, ESLint + Prettier
   - GitHub Actions workflow: typecheck → lint → test (Node 20 + 22 matrix, ubuntu + macos)
   - `claude-code-action` PR review workflow
2. Create the directory skeleton from `PLAN.md §3` with empty/stub modules.
3. Write all core types **exactly as specified in `PLAN.md §4`**:
   - `src/collectors/types.ts` → `RepoSignals`
   - `src/state/types.ts` → `VitalStats`, `Mood`, `PetState`, `Snapshot`
4. Write zod schemas mirroring every persisted type (`src/state/schemas.ts`).
5. Minimal `src/cli.ts` that parses `--version` and `--help` (use `commander` or hand-rolled — keep deps minimal).

## Tests to write first (TDD)

- [ ] Schema round-trip: `PetStateSchema.parse(JSON.parse(JSON.stringify(validState)))` equals input, for a fixture newborn state and a fixture mid-life state.
- [ ] Schema rejection: missing `schemaVersion`, negative vitals, vitals > 100, unknown mood → all throw ZodError.
- [ ] `Snapshot` ring-buffer type accepts exactly the fields in the spec, nothing extra (`.strict()`).
- [ ] CLI: `--version` prints the package.json version; unknown flag prints one friendly line and exits 0 (ambient principle: never exit non-zero).

## Definition of Done

- [ ] `npm test`, `npm run typecheck`, `npm run lint` all pass locally and in CI.
- [ ] CI green on both OSes and Node versions.
- [ ] `npx tsx src/cli.ts --version` prints the version.
- [ ] No `any` anywhere; no default exports except CLI entry.
- [ ] `.gitgotchi/` added to `.gitignore`.
