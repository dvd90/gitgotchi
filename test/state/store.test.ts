import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { load, save, statePaths } from '../../src/state/store.js';
import { pickSpecies } from '../../src/engine/evolution.js';
import type { PetState } from '../../src/state/types.js';

const clock = () => 1_700_000_000_000;

describe('store', () => {
  const dirs: string[] = [];
  const makeRepo = async () => {
    const d = await mkdtemp(join(tmpdir(), 'gitgotchi-store-'));
    dirs.push(d);
    return d;
  };
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
  });

  it('missing everything → newborn with the repo-keyed species', async () => {
    const repo = await makeRepo();
    const state = await load(repo, clock);
    expect(state.schemaVersion).toBe(1);
    expect(state.stage).toBe('egg');
    expect(state.name).toBe('Byte');
    expect(state.born).toBe(clock());
    expect(state.species).toBe(pickSpecies(resolve(repo)));
  });

  it('round trips: save → load → deep equal', async () => {
    const repo = await makeRepo();
    const original = await load(repo, clock);
    const mutated: PetState = {
      ...original,
      name: 'Pixel',
      lifetime: { ...original.lifetime, checkIns: 7 },
    };
    await save(repo, mutated);
    expect(await load(repo, clock)).toEqual(mutated);
  });

  it('corrupt JSON → .bak has original bytes, load returns newborn', async () => {
    const repo = await makeRepo();
    const { dir, file, bak } = statePaths(repo);
    await mkdir(dir, { recursive: true });
    const garbage = '{"pet": tru';
    await writeFile(file, garbage);

    const state = await load(repo, clock);
    expect(state.stage).toBe('egg');
    expect(existsSync(bak)).toBe(true);
    expect(await readFile(bak, 'utf8')).toBe(garbage);
  });

  it('schema-invalid but valid JSON → .bak + newborn', async () => {
    const repo = await makeRepo();
    const { dir, file, bak } = statePaths(repo);
    await mkdir(dir, { recursive: true });
    const bad = JSON.stringify({ schemaVersion: 1, name: 'X', vitals: { health: 999 } });
    await writeFile(file, bad);

    const state = await load(repo, clock);
    expect(state.stage).toBe('egg');
    expect(await readFile(bak, 'utf8')).toBe(bad);
  });

  it('migrates a v0-shaped file to v1 without losing shared fields', async () => {
    const repo = await makeRepo();
    const { dir, file } = statePaths(repo);
    await mkdir(dir, { recursive: true });
    // v0: no schemaVersion, no lifetime/history.
    const v0 = {
      name: 'Legacy',
      species: 'blob',
      stage: 'kid',
      born: 111,
      vitals: { health: 80, hunger: 70, hygiene: 60, social: 50 },
      mood: 'content',
    };
    await writeFile(file, JSON.stringify(v0));

    const state = await load(repo, clock);
    expect(state.schemaVersion).toBe(1);
    expect(state.name).toBe('Legacy');
    expect(state.stage).toBe('kid');
    expect(state.born).toBe(111);
    expect(state.vitals).toEqual(v0.vitals);
    expect(state.lifetime).toEqual({ checkIns: 0, bestCoverage: 0, longestGreenStreak: 0 });
    expect(state.history).toEqual([]);
  });

  it('atomic save: rename throwing leaves the original state.json untouched', async () => {
    const repo = await makeRepo();
    const first = await load(repo, clock);
    await save(repo, first);
    const { file } = statePaths(repo);
    const before = await readFile(file, 'utf8');

    const boom = async () => {
      throw new Error('crash mid-rename');
    };
    await expect(save(repo, { ...first, name: 'Ghost' }, { rename: boom })).rejects.toThrow();
    expect(await readFile(file, 'utf8')).toBe(before); // unchanged
  });

  describe('.gitignore handling', () => {
    const entry = '.gitgotchi/';
    it('absent → created with the entry', async () => {
      const repo = await makeRepo();
      await save(repo, await load(repo, clock));
      expect(await readFile(join(repo, '.gitignore'), 'utf8')).toContain(entry);
    });

    it('present without entry → appended once; called twice → still one', async () => {
      const repo = await makeRepo();
      await writeFile(join(repo, '.gitignore'), 'node_modules/\n');
      await save(repo, await load(repo, clock));
      await save(repo, await load(repo, clock));
      const gi = await readFile(join(repo, '.gitignore'), 'utf8');
      expect(gi.match(/\.gitgotchi\//g)).toHaveLength(1);
      expect(gi).toContain('node_modules/');
    });

    it('present with entry → byte-for-byte unchanged', async () => {
      const repo = await makeRepo();
      const gi = 'dist/\n.gitgotchi/\n';
      await writeFile(join(repo, '.gitignore'), gi);
      await save(repo, await load(repo, clock));
      expect(await readFile(join(repo, '.gitignore'), 'utf8')).toBe(gi);
    });
  });
});
