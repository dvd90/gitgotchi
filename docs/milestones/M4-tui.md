# M4 — TUI (Ink)

**Goal:** the pet is alive on screen and looks *good*. This milestone is done when a failing test in a fixture repo visibly sickens the pet within one refresh.

## 1. Sprites — `src/ui/sprites/`

- Sprite frames are **plain TS objects**: `Record<Species, Record<Stage, Record<Mood, [string, string]>>>` — two frames per state for a blink/idle animation.
- v1 ships **1 species × 3 stages (egg, baby, kid) × 7 moods = 21 sprite pairs**. Egg ignores mood (same sprite, maybe a wobble when critical).
- Sprite dimensions: max 12 cols × 6 rows so they fit an 80×24 terminal with HUD.
- Design direction: chunky, expressive, minimal — think original Tamagotchi LCD. Eyes carry the mood.

Tests:
- [ ] Meta-test: every (species, stage, mood) combination resolves to exactly 2 frames, all frames ≤ 12×6, all lines within a frame equal width (padded).
- [ ] Snapshot test per mood at stage "kid".

## 2. `src/ui/Hud.tsx`

- Four labeled bars (`❤ health`, `🍖 hunger`, `✨ hygiene`, `👥 social`) rendered as `█░` (10 cells), value right-aligned.
- Flavor line under the sprite. Pet name + stage + age ("Byte · kid · day 12") on top.
- Color rules: bar ≥ 70 green, 30–69 yellow, < 30 red. Must degrade under `--no-color` / non-TTY to plain text.

Tests (ink-testing-library):
- [ ] Bar cell math: 0, 15, 50, 100 → expected `█` counts (boundary: 5 → 1 cell? define rounding, test it).
- [ ] Full HUD snapshot for a fixture state, with color and with `--no-color`.

## 3. `src/ui/App.tsx` + `src/cli.ts` wiring

- `gitgotchi` (no args): one-shot — collect → decay → engine → save → render once → exit 0.
- `gitgotchi watch`: same loop every 60s (`--interval <s>` to override, min 10). Frame alternates every ~800ms for idle animation between refreshes. `q` or Ctrl-C exits cleanly (state saved).
- Non-TTY / piped output: render a single plain-text block (no animation, no color). Never break in CI logs.
- First run ever in a repo: brief hatching message ("An egg appeared in <repo>… it's watching your commits.").

Tests:
- [ ] One-shot render snapshot from a fully mocked collect result.
- [ ] Watch mode: with injected fake timers, two ticks → collectors called twice, state saved twice.
- [ ] Non-TTY snapshot.
- [ ] Sick transition test: fixture signals flip from healthy → CI failing between ticks → sprite mood changes to `sick` on next frame.

## Definition of Done

- [ ] Runs beautifully in the gitgotchi repo itself (screenshot in PR).
- [ ] All snapshots green on CI including `--no-color` and non-TTY.
- [ ] `gitgotchi watch` for 5 minutes: no memory growth (heap snapshot sanity check in PR notes), Ctrl-C exits 0 with state saved.
