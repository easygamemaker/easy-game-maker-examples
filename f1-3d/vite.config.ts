import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: '.',
  base: './',
  build: { outDir: 'dist', rollupOptions: { input: 'index.html' }, chunkSizeWarningLimit: 900 },
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
    testTimeout: 20_000,
    coverage: { include: ['src/regras/**', 'src/som/**'], thresholds: { lines: 80, functions: 80, branches: 70 } },
  },
});
