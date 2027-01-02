import { readFileSync } from 'node:fs';
import { onSite } from '../on-site.ts';
import { accessibilityProblems, button, cutOff, expect, type Page, test } from './setup.ts';

/**
 * What every lab on the site has to do in a real browser. Those that rest are looked at with NABLARA_ARCHIVED=1. How each one
 * plays, also those that rest, is tested without a browser, in labs/collection.
 */

const ONLY_THE_SCENE = readFileSync('tests/only-the-scene.css', 'utf8');

// The labs open paused then, and draw only when something changes. Running, they keep the processor busy with pictures.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** What lies over the scene: none of it may cover another part of it, or stick out of the stage. */
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const stage = document.querySelector('.stage:not([hidden])')?.getBoundingClientRect();
    const boxes = [...document.querySelectorAll('.stage :is(.key, .readouts, .chart, .slow, .views, .gas, .mark)')]
      .filter((element) => element.checkVisibility())
      .map((element) => ({ name: element.className, box: element.getBoundingClientRect() }));
    const problems: string[] = [];
    for (const [i, { name, box }] of boxes.entries()) {
      if (
        !stage ||
        box.left < stage.left ||
        box.right > stage.right ||
        box.top < stage.top ||
        box.bottom > stage.bottom
      )
        problems.push(`${name} sticks out`);
      for (const { name: other, box: b } of boxes.slice(i + 1))
        if (box.left < b.right && b.left < box.right && box.top < b.bottom && b.top < box.bottom)
          problems.push(`${name} and ${other} cover each other`);
    }
    return problems;
  });

/** Counts what the graphics chip is asked to draw, one entry for each frame. */
function countDrawing(): void {
  const frames: { calls: number; triangles: number }[] = [];
  Object.assign(window, { frames });
  const gl = WebGL2RenderingContext.prototype;
  const { clear, drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced } = gl;
  const add = (mode: number, points: number, times = 1) => {
    const frame = frames.at(-1);
    if (!frame) return;
    frame.calls++;
    if (mode === gl.TRIANGLES) frame.triangles += (points / 3) * times;
    else if (mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN) frame.triangles += (points - 2) * times;
  };
  // Shadows are drawn first, into a picture of their own. They belong to the same frame as what is drawn on the screen after.
  let onScreen = true;
  gl.clear = function (...a) {
    if (onScreen) frames.push({ calls: 0, triangles: 0 });
    onScreen = this.getParameter(gl.FRAMEBUFFER_BINDING) === null;
    clear.apply(this, a);
  };
  gl.drawArrays = function (...a) {
    add(a[0], a[2]);
    drawArrays.apply(this, a);
  };
  gl.drawElements = function (...a) {
    add(a[0], a[1]);
    drawElements.apply(this, a);
  };
  gl.drawArraysInstanced = function (...a) {
    add(a[0], a[2], a[3]);
    drawArraysInstanced.apply(this, a);
  };
  gl.drawElementsInstanced = function (...a) {
    add(a[0], a[1], a[4]);
    drawElementsInstanced.apply(this, a);
  };
}
/** The budget for a small Chromebook, in docs/ARCHITECTURE.md. */
const BUDGET = { calls: 80, triangles: 100_000 };
const drawn = (page: Page) =>
  page.evaluate(async () => {
    // What was clicked last is in the next frame. The one after it begins when that is drawn.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const { frames } = window as unknown as { frames: { calls: number; triangles: number }[] };
    return {
      calls: Math.max(...frames.map(({ calls }) => calls)),
      triangles: Math.max(...frames.map(({ triangles }) => triangles)),
    };
  });

