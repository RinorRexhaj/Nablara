import { readFileSync } from 'node:fs';
import { button, expect, type Page, test } from './setup.ts';

/** Things in a scene that can be taken and moved, and the first seconds of the motor. */

const ONLY_THE_SCENE = readFileSync('tests/only-the-scene.css', 'utf8');

test.use({ viewport: { width: 1440, height: 900 } });

const settings = (page: Page) =>
  page.getByRole('slider').evaluateAll((sliders) => sliders.map((slider) => (slider as HTMLInputElement).value));
const cursor = (page: Page) =>
  page.locator('.scene canvas').evaluate((canvas: HTMLCanvasElement) => canvas.style.cursor);

/** Presses at a place given as shares of the stage, moves by so many pixels, and lets go. */
async function drag(
  page: Page,
  [x, y]: readonly [number, number],
  [dx, dy]: readonly [number, number],
  during = async () => {},
) {
  const box = await page.locator('.scene canvas').boundingBox();
  if (!box) throw new Error('No scene');
  const [left, top] = [box.x + x * box.width, box.y + y * box.height];
  await page.mouse.move(left, top);
  await during();
  await page.mouse.down();
  await page.mouse.move(left + dx / 2, top + dy / 2, { steps: 4 });
  await page.mouse.move(left + dx, top + dy, { steps: 4 });
  await page.mouse.up();
}

