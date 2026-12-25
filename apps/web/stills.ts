import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';

/**
 * Takes the site's pictures from the real scenes, so they show what the learner will get.
 * After changing how a scene looks, run `pnpm build`, then `pnpm --filter @nablara/web stills`.
 */
const server = await preview();
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'],
});
const site = server.resolvedUrls?.local[0];

/** Opens a page with motion turned off, so it waits at its first moment, and hides everything but the 3D. */
async function open(path: string, width: number, height: number, scale: number, scene: string, hide: string) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
    reducedMotion: 'reduce',
  });
  await page.goto(`${site}${path}`);
  await page.locator(`${scene} canvas`).waitFor();
  await page.addStyleTag({ content: `${hide} { display: none !important }` });
  return page;
}
const save = (page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }) =>
  page.screenshot({ path: `src/stills/${name}.jpg`, type: 'jpeg', quality: 82, clip });

const LAB = 'labs/charged-particle/';
const WORLD = `${LAB}real-world/`;
const WORDS = '.key, .slow, .views, .names';

/** Each part's first moment, which its page shows until the lab has loaded. Twice as wide as high: see .still in lab.css. */
for (const [path, name] of [
  [LAB, 'charged-particle-start'],
  [WORLD, 'charged-particle-world-start'],
] as const) {
  const start = await open(path, 1400, 700, 1, '.scene', WORDS);
  await start.addStyleTag({ content: '.scene { position: fixed !important; z-index: 9 }' });
  await start.waitForTimeout(500); // the canvas follows its new size one frame later
  await save(start, name);
}

/** A square of the lab's scene, from (x, y) on, after some presses of Step. */
async function moment(path: string, name: string, aim: number, steps: number, x: number, y: number) {
  const page = await open(path, 1336, 1136, 1.5, '.scene', WORDS);
  await page.getByRole('slider', { name: 'Aim' }).fill(`${aim}`);
  for (let i = 0; i < steps; i++) await page.getByRole('button', { name: 'Step' }).click();
  const scene = await page.locator('.scene').boundingBox();
  if (!scene) throw new Error('The scene is not on the page');
  await save(page, name, { x: scene.x + x, y: scene.y + y, width: 600, height: 600 });
}
/** For the lab's card: a spiral close to the particle, and the sky glowing where many of them came down. */
await moment(LAB, 'charged-particle-idea', 70, 42, 120, 240);
await moment(WORLD, 'charged-particle-world', 13, 110, 270, 215);

/** For browsers that can't draw the opening page's live scene. */
const HIDE = '.wordmark, .words, .tools, .facts, .names, .line';
const opening = await open('', 1440, 900, 1, '.ready .picture', HIDE);
await save(opening, 'opening');

await browser.close();
await server.close();
