import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: '.',
  base: './',
  build: { outDir: 'dist', rollupOptions: { input: 'index.html' }, chunkSizeWarningLimit: 900 },
  test: { environment: 'node', include: ['src/__tests__/**/*.test.ts'] },
});
