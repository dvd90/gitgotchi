import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { simpleGit, type SimpleGit } from 'simple-git';

export interface Fixture {
  path: string;
  git: SimpleGit;
  /** Commit all staged/working changes with an optional backdated timestamp. */
  commit: (message: string, date?: Date) => Promise<void>;
  write: (relPath: string, content: string) => Promise<void>;
  cleanup: () => Promise<void>;
}

/** Create an initialized git repo in a fresh tmp dir. No commits yet. */
export async function makeRepo(): Promise<Fixture> {
  const path = await mkdtemp(join(tmpdir(), 'gitgotchi-'));
  const git = simpleGit(path);
  await git.init(['--initial-branch=main']);
  await git.addConfig('user.email', 'pet@gitgotchi.dev');
  await git.addConfig('user.name', 'Gitgotchi Test');
  // Deterministic default branch name across git versions.
  await git.raw(['symbolic-ref', 'HEAD', 'refs/heads/main']).catch(() => {});

  const write = (relPath: string, content: string) => writeFile(join(path, relPath), content);

  const commit = async (message: string, date?: Date) => {
    await git.add('.');
    // Minimal env only: simple-git rejects inherited GIT_EDITOR/PAGER/etc.
    const env: Record<string, string> = {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? '',
    };
    // …but git on Windows cannot start without these.
    if (process.platform === 'win32') {
      for (const key of ['SystemRoot', 'TEMP', 'TMP', 'USERPROFILE', 'PATHEXT', 'ComSpec']) {
        const value = process.env[key];
        if (value) env[key] = value;
      }
    }
    if (date) {
      const iso = date.toISOString();
      env.GIT_AUTHOR_DATE = iso;
      env.GIT_COMMITTER_DATE = iso;
    }
    await git.env(env).commit(message, { '--allow-empty': null });
  };

  return {
    path,
    git,
    write,
    commit,
    cleanup: () => rm(path, { recursive: true, force: true }),
  };
}
