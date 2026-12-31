import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { workerConfiguration } from '#scripts/testing/worker-configuration';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@tests': fileURLToPath(new URL('./tests', import.meta.url)),
    },
  },
  test: {
    ...workerConfiguration(availableParallelism(), process.env.CI),
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    testTimeout: 15000,
    hookTimeout: 15000,
    restoreMocks: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'scripts/**/*.ts'],
      // Downloads and runs external linters; `npm run lint:workflows` exercises it.
      exclude: ['scripts/ci/check-workflows.ts'],
      reporter: ['text', 'lcov'],
      thresholds: { lines: 85, statements: 85, functions: 85, branches: 75 },
    },
  },
});