async function check(page: Page, title: string) {
  await expect(page.locator('.title:visible')).toHaveText(title);
  await expect(page.locator('.scene canvas:visible')).toBeVisible({ timeout: 20_000 });
  const step = button(page, 'Step');
  if (await step.isVisible()) await step.click(); // some labs have no time
  // A picture of one colour is a few kilobytes at this size. Even the emptiest scene has far more to it.
  const picture = await page.locator('.scene canvas:visible').screenshot({ style: ONLY_THE_SCENE });
  expect(picture.length, `${title}: the scene is empty`).toBeGreaterThan(5000);
  const { calls, triangles } = await drawn(page);
  expect(calls, `${title}: draw calls`).toBeGreaterThan(0);
  expect(calls, `${title}: draw calls`).toBeLessThanOrEqual(BUDGET.calls);
  expect(triangles, `${title}: triangles`).toBeLessThanOrEqual(BUDGET.triangles);
  for (const [width, height] of [
    [1280, 720],
    [640, 400],
    [375, 812],
  ] as const) {
    await page.setViewportSize({ width, height });
    const at = `${title}, at ${width} × ${height}`;
    await expect(page.locator('.now'), at).toBeInViewport({ ratio: 0.99 }); // below it, or beside it, are the run buttons
    await expect.poll(() => overlaps(page), at).toEqual([]);
    expect(await cutOff(page), at).toEqual({ sideways: 0, cut: [] });
  }
  expect(await accessibilityProblems(page), title).toEqual([]);
  // The first slider follows the keyboard, and Reset puts it back.
  const slider = page.getByRole('slider').first();
  if (!(await slider.count())) return;
  const start = await slider.inputValue();
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  if ((await slider.inputValue()) === start) await page.keyboard.press('ArrowLeft'); // it stood at its end
  expect(await slider.inputValue(), title).not.toBe(start);
  await button(page, 'Reset values').press('Enter');
  await expect(slider, title).toHaveValue(start);
}

for (const { name, labs } of onSite().categories)
  test.describe(name, () => {
    for (const { id, question, idea, world } of labs)
      test(`${id}: ${question}`, async ({ page }) => {
        test.slow(); // both parts, at three sizes each
        await page.addInitScript(countDrawing);
        await page.goto(`/labs/${id}/`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(question);
        await check(page, idea.title);
        await page.setViewportSize({ width: 1280, height: 720 });
        // The first button says "again" once, not "Drive again again".
        await expect(page.locator('.run button').first()).not.toHaveText(/(again|over) again/);
        await page.locator('.parts').getByRole('link', { name: 'In the real world' }).click();
        await expect(page).toHaveURL(`/labs/${id}/real-world/`);
        await check(page, world.title);
      });
  });

test('the northern lights from the ground and up close', async ({ page }) => {
  test.slow();
  await page.addInitScript(countDrawing);
  await page.goto('/labs/charged-particle/real-world/');
  await page.getByRole('slider', { name: 'Aim' }).fill('0');
  await button(page, 'Play').click();
  await page.getByRole('link', { name: 'From the ground' }).click({ timeout: 20_000 });
  await check(page, 'The same light, from the ground');
  await expect(page.locator('.stage .gas:visible')).not.toHaveCount(0);
  const sizes = [
    [1280, 720],
    [1010, 700],
    [640, 400],
    [375, 812],
    [320, 568],
  ] as const;
  for (const [width, height] of sizes)
    for (const speed of ['3', '13', '26', '33']) {
      await page.setViewportSize({ width, height });
      await page.getByRole('slider').fill(speed);
      await expect.poll(() => overlaps(page), `at ${speed}% and ${width} × ${height}`).toEqual([]);
    }
  await page.setViewportSize({ width: 1280, height: 720 });
  await button(page, 'Reset values').click();
  await button(page, 'Up close').click();
  await check(page, 'Inside the lights');
  await expect(page.locator('.stage .mark:visible')).not.toHaveCount(0);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => overlaps(page), `up close at ${width} × ${height}`).toEqual([]);
  }
});

