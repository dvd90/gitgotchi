import { copyFile, mkdir, readFile, rename as fsRename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pickSpecies } from '../engine/evolution.js';
import { PetStateSchema } from './schemas.js';
import type { PetState } from './types.js';

const GITIGNORE_ENTRY = '.gitgotchi/';

export interface StatePaths {
  dir: string;
  file: string;
  tmp: string;
  bak: string;
}

export function statePaths(repoPath: string): StatePaths {
  const dir = join(repoPath, '.gitgotchi');
  const file = join(dir, 'state.json');
  return { dir, file, tmp: `${file}.tmp`, bak: `${file}.bak` };
}

/** A fresh egg. Species is deterministic per repo. */
export function newbornState(repoKey: string, clock: () => number): PetState {
  return {
    schemaVersion: 1,
    name: 'Byte',
    // ponytail: key on absolute path; switch to remote URL if species should
    // survive across clones.
    species: pickSpecies(repoKey),
    stage: 'egg',
    born: clock(),
    vitals: { health: 70, hunger: 100, hygiene: 100, social: 100 },
    mood: 'content',
    lifetime: { checkIns: 0, bestCoverage: 0, longestGreenStreak: 0 },
    history: [],
  };
}

/**
 * Load the pet. Missing → newborn. Corrupt or schema-invalid → back the broken
 * file up to state.json.bak and return a newborn. Never throws, never silently
 * overwrites without a .bak.
 */
export async function load(repoPath: string, clock: () => number): Promise<PetState> {
  const key = resolve(repoPath);
  const { file, bak } = statePaths(repoPath);

  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch {
    return newbornState(key, clock); // missing file/dir
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    await backup(file, bak);
    return newbornState(key, clock);
  }

  const result = PetStateSchema.safeParse(migrate(parsed));
  if (!result.success) {
    await backup(file, bak);
    return newbornState(key, clock);
  }
  return result.data;
}

/** Atomic save: write a temp file then rename over the real one. */
export async function save(
  repoPath: string,
  state: PetState,
  deps: { rename?: typeof fsRename } = {},
): Promise<void> {
  const rename = deps.rename ?? fsRename;
  const { dir, file, tmp } = statePaths(repoPath);
  await mkdir(dir, { recursive: true });
  await writeFile(tmp, JSON.stringify(state, null, 2));
  await rename(tmp, file);
  await ensureGitignore(repoPath);
}

function migrate(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion === 1) return obj;
  // v0 → v1: stamp the version and fill in the fields it never had.
  return {
    ...obj,
    schemaVersion: 1,
    lifetime: obj.lifetime ?? { checkIns: 0, bestCoverage: 0, longestGreenStreak: 0 },
    history: obj.history ?? [],
  };
}

async function backup(file: string, bak: string): Promise<void> {
  if (process.env.GITGOTCHI_DEBUG)
    console.error(`[gitgotchi] state unreadable; backing up to ${bak}`);
  try {
    await copyFile(file, bak);
  } catch {
    // best effort; degrade silently
  }
}

/** Append `.gitgotchi/` to the repo's .gitignore exactly once. Idempotent. */
async function ensureGitignore(repoPath: string): Promise<void> {
  const path = join(repoPath, '.gitignore');
  let content = '';
  try {
    content = await readFile(path, 'utf8');
  } catch {
    // no .gitignore yet
  }
  const present = content.split('\n').some((l) => {
    const t = l.trim();
    return t === GITIGNORE_ENTRY || t === '.gitgotchi';
  });
  if (present) return;
  const prefix = content === '' || content.endsWith('\n') ? content : `${content}\n`;
  await writeFile(path, `${prefix}${GITIGNORE_ENTRY}\n`);
}
