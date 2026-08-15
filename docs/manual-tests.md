# Manual test playbook

Hands-on scenarios that drive Byte into every mood, stage, and edge case. Every
command here is verified to produce the stated result on macOS + zsh.

## Setup

```bash
npm run build
GG="$PWD/dist/cli.js"   # run the built CLI from any repo
```

## See every sprite (no state needed)

```bash
node -e "import('$PWD/dist/ui/sprites/index.js').then(({getSprite})=>{for(const s of ['egg','baby','kid'])for(const m of ['thriving','content','hungry','grubby','lonely','sick','critical']){console.log('— '+s+' / '+m+' —');console.log(getSprite('x',s,m)[0])}})"
```

The egg is mood-independent by design; baby and kid show the mood face.

## Moods, end to end

Byte is an **egg** until 3 check-ins, then a **baby**. Each `node "$GG"` run is
one check-in, so these run it three times to reach the baby and show the face.

```bash
# content — fresh repo, recent commit
d=$(mktemp -d); cd "$d"; git init -q; git commit -q --allow-empty -m hi
node "$GG"; node "$GG"; node "$GG"                     # ◡ smile

# hungry — last commit 5 days ago
d=$(mktemp -d); cd "$d"; git init -q
D=$(date -v-5d '+%Y-%m-%dT%H:%M:%S')
GIT_AUTHOR_DATE="$D" GIT_COMMITTER_DATE="$D" git commit -q --allow-empty -m old
node "$GG"; node "$GG"; node "$GG"                     # hunger ~28, "eyes the commit log and sighs"

# grubby — TODO/FIXME/HACK markers
d=$(mktemp -d); cd "$d"; git init -q
printf '// TODO a\n// TODO b\n// FIXME c\n// HACK d\n// FIXME e\n// HACK f\n' > code.js
git add -A; git commit -q -m t
node "$GG"; node "$GG"; node "$GG"                     # hygiene lowest, "muddy FIXME prints"

# lonely — 3 stale branches (>30 days)
d=$(mktemp -d); cd "$d"; git init -q; git commit -q --allow-empty -m base
base=$(git branch --show-current); OLD=$(date -v-40d '+%Y-%m-%dT%H:%M:%S')
for i in 1 2 3; do git checkout -q -b stale$i; GIT_AUTHOR_DATE="$OLD" GIT_COMMITTER_DATE="$OLD" git commit -q --allow-empty -m old; git checkout -q "$base"; done
node "$GG"; node "$GG"; node "$GG"                     # social 55, "pushed nothing today"

# critical — 60 markers drive hygiene to 0
d=$(mktemp -d); cd "$d"; git init -q; yes '// TODO' | head -60 > t.js; git add -A; git commit -q -m t
node "$GG"; node "$GG"; node "$GG"                     # hygiene 0, "blanket fort / survival mode"
```

`sick` is the one mood you can't force locally — it needs failing GitHub Actions
(a real remote + `gh auth token` + red runs).

## Grow up to a kid

```bash
d=$(mktemp -d); cd "$d"; git init -q; git commit -q --allow-empty -m base
mkdir coverage; echo '{"total":{"lines":{"pct":75}}}' > coverage/coverage-summary.json
for i in $(seq 1 20); do node "$GG" >/dev/null; done   # 20 check-ins + coverage ≥ 50
node "$GG"                                              # "Byte · kid", antennae + feet
```

## Commands

```bash
cd "$d"                          # any scenario repo above
node "$GG" watch -i 10           # live view; press q or Ctrl-C to exit cleanly
node "$GG" card                  # writes ./gitgotchi-card.svg — open it
node "$GG" card --png            # friendly "needs sharp" note when sharp is absent
node "$GG" --json | jq .         # machine-readable state
node "$GG" rename Pixel          # "Your pet is now Pixel."
node "$GG" | cat                 # non-TTY: plain block, no color/animation
```

## Robustness (the promises)

```bash
node "$GG" totally-bogus; echo "exit=$?"      # friendly line, exit=0 (never non-zero)

# State lives outside the repo. Point it somewhere disposable to poke at it:
export GITGOTCHI_STATE_DIR="$(mktemp -d)"
node "$GG" >/dev/null
slot="$(ls "$GITGOTCHI_STATE_DIR")"
echo '{bad json' > "$GITGOTCHI_STATE_DIR/$slot/state.json"
node "$GG"; ls "$GITGOTCHI_STATE_DIR/$slot"   # recovers to egg, keeps state.json.bak

git -C "$d" status --porcelain                # empty: the repo is never written to
ls -a "$d" | grep -c .gitgotchi || true       # 0: no state dir inside the repo
```

## One run, one check-in

```bash
node "$GG" --report pet.json --card pet.svg   # block on stdout, JSON + SVG on disk
jq .lifetime.checkIns pet.json                # goes up by exactly 1 per invocation
node "$GG" card -o - | head -1                # SVG straight to stdout
node "$GG" card -o; echo "exit=$?"            # friendly line about -o, exit=0
node "$GG" watch -i nope; echo "exit=$?"      # friendly line about -i, exit=0
```
