import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'react' },
  test: {
    setupFiles: ['./test/setup.ts'],
    // Collector and CLI tests drive real git in real fixture repos. That is
    // seconds of work on a Windows runner, well past the 5s default.
    testTimeout: 20_000,
    hookTimeout: 30_000, // module warm-up in beforeAll, cold on Windows
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // The engine is pure — hold it to 100% lines (M2 iron rule).
      thresholds: {
        'src/engine/**': { lines: 100 },
      },
    },
  },
});
