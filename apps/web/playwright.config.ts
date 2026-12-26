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
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  // One picture for every system, because the software renderer draws the same everywhere.
  snapshotPathTemplate: '{testDir}/pictures/{arg}{ext}',
  // Vite's preview server now and then holds a page back for five seconds, on Windows at least. Checks wait longer than that.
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
