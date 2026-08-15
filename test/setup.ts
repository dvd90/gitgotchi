import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll } from 'vitest';

// Pet state lives outside the repo now, so an unguarded test would write into
// the developer's real state directory. Give every test file its own sandbox.
const dir = mkdtempSync(join(tmpdir(), 'gitgotchi-state-'));
process.env.GITGOTCHI_STATE_DIR = dir;

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});
