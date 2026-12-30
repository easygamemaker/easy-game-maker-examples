import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: '.',
  base: './',
  build: { outDir: 'dist', rollupOptions: { input: 'index.html' } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: { include: ['src/sim/**'], thresholds: { lines: 80, functions: 80, branches: 70 } },
  },
});
