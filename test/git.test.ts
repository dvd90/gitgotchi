import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { collectGit } from '../src/collectors/git.js';
import { makeRepo, type Fixture } from './helpers/repo.js';

const DAY = 24 * 60 * 60 * 1000;
const now = () => Date.now();

describe('collectGit', () => {
  const fixtures: Fixture[] = [];
  const track = (f: Fixture) => {
    fixtures.push(f);
    return f;
  };
  afterEach(async () => {
    await Promise.all(fixtures.splice(0).map((f) => f.cleanup()));
  });

  it('fresh repo, one commit just now → ~0 minutes, clean, 1 branch', async () => {
    const repo = track(await makeRepo());
    await repo.write('a.txt', 'hi');
    await repo.commit('init');

    const git = await collectGit(repo.path, now);
    expect(git).not.toBeNull();
    expect(git!.minutesSinceLastCommit).toBeLessThan(2);
    expect(git!.dirtyFileCount).toBe(0);
    expect(git!.localBranchCount).toBe(1);
    expect(git!.staleBranchCount).toBe(0);
    expect(git!.aheadBehind).toBeNull();
  });

  it('dirty tree: 2 modified + 1 untracked → dirtyFileCount === 3', async () => {
    const repo = track(await makeRepo());
    await repo.write('a.txt', 'a');
    await repo.write('b.txt', 'b');
    await repo.commit('init');
    await repo.write('a.txt', 'a2');
    await repo.write('b.txt', 'b2');
    await repo.write('c.txt', 'new');

    const git = await collectGit(repo.path, now);
    expect(git!.dirtyFileCount).toBe(3);
  });

  it('branch backdated 31 days → staleBranchCount 1; 29 days → 0', async () => {
    const repo = track(await makeRepo());
    await repo.write('a.txt', 'a');
    await repo.commit('init');

    await repo.git.checkoutLocalBranch('stale');
    await repo.commit('stale work', new Date(now() - 31 * DAY));
    await repo.git.checkout('main');

    let git = await collectGit(repo.path, now);
    expect(git!.staleBranchCount).toBe(1);

    // Move the stale branch tip to 29 days → no longer stale.
    await repo.git.checkout('stale');
    await repo.commit('fresher', new Date(now() - 29 * DAY));
    await repo.git.checkout('main');
    git = await collectGit(repo.path, now);
    expect(git!.staleBranchCount).toBe(0);
  });

  it('detached HEAD → valid signals, no throw', async () => {
    const repo = track(await makeRepo());
    await repo.write('a.txt', 'a');
    await repo.commit('init');
    const sha = (await repo.git.revparse(['HEAD'])).trim();
    await repo.git.checkout(sha);

    const git = await collectGit(repo.path, now);
    expect(git).not.toBeNull();
    expect(git!.minutesSinceLastCommit).toBeGreaterThanOrEqual(0);
  });

  it('empty repo (no commits) → safe defaults, no throw', async () => {
    const repo = track(await makeRepo());
    const git = await collectGit(repo.path, now);
    expect(git).not.toBeNull();
    expect(git!.dirtyFileCount).toBe(0);
    expect(git!.staleBranchCount).toBe(0);
    expect(git!.aheadBehind).toBeNull();
  });

  it('not a git repo → null, no throw', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gitgotchi-plain-'));
    await writeFile(join(dir, 'x.txt'), 'x');
    try {
      expect(await collectGit(dir, now)).toBeNull();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