test('Earth has city lights by night, and without its pictures the lab still runs', async ({ page, errors }) => {
  await page.addInitScript(countDrawing);
  const { triangles: full } = await open();
  await page.route(/\/(relief|lights)-.*\.webp$/, (route) => route.abort());
  const { triangles: plain } = await open();
  expect(plain).toBeGreaterThan(5000);
  expect(plain).toBeLessThan(full - 200); // the shell with the lights is only there with its picture
  expect(errors.splice(0)).toEqual(Array(2).fill(expect.stringContaining('ERR_FAILED')));

  async function open() {
    await page.goto('/labs/orbit/real-world/');
    await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
    await button(page, 'Step').click();
    return drawn(page);
  }
});

test('Earth comes from its outlines when its pictures never arrive', async ({ page }) => {
  await page.route(/\/(relief|lights)-.*\.webp$/, () => {}); // no answer at all
  // If the page asks for them early, the browser never counts it as loaded. The scene has to come all the same.
  await page.goto('/labs/orbit/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 15_000 });
});

// Without its model the lab still runs, so nobody would notice if the file was missing from the site.
for (const { who, id, file, count, least } of [
  { who: 'the kicker', id: 'freekick', file: 'figure', count: 1, least: 4000 },
  { who: 'the dummies', id: 'freekick', file: 'dummy', count: 6, least: 600 },
  { who: 'the robot', id: 'motor', file: 'robot', count: 1, least: 3000 },
  { who: 'the storm', id: 'plane', file: 'storm', count: 1, least: 4000 },
  { who: 'the station', id: 'gyroscope', file: 'station', count: 1, least: 10_000 },
  { who: 'the light station', id: 'orbit', file: 'light', count: 1, least: 4000 },
  { who: 'the furniture', id: 'wifi', file: 'flat', count: 1, least: 15_000 },
  { who: 'the kitchen', id: 'fridge', file: 'kitchen', count: 1, least: 10_000 },
] as const)
  test(`${who} in ${id}: made from a file, and without it the lab still runs`, async ({ page, errors }) => {
    await page.addInitScript(countDrawing);
    const { triangles: full } = await open(page);
    expect(full).toBeGreaterThan(count * 2 * least); // with their shadows, and the storm with its veil
    await page.route(new RegExp(`/${file}-.*\\.glb$`), (route) => route.abort());
    const { triangles: simple } = await open(page);
    expect(simple).toBeGreaterThan(5000);
    expect(simple).toBeLessThan(full - count * least);
    expect(errors.splice(0)).toEqual([expect.stringContaining('ERR_FAILED')]); // the browser itself reports the lost file

    async function open(page: Page) {
      await page.goto(`/labs/${id}/real-world/`);
      await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
      await button(page, 'Step').click();
      return drawn(page);
    }
  });

test('the router can be dragged across the flat, in the same steps as its sliders', async ({ page }) => {
  await page.goto('/labs/wifi/real-world/');
  const scene = page.locator('.scene canvas');
  await expect(scene).toBeVisible({ timeout: 20_000 });
  await button(page, 'From above').click();
  const sliders = page.locator('input[type=range]');
  await expect(sliders.first()).toHaveValue('-5.5');
  const box = await scene.boundingBox();
  if (!box) throw new Error('There is no scene');
  // Somewhere in the lower left, the pointer is over the router.
  await expect
    .poll(async () => {
      for (let i = 0; i < 24; i++)
        for (let j = 0; j < 16; j++) {
          const [x, y] = [box.x + box.width * (0.04 + 0.01 * i), box.y + box.height * (0.7 + 0.015 * j)];
          await page.mouse.move(x, y);
          if ((await scene.evaluate((canvas: HTMLElement) => canvas.style.cursor)) === 'grab') return true;
        }
      return false;
    })
    .toBe(true);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  for (const slider of [sliders.first(), sliders.nth(1)]) {
    const value = Number(await slider.inputValue());
    expect(Math.abs(value)).toBeLessThan(2.5);
    expect(value * 2).toBe(Math.round(value * 2));
  }
});

test('the door of the fridge can be pulled open and pushed shut', async ({ page }) => {
  await page.goto('/labs/fridge/real-world/');
  const scene = page.locator('.scene canvas');
  await expect(scene).toBeVisible({ timeout: 20_000 });
  await button(page, 'From the side').click();
  const open = page.getByRole('radio', { name: 'Open' });
  await expect(open).not.toBeChecked();
  const box = await scene.boundingBox();
  if (!box) throw new Error('There is no scene');
  const grab = async () => {
    for (let i = 0; i < 30; i++) {
      await page.mouse.move(box.x + box.width * (0.6 + 0.012 * i), box.y + box.height * 0.5);
      if ((await scene.evaluate((canvas: HTMLElement) => canvas.style.cursor)) === 'grab')
        return box.width * (0.6 + 0.012 * i);
    }
    return 0;
  };
  for (const [way, checked] of [
    [0.16, true],
    [-0.2, false],
  ] as const) {
    let from = 0;
    await expect.poll(async () => (from = await grab())).toBeGreaterThan(0);
    await page.mouse.down();
    await page.mouse.move(box.x + from + box.width * way, box.y + box.height * 0.5, { steps: 6 });
    await page.mouse.up();
    await expect(open).toBeChecked({ checked });
  }
});

// The picture is only a part of the sky, so nobody would notice if it was missing from the site.
for (const [id, file] of [['galaxies', 'far']] as const)
  test(`the sky of ${id} comes from its picture, and without it the lab still runs`, async ({ page, errors }) => {
    const full = await open();
    await page.route(new RegExp(`/${file}-.*\\.webp$`), (route) => route.abort());
    const plain = await open();
    expect(plain.length).toBeGreaterThan(5000);
    expect(plain.equals(full)).toBe(false);
    expect(errors.splice(0)).toEqual([expect.stringContaining('ERR_FAILED')]);

    async function open() {
      await page.goto(`/labs/${id}/real-world/`);
      const scene = page.locator('.scene canvas');
      await expect(scene).toBeVisible({ timeout: 20_000 });
      return scene.screenshot({ style: ONLY_THE_SCENE });
    }
  });

// Whether the galaxies themselves are in the free part, for the whole run, is tested without a browser. Here are the boxes as they really are.
for (const [what, width, height] of [
  ['a computer', 1440, 900],
  ['an embed', 640, 360],
  ['a phone', 375, 667],
  ['a narrow phone', 360, 740],
  ['a wide phone', 428, 746],
  ['a phone with wide letters', 375, 667],
  ['an embed with wide letters', 640, 360],
  ['a computer with wide letters', 1440, 900],
] as const)
  test(`on ${what}, nothing covers the names of our galaxy and Andromeda`, async ({ page }) => {
    // Each system has its own letters, and on some they are much wider.
    if (what.endsWith('letters'))
      await page.addInitScript(() => {
        const wide = new CSSStyleSheet();
        wide.replaceSync('* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }');
        document.adoptedStyleSheets = [wide];
      });
    await page.setViewportSize({ width, height });
    for (const side of [57, 0, 150]) {
      await page.goto('/labs/galaxies/real-world/');
      await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
      if (side !== 57) await page.getByRole('slider', { name: /sideways/ }).fill(`${side}`);
      expect(await covered(page), `at first, ${side} km/s`).toEqual([]);
      for (let i = 0; i < 20; i++) await button(page, 'Step').click();
      expect(await covered(page), `after 2 billion years, ${side} km/s`).toEqual([]);
    }
    for (let i = 0; i < 93; i++) await button(page, 'Step').click();
    expect(await covered(page), 'at the end, 150 km/s').toEqual([]);
  });

/** What is over the two names, or how they stick out of the picture. The picture is drawn again first. */
const covered = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const stage = document.querySelector('.stage')?.getBoundingClientRect();
    const names = [...document.querySelectorAll('.names .place')].filter((name) =>
      ['Our galaxy', 'Andromeda'].includes(name.textContent ?? ''),
    );
    const problems = names.length === 2 && stage ? [] : [`${names.length} names`];
    for (const name of names) {
      const box = name.getBoundingClientRect();
      if (!name.checkVisibility()) problems.push(`${name.textContent} is hidden`);
      if (
        stage &&
        (box.left < stage.left || box.right > stage.right || box.top < stage.top || box.bottom > stage.bottom)
      )
        problems.push(`${name.textContent} sticks out`);
      for (const other of document.querySelectorAll('.stage :is(.key, .readouts, .slow, .views), .names .place')) {
        const b = other.getBoundingClientRect();
        if (other === name || !other.textContent || !other.checkVisibility()) continue;
        if (box.left < b.right && b.left < box.right && box.top < b.bottom && b.top < box.bottom)
          problems.push(`${other.textContent} covers ${name.textContent}`);
      }
    }
    return problems;
  });

