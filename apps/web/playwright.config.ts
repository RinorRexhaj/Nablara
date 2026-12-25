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
  expect: { toHaveScreenshot: { maxDiffPixels: 50 } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm exec vite build && pnpm exec vite preview',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
  },
});
