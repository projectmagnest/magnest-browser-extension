import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Test levels: packages/testing/docs/test-levels.md. Run one level with `pnpm vitest --project <name>`.
const cssModules = { modules: { classNameStrategy: 'non-scoped' as const } };

export default defineConfig({
  test: {
    globals: true,
    projects: [
      {
        test: {
          name: 'unit',
          globals: true,
          environment: 'node',
          include: ['packages/core/src/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'integration',
          globals: true,
          environment: 'node',
          include: [
            'packages/adapters/src/**/*.test.ts',
            'apps/extension/src/background/**/*.test.ts',
            'apps/extension/src/app/**/*.test.ts',
          ],
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'component',
          globals: true,
          environment: 'jsdom',
          include: ['apps/extension/src/**/*.test.tsx', 'packages/ui/src/**/*.test.tsx'],
          setupFiles: ['apps/extension/src/test/setup.ts'],
          css: cssModules,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{ts,tsx}', 'apps/extension/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/index.ts',
        '**/generated/**',
        'packages/testing/**',
        'apps/extension/src/test/**',
        'apps/extension/src/entrypoints/**',
        '**/*.d.ts',
      ],
      reporter: ['text-summary', 'html'],
      // Gate: tooling/docs/quality-gates.md#coverage. Raise, never lower.
      thresholds: {
        'packages/core/src/**': { lines: 90, branches: 90, functions: 90, statements: 90 },
      },
    },
  },
});
