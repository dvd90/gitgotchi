import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { hasState, load, save, statePaths } from '../../src/state/store.js';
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

  describe('state location', () => {
    it('save writes outside the repo and leaves the working tree untouched', async () => {
      const repo = await makeRepo();
      const before = await readdir(repo);
      await save(repo, await load(repo, clock));

      expect(await readdir(repo)).toEqual(before);
      expect(statePaths(repo).file.startsWith(resolve(repo))).toBe(false);
      expect(existsSync(statePaths(repo).file)).toBe(true);
    });

    it('never creates or edits the repo .gitignore', async () => {
      const repo = await makeRepo();
      const gi = 'node_modules/\n';
      await writeFile(join(repo, '.gitignore'), gi);
      await save(repo, await load(repo, clock));

      expect(await readFile(join(repo, '.gitignore'), 'utf8')).toBe(gi);
    });

    it('is stable per repo path and distinct between repos', async () => {
      const a = await makeRepo();
      const b = await makeRepo();
      expect(statePaths(a).file).toBe(statePaths(a).file);
      expect(statePaths(a).file).not.toBe(statePaths(b).file);
    });

    it('two repos with the same basename get different slots', async () => {
      const parentA = await makeRepo();
      const parentB = await makeRepo();
      const a = join(parentA, 'api');
      const b = join(parentB, 'api');
      await mkdir(a, { recursive: true });
      await mkdir(b, { recursive: true });
      expect(statePaths(a).dir).not.toBe(statePaths(b).dir);
    });

    it('GITGOTCHI_STATE_DIR is used verbatim as the state root', async () => {
      const repo = await makeRepo();
      const root = await makeRepo();
      expect(statePaths(repo, { GITGOTCHI_STATE_DIR: root }).dir.startsWith(root)).toBe(true);
    });

    it('XDG_STATE_HOME gets a gitgotchi segment', async () => {
      const repo = await makeRepo();
      const dir = statePaths(repo, { XDG_STATE_HOME: '/xdg' }).dir;
      expect(dir.startsWith(join('/xdg', 'gitgotchi'))).toBe(true);
    });

    it('reads a legacy in-repo state file, then saves to the new location', async () => {
      const repo = await makeRepo();
      const legacy = join(repo, '.gitgotchi', 'state.json');
      await mkdir(join(repo, '.gitgotchi'), { recursive: true });
      const original = { ...(await load(repo, clock)), name: 'Legacy' };
      await writeFile(legacy, JSON.stringify(original));

      expect((await load(repo, clock)).name).toBe('Legacy');

      await save(repo, await load(repo, clock));
      expect(existsSync(statePaths(repo).file)).toBe(true);
      expect((await load(repo, clock)).name).toBe('Legacy');
    });

    it('external state wins over a stale legacy file', async () => {
      const repo = await makeRepo();
      await mkdir(join(repo, '.gitgotchi'), { recursive: true });
      const base = await load(repo, clock);
      await writeFile(
        join(repo, '.gitgotchi', 'state.json'),
        JSON.stringify({ ...base, name: 'Old' }),
      );
      await save(repo, { ...base, name: 'New' });

      expect((await load(repo, clock)).name).toBe('New');
    });
  });

  describe('hasState', () => {
    it('false for an untouched repo, true after a save', async () => {
      const repo = await makeRepo();
      expect(hasState(repo)).toBe(false);
      await save(repo, await load(repo, clock));
      expect(hasState(repo)).toBe(true);
    });

    it('true when only a legacy in-repo file exists', async () => {
      const repo = await makeRepo();
      await mkdir(join(repo, '.gitgotchi'), { recursive: true });
      await writeFile(join(repo, '.gitgotchi', 'state.json'), '{}');
      expect(hasState(repo)).toBe(true);
    });
  });
});
