# M6 — Polish & ship v0.1

**Goal:** a stranger runs `npx gitgotchi` in any repo and meets their pet, zero config. Then people actually hear about it. Launch is a task list here, not an afterthought.

## 1. Commands & polish

- `gitgotchi init` — interactive: name your pet (default suggested from repo name). Re-running offers rename.
- `gitgotchi rename <name>`.
- `gitgotchi --json` — machine-readable state dump (vitals, mood, stage) for scripting/status bars.
- `--help` output reviewed by hand: short, friendly, examples included.
- Cold start audit: `npx gitgotchi` end-to-end < 5s on a medium repo. Lazy-import octokit and satori (only loaded for `card`). Measure and note numbers in PR.

Tests:
- [ ] `--json` output schema-validated (reuse zod schema).
- [ ] `init` flow with mocked stdin: name persisted.
- [ ] `rename` persists and re-render shows new name.

## 2. Packaging

- [ ] `npm pack` inspected: only `dist/`, `README.md`, `LICENSE` shipped.
- [ ] Bin works from a global-style install (`npm i -g ./tarball` smoke test in CI).
- [ ] `files`, `exports`, `engines` fields correct. MIT license.
- [ ] Publish `0.1.0` (with `--provenance` if repo is public).

## 3. README (this *is* the landing page)

- [ ] Hero: terminal GIF (record with `vhs` — script the tape file into the repo at `docs/demo.tape`).
- [ ] The repo's own pet card image.
- [ ] Install one-liner, three usage examples, "how vitals map to your repo" table.
- [ ] FAQ: "does it send data anywhere?" → No. "can it block my CI?" → Never, by design.

## 4. Launch checklist

- [ ] Show HN post drafted: title ("Show HN: Gitgotchi – a Tamagotchi that lives in your repo and gets sick when CI fails"), first comment explaining the health model, honest about v0.1 scope.
- [ ] r/programming + r/git posts.
- [ ] X thread with the card image + GIF.
- [ ] Watch issues for 48h post-launch; fast-patch anything embarrassing (crash on exotic repos) as 0.1.x.

## Definition of Done

- [ ] Fresh machine (or clean Docker container): `npx gitgotchi@0.1.0` works in a random OSS repo, zero config, < 5s.
- [ ] README complete with GIF + card.
- [ ] Published to npm; version tag pushed; GitHub release with the card image.
- [ ] Posted in at least two of the three channels above.
