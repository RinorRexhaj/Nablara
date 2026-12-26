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
    { what: 'the magnet beside the compass', path: 'compass/', at: [0.83, 0.45], by: [-150, 120], changes: [0, 1] },
    { what: 'the north end of that magnet', path: 'compass/', at: [0.83, 0.43], by: [-60, 120], changes: [2] },
    { what: 'the compass above Earth', path: 'compass/real-world/', at: [0.7, 0.18], by: [60, 250], changes: [0] },
    { what: 'a magnet of the motor', path: 'motor/', at: [0.64, 0.52], by: [90, 0], changes: [2] },
    { what: 'the charged ball', path: 'plane/', at: [0.735, 0.49], by: [-60, 0], changes: [1] },
  ] as const)
    test(`${what} can be taken, and the scene turns only beside it`, async ({ page }) => {
      await page.goto(`/labs/${path}`);
      await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
      const threeD = button(page, '3D');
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

  test('the motor is together at once', async ({ page }) => {
    await page.addInitScript(watch, false);
    await page.goto('/labs/motor/');
    await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
    await button(page, 'Step').click();
    expect(Math.max(...(await seen(page)))).toBe(0);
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
