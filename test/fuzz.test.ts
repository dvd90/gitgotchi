import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectCi } from '../src/collectors/ci.js';
import { collectCoverage } from '../src/collectors/coverage.js';
import { collectGit } from '../src/collectors/git.js';
import { collectTodos } from '../src/collectors/todos.js';
import { collectSignals } from '../src/collectors/index.js';

// Never touch the network: no token → collectCi short-circuits before any HTTP.
const offlineCi = { token: async () => null, slug: async () => null, fetch: globalThis.fetch };

describe('collectors never throw on hostile input', () => {
  it.each(['/nonexistent-gitgotchi', '', '.'])('handles path %j', async (base) => {
    const emptyDir = await mkdtemp(join(tmpdir(), 'gitgotchi-fuzz-'));
    const filePath = join(emptyDir, 'a-file');
    await writeFile(filePath, 'not a dir');
    try {
      for (const p of [base, emptyDir, filePath]) {
        await expect(collectGit(p)).resolves.not.toThrow();
        await expect(collectTodos(p)).resolves.not.toThrow();
        await expect(collectCoverage(p)).resolves.not.toThrow();
        await expect(collectCi(p, offlineCi)).resolves.toBeNull();
        await expect(
          collectSignals(p, {
            collectors: {
              git: collectGit,
              todos: collectTodos,
              coverage: collectCoverage,
              ci: (path) => collectCi(path, offlineCi),
            },
          }),
        ).resolves.toHaveProperty('timestamp');
      }
    } finally {
      await rm(emptyDir, { recursive: true, force: true });
    }
  });
});
