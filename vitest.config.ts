import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'react' },
  test: {
    setupFiles: ['./test/setup.ts'],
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
