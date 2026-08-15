import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, rename as fsRename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pickSpecies } from '../engine/evolution.js';
import { PetStateSchema } from './schemas.js';
import type { PetState } from './types.js';

/** Only the env vars the state location depends on. */
export type StateEnv = Partial<
  Record<'GITGOTCHI_STATE_DIR' | 'XDG_STATE_HOME' | 'LOCALAPPDATA', string>
>;

export interface StatePaths {
  dir: string;
  file: string;
  tmp: string;
  bak: string;
  /** Pre-0.2 location, inside the repo. Read for migration, never written. */
  legacyFile: string;
}

/**
 * Root directory for every pet's state. State lives outside the repo so
 * gitgotchi never writes into a working tree it is only meant to observe —
 * which is also what makes it safe to run in CI.
 */
export function stateHome(env: StateEnv = process.env): string {
  if (env.GITGOTCHI_STATE_DIR) return env.GITGOTCHI_STATE_DIR;
  if (env.XDG_STATE_HOME) return join(env.XDG_STATE_HOME, 'gitgotchi');
  if (process.platform === 'win32' && env.LOCALAPPDATA) return join(env.LOCALAPPDATA, 'gitgotchi');
  return join(homedir(), '.local', 'state', 'gitgotchi');
}

/**
 * Directory name for one repo: a readable basename plus a hash of the absolute
 * path, so two checkouts named `api` never collide.
 */
export function repoSlot(repoPath: string): string {
  const key = resolve(repoPath);
  const hash = createHash('sha256').update(key).digest('hex').slice(0, 12);
  const label =
    basename(key)
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .slice(0, 32) || 'repo';
  return `${label}-${hash}`;
}

export function statePaths(repoPath: string, env: StateEnv = process.env): StatePaths {
  const dir = join(stateHome(env), repoSlot(repoPath));
  const file = join(dir, 'state.json');
  return {
    dir,
    file,
    tmp: `${file}.tmp`,
    bak: `${file}.bak`,
    legacyFile: join(repoPath, '.gitgotchi', 'state.json'),
  };
}

/** True when this repo already has a pet, in either location. */
export function hasState(repoPath: string, env: StateEnv = process.env): boolean {
  const { file, legacyFile } = statePaths(repoPath, env);
  return existsSync(file) || existsSync(legacyFile);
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
  const { file, bak, legacyFile } = statePaths(repoPath);

  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch {
    // Pre-0.2 pets lived in the repo. Read one through once; the next save
    // lands in the new home and the old file is left alone.
    try {
      raw = await readFile(legacyFile, 'utf8');
    } catch {
      return newbornState(key, clock); // missing in both locations
    }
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
