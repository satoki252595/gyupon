import { defineConfig } from '@playwright/test';
import game from './game.config.json' with { type: 'json' };

// Smoke test of the production build, served under a sub-path by tools/serve.mjs.
// Browsers come from Playwright's own cache (~/Library/Caches/ms-playwright), not from nix.
// TEST_SHARD: shards that run at the same time need a port and an output folder each.
const SHARD = Number(process.env.TEST_SHARD ?? 0);
const PORT = game.testPort + SHARD;

const SIZES = [
  { name: '375x549', width: 375, height: 549, dpr: 2 },
  { name: '402x714', width: 402, height: 714, dpr: 3 },
  { name: '440x796', width: 440, height: 796, dpr: 3 },
] as const;

export default defineConfig({
  testDir: 'e2e',
  outputDir: `.scratch/test-results-${SHARD}`,
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: Number(process.env.TEST_WORKERS ?? 1), // each is a browser of its own
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}${game.publicBase}`,
    trace: 'retain-on-failure',
  },
  projects: (['webkit', 'chromium'] as const).flatMap((browserName) =>
    SIZES.map((s) => ({
      name: `${browserName}-${s.name}`,
      use: {
        browserName,
        viewport: { width: s.width, height: s.height },
        deviceScaleFactor: s.dpr,
        hasTouch: true,
        isMobile: true,
        launchOptions: browserName === 'chromium' ? { args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {},
      },
    })),
  ),
  webServer: {
    command: `node tools/serve.mjs ${PORT} dist ${game.publicBase}`,
    url: `http://127.0.0.1:${PORT}${game.publicBase}`,
    reuseExistingServer: false,
    stdout: 'ignore',
  },
});
