import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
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