// The lab, and its files from Blender: the land and the trees.
for (const [id, land, trees] of [
  ['coaster', 'valley', 'summer'],
  ['skater', 'alps', 'winter'],
  ['motor', 'country', 'summer'],
  ['plane', 'highland', 'trees'],
  ['generator', 'farmland', 'summer'],
  ['freekick', 'valley', 'summer'],
] as const)
  test(`the land of ${id} comes from its files, and if one is lost or damaged a simpler place is drawn`, async ({
    page,
    errors,
  }) => {
    const arrived: string[] = [];
    page.on('response', (response) => {
      const name = /\/(valley|alps|country|highland|farmland|trees|summer|winter)-[^/]*\.(glb|json)$/.exec(
        response.url(),
      );
      if (name && response.ok()) arrived.push(`${name[1]}.${name[2]}`);
    });
    await page.addInitScript(countDrawing);
    const real = await open(page);
    expect(arrived.sort()).toEqual([`${land}.glb`, `${land}.json`, `${trees}.glb`].sort());
    await page.route(new RegExp(`/${land}-.*\\.json$`), (route) => route.fulfill({ json: { trees: [] } }));
    const simple = await open(page);
    expect(simple.calls).toBeGreaterThan(20);
    expect(simple.calls).toBeLessThan(real.calls); // it has fewer kinds of trees
    await page.route(new RegExp(`/${trees}-.*\\.glb$`), (route) => route.abort());
    expect((await open(page)).calls).toBe(simple.calls);
    expect(errors.splice(0)).toEqual([expect.stringContaining('ERR_FAILED')]);

    async function open(page: Page) {
      await page.goto(`/labs/${id}/real-world/`);
      await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
      await button(page, 'Step').click();
      return drawn(page);
    }
  });

