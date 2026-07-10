import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initPet, jsonDump, renamePet } from '../src/commands.js';
import { load } from '../src/state/store.js';
import { PetStateSchema } from '../src/state/schemas.js';
import type { Collectors } from '../src/collectors/index.js';

const clock = () => 1_700_000_000_000;

const nullishCollectors = (): Collectors => ({
  git: async () => ({
    minutesSinceLastCommit: 10,
    dirtyFileCount: 0,
    localBranchCount: 1,
    staleBranchCount: 0,
    aheadBehind: null,
  }),
  todos: async () => ({ todo: 0, fixme: 0, hack: 0 }),
  coverage: async () => null,
  ci: async () => null,
});

describe('management commands', () => {
  const dirs: string[] = [];
  const tmp = async () => {
    const d = await mkdtemp(join(tmpdir(), 'gitgotchi-cmd-'));
    dirs.push(d);
    return d;
  };
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
  });

  it('rename persists the new name', async () => {
    const repo = await tmp();
    await renamePet(repo, 'Pixel', clock);
    expect((await load(repo, clock)).name).toBe('Pixel');
  });

  it('init persists the answered name (mocked stdin)', async () => {
    const repo = await tmp();
    const ask = vi.fn(async () => 'Gizmo');
    const pet = await initPet(repo, { ask, clock });
    expect(pet.name).toBe('Gizmo');
    expect((await load(repo, clock)).name).toBe('Gizmo');
  });

  it('init falls back to the suggestion when the answer is blank', async () => {
    const repo = await tmp();
    const ask = vi.fn(async (_q: string, suggested: string) => {
      expect(suggested).toBe(join(repo).split('/').pop()); // repo folder name
      return '   ';
    });
    const pet = await initPet(repo, { ask, clock });
    expect(pet.name).toBe(join(repo).split('/').pop());
  });

  it('--json dump is valid against the PetState schema', async () => {
    const repo = await tmp();
    const state = await jsonDump(repo, { clock, collectors: nullishCollectors() });
    const roundTripped = PetStateSchema.parse(JSON.parse(JSON.stringify(state)));
    expect(roundTripped.name).toBe('Byte');
    expect(roundTripped.lifetime.checkIns).toBe(1);
  });
});
