import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { EARTH_IN_PICTURE, TAKEN_FROM } from './src/card-picture.ts';

/**
 * Takes the site's pictures from the real scenes, so they show what the learner will get.
 * After changing how a scene looks, run `pnpm build`, then `pnpm --filter @nablara/web stills`.
 */
const server = await preview({ preview: { strictPort: false } }); // any free port will do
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

/** The 3D view of the part with Earth, as in the lab's scene.ts. */
const VIEW = { from: [4.2, 4.3, 7.5], halfWidth: 3.6, aside: 0.4 } as const;

interface Moment {
  aim: number;
  /** Presses of Step. */
  steps: number;
  /** Width of the browser window. */
  width: number;
  /** Where the square starts. Without it, Earth is where EARTH_IN_PICTURE says. */
  corner?: { x: number; y: number };
}
/** A square of the lab's scene for its card. */
async function moment(path: string, name: string, { aim, steps, width, corner }: Moment) {
  const page = await open(path, width, 1136, 1.5, '.scene', WORDS);
  await page.getByRole('slider', { name: 'Aim' }).fill(`${aim}`);
  for (let i = 0; i < steps; i++) await page.getByRole('button', { name: 'Step' }).click();
  const scene = await page.locator('.scene').boundingBox();
  if (!scene) throw new Error('The scene is not on the page');
  // Of Earth. The scene stands to the left of the middle of the picture.
  const middle = { x: (scene.width / 2) * (1 - VIEW.aside / VIEW.halfWidth), y: scene.height / 2 };
  if (!corner) await turn(page, scene.x + middle.x, scene.y + middle.y, scene.height);
  const size = 600;
  const { x, y } = corner ?? { x: middle.x - EARTH_IN_PICTURE.x * size, y: middle.y - EARTH_IN_PICTURE.y * size };
  await save(page, name, { x: scene.x + x, y: scene.y + y, width: size, height: size });
}

/** Turns Earth by hand from the lab's 3D view until the camera is at TAKEN_FROM. Dragging the scene's height is a full turn. */
async function turn(page: Page, x: number, y: number, height: number) {
  const [right, up, front] = VIEW.from;
  const across = Math.atan2(right, front) - TAKEN_FROM.side;
  const down = TAKEN_FROM.tilt - Math.atan2(up, Math.hypot(right, front));
  const pixels = height / (2 * Math.PI);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + across * pixels, y + down * pixels, { steps: 4 });
  await page.mouse.up();
}
/** For the lab's card: a spiral close to the particle, and the sky glowing where many of them came down. */
await moment(LAB, 'charged-particle-idea', { aim: 70, steps: 42, width: 1336, corner: { x: 120, y: 240 } });
await moment(WORLD, 'charged-particle-world', { aim: 13, steps: 110, width: 1377 });

/** For browsers that can't draw the opening page's live scene. */
const HIDE = '.wordmark, .words, .tools, .facts, .names, .line';
const opening = await open('', 1440, 900, 1, '.ready .picture', HIDE);
await save(opening, 'opening');

await browser.close();
await server.close();
