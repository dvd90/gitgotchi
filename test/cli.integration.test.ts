import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { main } from '../src/cli.js';
import type { PetState } from '../src/state/types.js';
import { makeRepo, type Fixture } from './helpers/repo.js';

const capture = () => {
  const lines: string[] = [];
  return { io: { out: (l: string) => lines.push(l) }, lines };
};

/** Every assertion here runs main() end to end against a real git repo. */
describe('cli end to end', () => {
  let repo: Fixture;

  // `main()` imports its command modules lazily, so the first command in this
  // file would otherwise pay for transforming the whole Ink/React tree —
  // seconds on a cold Windows runner, inside a timed test. Pay it in a hook.
  beforeAll(async () => {
    await Promise.all([
      import('../src/ui/launch.js'),
      import('../src/commands.js'),
      import('../src/core/session.js'),
      import('../src/share/card.js'),
      import('../src/share/export.js'),
    ]);
  });

  afterEach(async () => {
    await repo?.cleanup();
  });

  const setup = async () => {
    repo = await makeRepo();
    await repo.write('index.ts', 'export const hi = 1;\n');
    await repo.commit('feat: first');
    return repo.path;
  };

  const json = async (path: string): Promise<PetState> => {
    const { io, lines } = capture();
    expect(await main(['--json'], io, path)).toBe(0);
    return JSON.parse(lines[0]!) as PetState;
  };

  it('status renders a plain block through the injected io, not console', async () => {
    const path = await setup();
    const { io, lines } = capture();

    expect(await main([], io, path)).toBe(0);
    const text = lines.join('\n');
    expect(text).toContain('Byte');
    expect(text).toContain('health');
    expect(text).toContain('hunger');
  });

  it('greets a brand new pet once, then stops', async () => {
    const path = await setup();
    const first = capture();
    await main([], first.io, path);
    expect(first.lines.join('\n')).toContain('An egg appeared');

    const second = capture();
    await main([], second.io, path);
    expect(second.lines.join('\n')).not.toContain('An egg appeared');
  });

  it('--json emits one parseable line and counts a check-in each run', async () => {
    const path = await setup();
    expect((await json(path)).lifetime.checkIns).toBe(1);
    expect((await json(path)).lifetime.checkIns).toBe(2);
  });

  it('card performs a real check-in instead of reporting stale state', async () => {
    const path = await setup();
    const out = join(path, 'card.svg');
    const { io, lines } = capture();

    expect(await main(['card', '-o', out], io, path)).toBe(0);
    expect(lines).toEqual([`Saved ${out}`]); // one message, one argument
    expect(existsSync(out)).toBe(true);

    // The card advanced the pet: --json now sees the second check-in, not the first.
    expect((await json(path)).lifetime.checkIns).toBe(2);
  });

  it('card writes the SVG to stdout when out is "-"', async () => {
    const path = await setup();
    const { io, lines } = capture();

    expect(await main(['card', '-o', '-'], io, path)).toBe(0);
    expect(lines[0]).toContain('<svg');
    expect(existsSync(join(path, 'gitgotchi-card.svg'))).toBe(false);
  });

  it('renders identical bytes across runs while the pet is unchanged', async () => {
    const path = await setup();
    const a = join(path, 'a.svg');
    const b = join(path, 'b.svg');

    await main(['card', '-o', a], capture().io, path);
    await main(['card', '-o', b], capture().io, path);

    // What makes the "commit the card" workflow quiet instead of churning.
    expect(await readFile(a, 'utf8')).toBe(await readFile(b, 'utf8'));
  });

  it('card renders the renamed pet', async () => {
    const path = await setup();
    await main(['rename', 'Pixel'], capture().io, path);
    const out = join(path, 'card.svg');
    await main(['card', '-o', out], capture().io, path);

    expect(await readFile(out, 'utf8')).toContain('Pixel');
  });

  it('a flag missing its value says so instead of silently defaulting', async () => {
    const path = await setup();

    const card = capture();
    expect(await main(['card', '-o'], card.io, path)).toBe(0);
    expect(card.lines.join('\n')).toContain('-o');
    expect(existsSync(join(path, 'gitgotchi-card.svg'))).toBe(false);

    const watch = capture();
    expect(await main(['watch', '-i'], watch.io, path)).toBe(0);
    expect(watch.lines.join('\n')).toContain('-i');

    const bad = capture();
    expect(await main(['watch', '-i', 'soon'], bad.io, path)).toBe(0);
    expect(bad.lines.join('\n')).toContain('soon');
  });

  it('--report writes the JSON to a file while stdout keeps the human block', async () => {
    const path = await setup();
    const report = join(path, 'pet.json');
    const { io, lines } = capture();

    expect(await main(['--report', report], io, path)).toBe(0);
    expect(lines.join('\n')).toContain('Byte');

    const state = JSON.parse(await readFile(report, 'utf8')) as PetState;
    expect(state.lifetime.checkIns).toBe(1);
    // One invocation, one check-in — the report must not cost a second tick.
    expect((await json(path)).lifetime.checkIns).toBe(2);
  });

  it('--report and --card share a single check-in', async () => {
    const path = await setup();
    const report = join(path, 'pet.json');
    const card = join(path, 'pet.svg');

    expect(await main(['--report', report, '--card', card], capture().io, path)).toBe(0);

    const state = JSON.parse(await readFile(report, 'utf8')) as PetState;
    expect(state.lifetime.checkIns).toBe(1);
    expect(await readFile(card, 'utf8')).toContain('<svg');
    expect((await json(path)).lifetime.checkIns).toBe(2);
  });

  it('--report without a path says so', async () => {
    const path = await setup();
    const { io, lines } = capture();
    expect(await main(['--report'], io, path)).toBe(0);
    expect(lines.join('\n')).toContain('--report');
  });

  it('sanitizes a hostile pet name before it reaches the terminal or a card', async () => {
    const path = await setup();
    const esc = String.fromCharCode(27);
    const { io, lines } = capture();

    await main(['rename', `${esc}]0;pwned${String.fromCharCode(7)}Evil`], io, path);
    expect(lines.join('\n')).not.toContain(esc);

    const out = join(path, 'card.svg');
    await main(['card', '-o', out], capture().io, path);
    const svg = await readFile(out, 'utf8');
    expect(svg).not.toContain(esc);
    expect((await json(path)).name).not.toContain(esc);
  });

  it('never writes into the repo working tree', async () => {
    const path = await setup();
    await main([], capture().io, path);
    await main(['--json'], capture().io, path);
    await main(['rename', 'Pixel'], capture().io, path);

    expect(await repo.git.status().then((s) => s.isClean())).toBe(true);
    expect(existsSync(join(path, '.gitgotchi'))).toBe(false);
  });
});