test.describe('with the scene standing still', () => {
  // It opens paused then, so the things are where the test expects them.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const { what, path, at, by, changes } of [
    { what: 'the magnet beside the compass', path: 'compass/', at: [0.836, 0.45], by: [-150, 120], changes: [0, 1] },
    { what: 'the north end of that magnet', path: 'compass/', at: [0.836, 0.43], by: [-60, 120], changes: [2] },
    { what: 'the compass above Earth', path: 'compass/real-world/', at: [0.7, 0.18], by: [60, 250], changes: [0] },
    { what: 'a magnet of the motor', path: 'motor/', at: [0.64, 0.52], by: [90, 0], changes: [2] },
    { what: 'the charged ball', path: 'plane/', at: [0.735, 0.49], by: [-60, 0], changes: [1] },
    { what: 'the Moon', path: 'phases/', at: [0.235, 0.645], by: [120, 60], changes: [0] },
    { what: 'the sun over the sea', path: 'bluesky/real-world/', at: [0.761, 0.453], by: [-200, 90], changes: [0, 1] },
  ] as const)
    test(`${what} can be taken, and the scene turns only beside it`, async ({ page }) => {
      await page.goto(`/labs/${path}`);
      await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
      const threeD = page.locator('.views button').first();
      const start = await settings(page);
      await drag(page, at, by, async () => {
        await expect.poll(() => cursor(page)).toBe('grab');
      });
      const after = await settings(page);
      expect(after.flatMap((value, i) => (value === start[i] ? [] : [i]))).toEqual(changes);
      await expect(threeD).toHaveAttribute('aria-pressed', 'true');
      const scene = page.locator('.scene canvas');
      const before = await scene.screenshot({ style: ONLY_THE_SCENE });
      await drag(page, [0.03, 0.5], [60, 0]);
      expect(await settings(page)).toEqual(after);
      expect(before.equals(await scene.screenshot({ style: ONLY_THE_SCENE }))).toBe(false);
    });

  test('whoever looks at the sun and pulls it down keeps looking the same way', async ({ page }) => {
    await page.goto('/labs/bluesky/real-world/');
    const scene = page.locator('.scene canvas');
    await expect(scene).toBeVisible({ timeout: 20_000 });
    await page.getByRole('slider', { name: 'Height of the sun' }).fill('25');
    await button(page, 'Look at the sun').click();
    await expect(button(page, 'Look at the sun')).toHaveAttribute('aria-pressed', 'true');
    const box = await scene.boundingBox();
    if (!box) throw new Error('No scene');
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await expect.poll(() => cursor(page)).toBe('grab');
    await page.mouse.down();
    await page.mouse.move(x, y + 170, { steps: 6 });
    await page.mouse.up();
    const [height] = await settings(page);
    expect(Number(height)).toBeLessThan(17);
    // The sun is where it was let go, and no longer in the middle, where the camera would bring it.
    await page.mouse.move(x + 2, y + 170);
    await expect.poll(() => cursor(page)).toBe('grab');
    await page.mouse.move(x, y);
    await expect.poll(() => cursor(page)).not.toBe('grab');
    // The slider brings it back to the middle.
    await page.getByRole('slider', { name: 'Height of the sun' }).fill('40');
    await expect
      .poll(async () => {
        await page.mouse.move(x + 3, y);
        await page.mouse.move(x, y);
        return cursor(page);
      })
      .toBe('grab');
  });

  for (const turned of [0, 150])
    test(`on a phone the compass can be carried right to both poles${turned ? ', also in a turned view' : ''}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 428, height: 746 });
      await page.goto('/labs/compass/real-world/');
      const scene = page.locator('.scene canvas');
      await expect(scene).toBeVisible({ timeout: 20_000 });
      if (turned) await drag(page, [0.06, 0.45], [turned, 0]);
      const box = await scene.boundingBox();
      if (!box) throw new Error('No scene');
      // Where it is depends on the view, so the pointer looks for it, as a person's eyes would.
      let found = false;
      for (let y = 8; y < box.height && !found; y += 8)
        for (let x = 8; x < box.width && !found; x += 8) {
          await page.mouse.move(box.x + x, box.y + y);
          found = (await cursor(page)) === 'grab';
        }
      expect(found).toBe(true);
      const middle = box.x + box.width / 2;
      const where = page.getByRole('slider', { name: 'Where you are' });
      await page.mouse.down();
      await page.mouse.move(middle, box.y - 40, { steps: 12 }); // well past the end
      await expect(where).toHaveValue('90');
      await page.mouse.move(box.x + box.width - 8, box.y + box.height / 2, { steps: 12 });
      await page.mouse.move(middle, box.y + box.height + 60, { steps: 12 });
      await expect(where).toHaveValue('-90');
      await page.mouse.up();
    });

  test('holding the car down starts it, even from a pause', async ({ page }) => {
    await openCar(page);
    await expect(button(page, 'Play')).toBeVisible();
    await page.mouse.move(...(await place(page, ON_THE_CAR)));
    await page.mouse.down();
    await expect(button(page, 'Pause')).toBeVisible();
    await expect.poll(() => speed(page)).toBeGreaterThan(3);
    await page.mouse.up();
    await expect.poll(() => settings(page)).toEqual(['0']);
  });

  test('the motor is together at once', async ({ page }) => {
    await page.addInitScript(watch, false);
    await page.goto('/labs/motor/');
    await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
    await button(page, 'Step').click();
    expect(Math.max(...(await seen(page)))).toBe(0);
  });
});

const [ON_THE_CAR, ABOVE_THE_CAR] = [[0.5, 0.6] as const, [0.5, 0.12] as const];
async function openCar(page: Page): Promise<void> {
  await page.goto('/labs/motor/real-world/');
  await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
}
/** A place given as shares of the stage, in pixels of the page. */
async function place(page: Page, [x, y]: readonly [number, number]): Promise<[number, number]> {
  const box = await page.locator('.scene canvas').boundingBox();
  if (!box) throw new Error('No scene');
  return [box.x + x * box.width, box.y + y * box.height];
}
const speed = async (page: Page) =>
  Number((await page.getByText(/^\d+ km\/h$/).innerText({ timeout: 5000 })).replace(' km/h', ''));

test.describe('the car as its own pedal', () => {
  test('goes while it is held, more or less as it is pulled, and rolls when it is let go', async ({ page }) => {
    test.slow(); // a processor draws the car, slowly on GitHub
    await openCar(page);
    const [x, y] = await place(page, ON_THE_CAR);
    await page.mouse.move(x, y);
    await expect.poll(() => cursor(page)).toBe('pointer');
    await page.mouse.down();
    await expect.poll(() => settings(page)).toEqual(['50']);
    await expect.poll(() => speed(page)).toBeGreaterThan(5);
    await page.mouse.move(x + 60, y);
    await expect.poll(async () => Number((await settings(page))[0])).toBeGreaterThan(60);
    await page.mouse.move(x + 500, y);
    await expect.poll(() => settings(page)).toEqual(['100']);
    await page.mouse.move(x - 200, y);
    await expect.poll(async () => Number((await settings(page))[0])).toBeLessThan(-10);
    await page.mouse.up();
    await expect.poll(() => settings(page)).toEqual(['0']);
    await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true');

    // A press that the browser takes away lets go of it too.
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect.poll(() => settings(page)).toEqual(['50']);
    await page
      .locator('.scene canvas')
      .evaluate((canvas) => canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })));
    await expect.poll(() => settings(page)).toEqual(['0']);
    await page.mouse.up();
  });

  test('keeps the praise for a goal when it is let go, and until it is held again', async ({ page }) => {
    test.slow(); // the car needs seven seconds to get there, and longer where a processor draws it
    await openCar(page);
    const praise = page.getByText('The field ran ever faster');
    const [x, y] = await place(page, ON_THE_CAR);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 500, y);
    await expect(praise).toBeVisible({ timeout: 60_000 }); // 100 km/h
    await page.mouse.up();
    await expect.poll(() => settings(page)).toEqual(['0']);
    await expect(praise).toBeVisible();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect(praise).toBeHidden();
    await page.mouse.up();
  });

  test.describe('while it is paused', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    for (const { where, view, zoom, at } of [
      { where: 'beside it', view: '3D', zoom: 0, at: ABOVE_THE_CAR },
      { where: 'beside its motor', view: 'The motor', zoom: 0, at: ON_THE_CAR },
      { where: 'when it fills the picture', view: '3D', zoom: 4, at: ON_THE_CAR },
    ] as const)
      test(`leaves the view to a press ${where}`, async ({ page }) => {
        await openCar(page);
        await button(page, view).click();
        await page.mouse.move(...(await place(page, ABOVE_THE_CAR)));
        for (let i = 0; i < zoom; i++) await page.mouse.wheel(0, -300);
        const [x, y] = await place(page, at);
        await page.mouse.move(x, y);
        await expect.poll(() => cursor(page)).toBe('');
        await page.mouse.down();
        await page.mouse.move(x + 90, y, { steps: 4 });
        expect(await settings(page)).toEqual(['0']);
        await page.mouse.up();
        await expect(button(page, view)).toHaveAttribute('aria-pressed', 'false');
        await expect(button(page, 'Play')).toBeVisible(); // the car wasn't started either
      });
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test('is let go for a second finger, which zooms', async ({ page }) => {
      await openCar(page);
      const [x, y] = await place(page, ON_THE_CAR);
      const session = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...fingers: number[]) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map((x, id) => ({ x, y, id })) });
      await touch('touchStart', x);
      await expect.poll(() => settings(page)).toEqual(['50']);
      await touch('touchStart', x, x + 40);
      await expect.poll(() => settings(page)).toEqual(['0']);
      for (let i = 1; i <= 8; i++) await touch('touchMove', x - i * 8, x + 40 + i * 8);
      await touch('touchEnd');
      await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'false');
      expect(await settings(page)).toEqual(['0']);
      // So close now that a finger on the car turns the view.
      await touch('touchStart', x);
      await touch('touchMove', x + 30);
      expect(await settings(page)).toEqual(['0']);
      await touch('touchEnd');
    });
  });
});

/** Notes how far apart the motor is in each frame. With `press`, a key is pressed while its pieces are on their way. */
function watch(press: boolean): void {
  const seen: number[] = [];
  Object.assign(window, { seen });
  let pressed = !press;
  const look = () => {
    const sliders = [...document.querySelectorAll<HTMLInputElement>('input[type=range]')];
    const slider = sliders.find(({ labels }) => labels?.[0]?.textContent?.includes('Take apart'));
    if (slider) seen.push(slider.valueAsNumber);
    if (!pressed && slider && slider.valueAsNumber > 0 && slider.valueAsNumber < 95) {
      pressed = true;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
      seen.push(-1);
    }
    requestAnimationFrame(look);
  };
  look();
}
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: number[] }).seen);

test('the pieces of the motor come together once, and stay', async ({ page }) => {
  await page.addInitScript(watch, false);
  await page.goto('/labs/motor/');
  await expect.poll(async () => (await seen(page)).at(-1), { timeout: 20_000 }).toBe(0);
  const values = await seen(page);
  expect(values[0]).toBeGreaterThan(50);
  expect(values).toEqual(values.toSorted((a, b) => b - a)); // never apart again
});

test('a key puts the motor together at once', async ({ page }) => {
  await page.addInitScript(watch, true);
  await page.goto('/labs/motor/');
  await expect.poll(async () => (await seen(page)).at(-1), { timeout: 20_000 }).toBe(0);
  const values = await seen(page);
  const after = values.slice(values.indexOf(-1) + 1);
  // One more frame may pass before the page shows it.
  expect(after.slice(0, 3)).toContain(0);
});
