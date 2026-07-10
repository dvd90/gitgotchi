# M5 — Share card

**Goal:** `gitgotchi card` produces a beautiful, postable image. This is the distribution engine of the whole project — treat the design with the same seriousness as the code.

## 1. `src/share/card.tsx`

- satori JSX template → SVG, 1200×630 (social card ratio).
- Contents: sprite (rendered as styled monospace text), pet name + stage + age, repo name, four stat bars, current mood flavor line, streak line ("day N of green CI") when available, subtle footer with project URL.
- Dark background, mood-tinted accent color (same color rules as the TUI bars).
- Deterministic: same state → same SVG bytes (fonts embedded, no timestamps in output — age is derived from injected clock).

## 2. `src/share/export.ts`

- `gitgotchi card [-o path]` → SVG to `./gitgotchi-card.svg` by default.
- `--png`: convert via `sharp` **only if installed** (optional peer dep). Absent → one friendly line suggesting `npm i -g sharp` or using the SVG, exit 0.

## Tests to write first

- [ ] SVG snapshot per mood (7 snapshots) from fixture states.
- [ ] Determinism: render twice → identical bytes.
- [ ] Output path: default, `-o custom.svg`, `-o nested/dir/card.svg` (creates dirs).
- [ ] `--png` without sharp → friendly message, exit 0, no file.
- [ ] `--png` with sharp mocked → sharp called with the SVG buffer.
- [ ] Long repo/pet names truncate with ellipsis, never overflow the card (snapshot with a 60-char repo name).

## Definition of Done

- [ ] Card of the gitgotchi repo's own pet added to the README.
- [ ] All snapshots green.
- [ ] Card looks good posted in an X/Slack preview (manual check, screenshot in PR).
