# M1 — Collectors

**Goal:** `collectSignals(repoPath)` returns a complete, honest `RepoSignals` for any repo, degrading gracefully everywhere.

**Iron rule:** collectors never throw. Any failure → `null` / safe default + debug log.

## Test strategy

Build **real fixture repos** in tmp dirs inside tests using `simple-git`. Do not mock git. Use `GIT_COMMITTER_DATE` / `GIT_AUTHOR_DATE` env vars to create backdated commits for staleness tests. Mock only the network (octokit) at the HTTP layer.

## 1. `src/collectors/git.ts`

Signals: `minutesSinceLastCommit`, `dirtyFileCount`, `localBranchCount`, `staleBranchCount` (no commits > 30 days), `aheadBehind` (null when no upstream).

Tests to write first:
- [ ] Fresh repo, one commit just now → `minutesSinceLastCommit` ≈ 0, everything else 0/1/null.
- [ ] Dirty tree: 2 modified + 1 untracked → `dirtyFileCount === 3`.
- [ ] Branch backdated 31 days → `staleBranchCount === 1`; backdated 29 days → 0.
- [ ] Detached HEAD → returns valid signals, no throw.
- [ ] Empty repo (no commits) → safe defaults, no throw.
- [ ] Not a git repo at all → collector returns null-ish defaults, no throw.

## 2. `src/collectors/todos.ts`

Count `TODO`, `FIXME`, `HACK` markers. Honor `.gitignore`. Hard-exclude: `node_modules`, `dist`, `build`, `.git`, `.gitgotchi`, lockfiles, binary files.

Tests to write first:
- [ ] Fixture tree with known counts per marker → exact counts.
- [ ] Marker inside `node_modules/` and inside `.gitgotchi/` → not counted.
- [ ] Binary file containing the bytes "TODO" → not counted, no crash.
- [ ] Case sensitivity: `todo:` lowercase in a comment → decide and test (spec: count case-insensitive with word boundary).
- [ ] File matched by `.gitignore` → not counted.

## 3. `src/collectors/coverage.ts`

Parse `coverage/lcov.info` (LF/LH lines) and `coverage/coverage-summary.json` (`total.lines.pct`). Prefer summary when both exist. Return `{ linePct, source }` or `null`.

Tests to write first:
- [ ] Fixture lcov with known LF/LH totals → correct pct (weighted across files, not averaged).
- [ ] Fixture coverage-summary.json → correct pct, `source: 'summary'`.
- [ ] Both present → summary wins.
- [ ] Missing dir, empty file, corrupt JSON, lcov with zero LF → `null`, no throw.

## 4. `src/collectors/ci.ts`

GitHub Actions status for the default branch via octokit. Token resolution: `GITGOTCHI_GITHUB_TOKEN` → `GITHUB_TOKEN` → `gh auth token` subprocess → none. No token, no remote, rate-limited, or offline → `null`.

Tests to write first (HTTP mocked):
- [ ] Latest run success → `{ lastRun: 'success', failStreak: 0 }`.
- [ ] Runs [fail, fail, success, ...] newest-first → `failStreak: 2`.
- [ ] Cancelled latest run → `lastRun: 'cancelled'`, streak unaffected by cancelled runs.
- [ ] 403 rate limit → `null`. Network error → `null`. Repo with no workflows → `null`.
- [ ] No token available → returns `null` **without** making any HTTP call.

## 5. `src/collectors/index.ts`

- [ ] `collectSignals(path)` runs all collectors concurrently (`Promise.allSettled`), assembles `RepoSignals`, stamps `timestamp` from injected clock.
- [ ] One collector rejecting does not poison the rest (test with a forced rejection).

## Definition of Done

- [ ] All tests above pass on ubuntu + macos CI.
- [ ] Running `collectSignals` on the gitgotchi repo itself returns a fully populated object (manual smoke script in `scripts/smoke.ts`).
- [ ] No collector can throw: verified by a fuzz-ish test calling each with `/nonexistent`, a plain empty dir, and a file path.
