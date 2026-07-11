# 🥚 Gitgotchi

A codebase Tamagotchi that lives in your terminal. Its health, mood, and looks
are a direct reflection of the git repo it lives in. Fresh commits feed it.
Failing CI makes it sick. Stale branches make it lonely. Climbing coverage makes
it grow up.

It is an **ambient status toy, not a linter.** It never blocks, never exits
non-zero, never nags. The pet's face is the only feedback.

```
npx gitgotchi
```

![Gitgotchi share card](docs/gitgotchi-card.svg)

## Quick start

```bash
npx gitgotchi          # meet your pet (one-shot)
npx gitgotchi watch    # live view, refreshes every 60s
npx gitgotchi card     # export a share card SVG (add --png if you have sharp)
npx gitgotchi init     # name your pet
npx gitgotchi --json   # machine-readable state, for status bars
```

Zero config. Runs in any git repo using only local signals (git + grep). CI and
coverage are automatic bonuses when available.

## How your repo maps to your pet

| Vital          | Goes up when…                         | Goes down when…                           |
| -------------- | ------------------------------------- | ----------------------------------------- |
| ❤ **health**   | CI is green, coverage is high         | CI keeps failing, coverage is low         |
| 🍖 **hunger**  | you commit often ("commits are food") | the repo goes quiet (starving at ~7 days) |
| ✨ **hygiene** | few TODO/FIXME/HACK markers           | markers pile up                           |
| 👥 **social**  | branches are fresh, work is pushed    | branches go stale, work sits unpushed     |

The lowest vital sets the mood: `thriving`, `content`, `hungry`, `grubby`,
`lonely`, `sick`, or `critical`. The pet grows egg → baby → kid → adult → elder
as you keep showing up.

## FAQ

**Does it send my data anywhere?** No. No account, no server, no telemetry.
State lives in `.gitgotchi/state.json` (added to your `.gitignore` automatically).

**Can it block or fail my build?** Never, by design. It always exits 0 and never
lectures. Guilt is delivered exclusively through sad eyes.

**Does it need a GitHub token?** No. CI status is a progressive enhancement —
if a token is available (`gh auth token` or `GITHUB_TOKEN`) it reads Actions
status; otherwise it just uses local signals.

**PNG cards?** `gitgotchi card --png` works if the optional `sharp` peer is
installed; otherwise you get a clean SVG and a friendly note.

## Development

```bash
npm install
npm test            # vitest
npm run typecheck
npm run lint
```

The engine (`src/engine/**`) is 100% pure functions (clock and RNG injected) so
the entire game logic is testable without a filesystem, a repo, or a terminal.

## License

MIT © David Sellam
