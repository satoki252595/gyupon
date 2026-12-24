import { defineConfig } from 'vitest/config';
import { gameBuild } from './tools/release/vite-sw.ts';

// Relative base: a build works from any folder or sub-path.
export default defineConfig({
  base: './',
  plugins: [gameBuild()],
  server: { host: true },
  build: {
    modulePreload: { polyfill: false },
    sourcemap: false,
    // one script: nothing is loaded in the middle of play
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    // some tests play whole games; on a busy machine they take a while
    testTimeout: 30_000,
  },
});
