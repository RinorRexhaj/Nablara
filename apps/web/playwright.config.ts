import { defineConfig } from '@playwright/test';

const PORT = 5189;

/**
 * Runs the built site in the Chromium that Playwright pins. 3D is drawn by the processor, not a graphics card, so
 * GitHub's machines and ours behave alike. These flags are safe here because the tests only open our own pages.
 */
export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-results',
  fullyParallel: true,
  // Each browser draws 3D on several cores at once. With half as many browsers as cores they crowd each other: on a computer with
  // 20 cores the whole suite took as long as with 6 browsers, but each test took twice as long, and some ran out of time.
  workers: process.env.CI ? '50%' : '30%',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  // One picture for every system, because the software renderer draws the same everywhere.
  snapshotPathTemplate: '{testDir}/pictures/{arg}{ext}',
  // On Windows, about one page in thirty takes five seconds longer to load in these tests. The cause wasn't found: the same
  // pages, fetched without a browser, always came at once. Checks wait longer than that.
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixels: 50 } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader-webgl',
        '--enable-unsafe-swiftshader',
        // Three screens side by side, for moveToScreen in setup.ts.
        '--screen-info={1600x1200}{1600x1200 devicePixelRatio=2.0}{1600x1200 devicePixelRatio=1.25}',
      ],
    },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm exec vite build && pnpm exec vite preview',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
  },
});
