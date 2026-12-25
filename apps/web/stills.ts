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

/** The lab's first moment, which its page shows until the lab has loaded. Twice as wide as high: see .still in lab.css. */
const start = await open('labs/charged-particle/', 1400, 700, 1, '.scene', '.key, .views, .names');
await start.addStyleTag({ content: '.scene { position: fixed !important; z-index: 9 }' });
await start.waitForTimeout(500); // the canvas follows its new size one frame later
await save(start, 'charged-particle-start');

/** For the lab's card: a spiral, close to the particle. */
const idea = await open('labs/charged-particle/', 1336, 1136, 1.5, '.scene', '.key, .views, .names');
await idea.getByRole('slider', { name: 'Aim' }).fill('70');
for (let i = 0; i < 42; i++) await idea.getByRole('button', { name: 'Step' }).click();
const scene = await idea.locator('.scene').boundingBox();
if (!scene) throw new Error('The scene is not on the page');
await save(idea, 'charged-particle-idea', { x: scene.x + 120, y: scene.y + 240, width: 600, height: 600 });

/** For browsers that can't draw the opening page's live scene. */
const HIDE = '.wordmark, .words, .tools, .facts, .names, .line';
const opening = await open('', 1440, 900, 1, '.ready .picture', HIDE);
await save(opening, 'opening');

/** For the card: the same moment, all of it as the real sky, around Earth. */
await opening.addStyleTag({ content: '.picture::after { display: none }' });
await opening.locator('#wipe').evaluate((wipe: HTMLInputElement) => {
  wipe.min = '0'; // first, or the value can't go that low
  wipe.value = '0';
  wipe.dispatchEvent(new Event('input'));
});
await opening.waitForTimeout(300);
await save(opening, 'charged-particle-world', { x: 493, y: 41, width: 800, height: 800 });

await browser.close();
await server.close();
