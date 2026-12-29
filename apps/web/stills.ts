import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { onSite } from './on-site.ts';
import { EARTH_IN_PICTURE, TAKEN_FROM } from './src/card-picture.ts';

/**
 * Takes the site's pictures from the real scenes, so they show what the learner will get.
 * After changing how a scene looks, run `pnpm build`, then `pnpm --filter @nablara/web stills` for all pictures, or for
 * some of them: `pnpm --filter @nablara/web stills bluesky tides`. The opening page's picture is called `opening`.
 * For labs that rest, set NABLARA_ARCHIVED=1 for both commands.
 */
const asked = process.argv.slice(2);
const wanted = (id: string) => asked.length === 0 || asked.includes(id);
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
/** Bytes. */
const HEAVY = 110_000;
/** The last thing that is done with a page. */
async function save(page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }) {
  // A picture full of leaves gets heavy, and it counts toward what its page may download. Then it is saved a bit coarser.
  for (const quality of [80, 70, 60]) {
    const picture = await page.screenshot({ path: `src/stills/${name}.jpg`, type: 'jpeg', quality, clip });
    if (picture.length < HEAVY) break;
  }
  await page.close();
}

const LAB = 'labs/charged-particle/';
const WORLD = `${LAB}real-world/`;
const WORDS = '.key, .slow, .views, .names, .readouts, .chart';

/** Lets the scene fill a part of the window. */
async function fill(page: Page, { width, height }: { width: number; height: number }) {
  const content = `.scene { position: fixed !important; inset: 0 auto auto 0 !important; width: ${width}px !important; height: ${height}px !important; z-index: 9 }`;
  await page.addStyleTag({ content });
  await page.waitForTimeout(700); // the canvas follows its new size one frame later
}
/** A part's first moment, which its page shows until the lab has loaded. Twice as wide as high: see .still in lab.css. */
async function firstMoment(path: string, name: string) {
  const size = { width: 1200, height: 600 };
  const page = await open(path, size.width, size.height, 1, '.scene', WORDS);
  await fill(page, size);
  await save(page, name);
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
async function labOne() {
  await firstMoment(LAB, 'charged-particle-start');
  await firstMoment(WORLD, 'charged-particle-world-start');
  // For the lab's card: a spiral close to the particle, and the sky glowing where many of them came down.
  await moment(LAB, 'charged-particle-idea', { aim: 70, steps: 42, width: 1336, corner: { x: 120, y: 240 } });
  await moment(WORLD, 'charged-particle-world', { aim: 13, steps: 110, width: 1377 });
}

/** For browsers that can't draw the opening page's live scene. */
async function openingPage() {
  const page = await open('', 1440, 900, 1, '.ready .picture', '.wordmark, .words, .tools, .facts, .names, .line');
  await save(page, 'opening');
}

/** Side of a card's picture, CSS px. It is small, so that lines and arrows look thick in it. */
const CARD = 220;
/** A square of the scene, at the moment that the lab picked for its card. */
async function forCard(path: string, name: string, [right, down, size]: readonly [number, number, number]) {
  const page = await open(`${path}#picture`, 1400, 700, 2, '.scene', WORDS);
  const scene = { width: Math.round((CARD / size) * 1.36), height: Math.round(CARD / size) };
  await fill(page, scene);
  const start = (whole: number, moved: number) =>
    Math.min(whole - CARD, Math.max(0, (whole / 2) * (1 + moved) - CARD / 2));
  await save(page, name, { x: start(scene.width, right), y: start(scene.height, down), width: CARD, height: CARD });
}

const jobs: (() => Promise<void>)[] = [];
if (wanted('charged-particle')) jobs.push(labOne);
if (wanted('opening')) jobs.push(openingPage);
for (const { id, idea, world } of onSite().categories.flatMap(({ labs }) => labs))
  if (wanted(id))
    for (const [path, start, card, part] of [
      [`labs/${id}/`, `${id}-start`, `${id}-idea`, idea],
      [`labs/${id}/real-world/`, `${id}-world-start`, `${id}-world`, world],
    ] as const) {
      jobs.push(() => firstMoment(path, start));
      jobs.push(() => forCard(path, card, part.picture?.frame ?? [0, 0, 1]));
    }
let done = 0;
const work = async () => {
  for (let job = jobs[done++]; job; job = jobs[done++]) await job();
};
await Promise.all([work(), work(), work(), work()]);

await browser.close();
await server.close();