// It used to end behind the viewer, where nobody had looked: the views that a lab opens with all face the other way.
test('the land under the plane reaches the mist on every side, and stays within the budget', async ({ page }) => {
  test.slow(); // eight pictures of a large scene
  await page.addInitScript(countDrawing);
  await page.goto('/labs/plane/real-world/');
  const scene = page.locator('.scene canvas');
  await expect(scene).toBeVisible({ timeout: 20_000 });
  const box = await scene.boundingBox();
  if (!box) throw new Error('The scene has no place');
  const [x, y] = [box.x + box.width * 0.75, box.y + box.height * 0.6];
  // From the side the viewer stands inside the land of the other half, so that half must not be there. With it, only 6 of the 31
  // draws would be gone, and without it 11.
  const side = await view('From the side');
  expect(side.calls).toBeLessThan((await view('3D')).calls - 8);
  // From furthest out the most of it is in view.
  await page.mouse.move(x, y);
  for (let k = 0; k < 10; k++) await page.mouse.wheel(0, 300);
  for (let turn = 0; turn < 360; turn += 45) {
    const share = await landIn(page, (await scene.screenshot({ style: ONLY_THE_SCENE })).toString('base64'));
    expect(share, `land under the horizon, turned by ${turn}°`).toBeGreaterThan(0.75);
    // Dragging by the height of the scene turns it once around.
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - box.height / 8, y, { steps: 3 });
    await page.mouse.up();
  }
  const { calls, triangles } = await drawn(page);
  expect(calls).toBeLessThanOrEqual(BUDGET.calls);
  expect(triangles).toBeLessThanOrEqual(BUDGET.triangles);

  /** What is drawn in one of the views. */
  async function view(name: string) {
    await page.evaluate(() => {
      (window as unknown as { frames: unknown[] }).frames.length = 0;
    });
    await button(page, name).click();
    return drawn(page);
  }
});

