import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['cubejs'] },
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
