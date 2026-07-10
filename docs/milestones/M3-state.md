# M3 — State store

**Goal:** bulletproof persistence at `.gitgotchi/state.json`. The pet must survive crashes, corruption, and schema changes — and must never require the user to think about any of this.

## 1. `src/state/store.ts`

- `load(repoPath, clock)`:
  - Missing file/dir → return a **newborn** `PetState` (egg, default name "Byte", species from `pickSpecies`).
  - Valid JSON + valid schema → return it (run migrations if `schemaVersion` is older).
  - Corrupt JSON or schema-invalid → copy the broken file to `state.json.bak`, log one debug line, return newborn. Never crash, never silently overwrite without the `.bak`.
- `save(repoPath, state)`:
  - **Atomic:** write to `state.json.tmp` in the same dir, then `fs.rename`. 
  - Creates `.gitgotchi/` if missing.
  - On first save: append `.gitgotchi/` to the repo's `.gitignore` if not already present (create `.gitignore` if absent). Idempotent.

## 2. `src/state/history.ts`

- `pushSnapshot(state, snapshot)`: append, keep last **50**, oldest dropped.
- Snapshot = `{ timestamp, vitals, mood }`.

## Tests to write first

- [ ] Missing everything → newborn with correct species for the repo key.
- [ ] Round trip: save → load → deep-equal.
- [ ] Corrupt JSON (`{"pet": tru`) → `.bak` exists with original bytes, load returns newborn.
- [ ] Schema-invalid but valid JSON → same `.bak` path.
- [ ] Migration: fixture v0-shaped file (invent a plausible older shape) → migrated to v1, no data loss for shared fields.
- [ ] Atomicity: simulate crash by making `rename` throw after tmp write → original `state.json` untouched; no partial file left behind matters (tmp cleaned on next save).
- [ ] `.gitignore` handling: absent → created with entry; present without entry → appended once; present with entry → unchanged byte-for-byte; called twice → still one entry.
- [ ] History ring: push 55 snapshots → length 50, first 5 gone, order preserved.

## Definition of Done

- [ ] All above green on CI (both OSes — path handling matters).
- [ ] `kill -9` scenario reasoned through in PR description: at no point can `state.json` contain partial JSON.