/** How much of a row, `down` the picture and at first just under the horizon, is greener than the sky and the mist. */
function landIn(page: Page, picture: string, down = 0.42): Promise<number> {
  return page.evaluate(
    async ([data, down]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const { width, height } = image;
      const paper = new OffscreenCanvas(width, height).getContext('2d');
      if (!paper) throw new Error('No place to draw');
      paper.drawImage(image, 0, 0);
      const row = paper.getImageData(0, Math.round(height * down), width, 1).data;
      let green = 0;
      for (let k = 0; k < row.length; k += 4) if ((row[k + 1] ?? 0) > (row[k + 2] ?? 0) + 3) green++;
      return green / width;
    },
    [picture, down] as const,
  );
}

// The turbine used to stand on a piece of land with edges.
test('the country round the turbine reaches the mist on every side, and stays within the budget', async ({ page }) => {
  test.slow();
  await page.addInitScript(countDrawing);
  await page.goto('/labs/generator/real-world/');
  const scene = page.locator('.scene canvas');
  await expect(scene).toBeVisible({ timeout: 20_000 });
  const box = await scene.boundingBox();
  if (!box) throw new Error('The scene has no place');
  const [x, y] = [box.x + box.width * 0.75, box.y + box.height * 0.6];
  await page.mouse.move(x, y);
  for (let k = 0; k < 10; k++) await page.mouse.wheel(0, 300);
  for (let turn = 0; turn < 360; turn += 45) {
    const share = await landIn(page, (await scene.screenshot({ style: ONLY_THE_SCENE })).toString('base64'), 0.55); // nearer than the mist
    expect(share, `land under the horizon, turned by ${turn}°`).toBeGreaterThan(0.75);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - box.height / 8, y, { steps: 3 });
    await page.mouse.up();
  }
  const { calls, triangles } = await drawn(page);
  expect(calls).toBeLessThanOrEqual(BUDGET.calls);
  expect(triangles).toBeLessThanOrEqual(BUDGET.triangles);
});

test('a new run waits while a slider is dragged or a key is held, and begins when it settles', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto('/labs/orbit/');
  await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
  const slider = page.getByRole('slider', { name: 'Speed' });
  const height = page.locator('.readouts dd').first(); // of the ball, which starts from the same mountain at any speed
  const start = await height.innerText();
  await button(page, 'Play').click();
  await expect(height).not.toHaveText(start);
  // From here on, time passes only when the test says so. A busy computer would be too slow for this.
  await page.clock.pauseAt(120_000);
  /** Every height that the lab showed while the value kept changing. */
  const whileItChanges = async (change: (i: number) => Promise<void>) => {
    const shown = new Set<string>();
    for (let i = 0; i < 6; i++) {
      await change(i);
      await page.clock.runFor(200);
      shown.add(await height.innerText());
    }
    return [...shown];
  };

  const box = await slider.boundingBox();
  if (!box) throw new Error('The slider is not there');
  // Slower and slower, so that the ball falls. At the speed for a round orbit its height would stay the same.
  const at = (i: number) => [box.x + box.width * (0.45 - 0.05 * i), box.y + box.height / 2] as const;
  await page.mouse.move(...at(0));
  await page.mouse.down();
  expect(await whileItChanges((i) => page.mouse.move(...at(i + 1))), 'while it is dragged').toEqual([start]);
  await page.mouse.up();
  await page.clock.runFor(150); // less than it waits by itself
  await expect(height).not.toHaveText(start);

  await slider.focus();
  expect(await whileItChanges(() => page.keyboard.press('ArrowLeft')), 'while a key is held').toEqual([start]);
  await page.clock.runFor(400); // nobody let go of anything: it has settled
  await expect(height).not.toHaveText(start);
});
