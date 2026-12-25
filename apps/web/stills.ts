import { chromium } from '@playwright/test';
import { preview } from 'vite';

/**
 * Takes the pictures for the start screens from the real scenes, so they show what the learner will get.
 * After changing how a scene looks, run `pnpm build`, then `pnpm --filter @nablara/web stills`.
 */
const server = await preview();
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1336, height: 1136 }, deviceScaleFactor: 1.5 });
await page.goto(`${server.resolvedUrls?.local[0]}labs/charged-particle/`);
await page.getByRole('button', { name: 'Launch a particle' }).click();
await page.getByRole('button', { name: 'Pause' }).click();
await page.getByRole('slider', { name: 'Aim' }).fill('70'); // paused, so this waits at the start with no path from before
for (let i = 0; i < 42; i++) await page.getByRole('button', { name: 'Step' }).click();
await page.addStyleTag({ content: '.key, .views, .names { display: none !important }' });
const scene = await page.locator('.scene').boundingBox();
if (!scene) throw new Error('The scene is not on the page');
await page.screenshot({
  path: 'src/stills/charged-particle-idea.jpg',
  type: 'jpeg',
  quality: 82,
  clip: { x: scene.x + 120, y: scene.y + 240, width: 600, height: 600 }, // close to the particle
});
await browser.close();
await server.close();
