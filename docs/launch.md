# Launch checklist & post drafts

> Copy for the v0.1 launch. Nothing here is auto-posted — pull the triggers by hand.

## Pre-flight

- [ ] `npm run test && npm run typecheck && npm run lint` green
- [ ] `npm run build` then `node dist/cli.js` works in a random OSS repo (cold, < 5s)
- [ ] `npx gitgotchi@0.1.0` works on a fresh machine / clean container, zero config
- [ ] README renders with the card image + demo GIF (`vhs docs/demo.tape`)
- [ ] `npm publish --access public --provenance` (repo is public)
- [ ] `git tag v0.1.0 && git push --tags`; GitHub release with the card image

## Show HN

**Title:** Show HN: Gitgotchi – a Tamagotchi that lives in your repo and gets sick when CI fails

**First comment:**
> I wanted repo health to be *felt*, not read off a dashboard. Gitgotchi is a
> tiny creature that lives in your terminal; its vitals are a pure function of
> local git signals plus optional CI/coverage:
>
> - hunger = commit recency (commits are food; it starves at ~7 days)
> - hygiene = TODO/FIXME/HACK density
> - social = stale branches + unpushed work
> - health = CI green streak + coverage
>
> It's deliberately **not** a linter: it never blocks, never exits non-zero,
> never nags. The only feedback is the pet's face. Zero config — `npx gitgotchi`
> in any git repo draws a living creature in a few seconds using only local
> signals; CI/coverage are progressive enhancements. No account, no server, no
> telemetry; state is a gitignored JSON file.
>
> v0.1 is honest about scope: 1 species, 3 visible stages, a share-card export.
> The engine is 100% pure functions so a menu-bar app can reuse it later.
> Feedback welcome, especially crashes on exotic repos — I'll fast-patch.

## r/programming and r/git

**Title:** I made a Tamagotchi that lives in your git repo and gets sick when CI fails

Short body: the vitals table from the README + the card image + one honest line
about v0.1 scope. Link to repo. Avoid overclaiming.

## X thread

1. your repo now has a pet. it gets hungry when you stop committing, grubby when
   the TODOs pile up, and visibly sick when CI goes red. `npx gitgotchi` 🥚
   [card image + demo GIF]
2. it's a status *toy*, not a linter. never blocks, never fails your build,
   never nags. zero config, all local, no telemetry.
3. the whole game engine is pure functions — same repo state in, byte-identical
   pet out. open source, MIT. [repo link]

## Post-launch

- [ ] Watch issues for 48h; fast-patch crashes as 0.1.x.
- [ ] Note the most-requested feature for the M7+ backlog.
