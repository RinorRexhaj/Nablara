import { button, expect, type Page, test } from './setup.ts';

/** The highest the page may send to the loudspeakers, as in packages/lab/src/sound.ts, and a hair for rounding. */
const LIMIT = 0.3 + 1e-6;

interface Heard {
  /** The states of every audio context that the page made. */
  contexts: () => string[];
  /** The highest sample since the last time it was asked. */
  peak: () => number;
}

/** Listens in on whatever the page sends to the loudspeakers. Call it before opening the page. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const made: BaseAudioContext[] = [];
    let most = 0;
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
      if (to !== this.context.destination) return connect.call(this, to);
      const tap = this.context.createScriptProcessor(512, 1, 1);
      tap.onaudioprocess = (event) => {
        const from = event.inputBuffer.getChannelData(0);
        event.outputBuffer.getChannelData(0).set(from);
        for (const one of from) most = Math.max(most, Math.abs(one));
      };
      made.push(this.context);
      connect.call(this, tap);
      connect.call(tap, to);
      return to;
    } as typeof AudioNode.prototype.connect;
    Object.assign(window, {
      heard: {
        contexts: () => made.map((context) => context.state),
        peak: () => {
          const was = most;
          most = 0;
          return was;
        },
      } satisfies Heard,
    });
  });

const contexts = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard }).heard.contexts());
const peak = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard }).heard.peak());

test('the siren is silent until "Sound" is pressed, stays under the limit, and stops with Pause', async ({ page }) => {
  await listen(page);
  await page.goto('/labs/siren/real-world/');
  await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
  const sound = button(page, 'Sound');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(await contexts(page)).toEqual([]);

  await sound.press('Enter');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Drive again').click();
  let loudest = 0;
  await expect
    .poll(async () => {
      loudest = Math.max(loudest, await peak(page));
      return loudest;
    })
    .toBeGreaterThan(0.01);
  expect(loudest).toBeLessThanOrEqual(LIMIT);

  await button(page, 'Pause').click();
  await expect(page.locator('.hear-note')).toHaveText('You hear it while the run plays.');
  await page.waitForTimeout(500);
  await peak(page);
  await page.waitForTimeout(500);
  expect(await peak(page)).toBeLessThan(0.001);

  await sound.press('Space');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => contexts(page)).toEqual(['closed']);
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 667 } });

  test('the boom is heard under the limit, and leaving the part closes the sound', async ({ page }) => {
    await listen(page);
    const jet = page.waitForResponse(/\/jet-.*\.glb$/);
    await page.goto('/labs/boom/real-world/');
    expect((await jet).ok()).toBe(true); // without the file a simpler jet is drawn, and nobody would notice
    await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
    await button(page, 'Sound').tap();
    // Slower than sound, the jet is heard from the start.
    await page.locator('.controls input[type=range]').first().fill('0.8');
    await button(page, 'Fly again').tap();
    let loudest = 0;
    await expect
      .poll(async () => {
        loudest = Math.max(loudest, await peak(page));
        return loudest;
      })
      .toBeGreaterThan(0.005);
    expect(loudest).toBeLessThanOrEqual(LIMIT);

    await page.locator('.parts').getByRole('link', { name: 'The idea' }).tap();
    await expect(page).toHaveURL('/labs/boom/');
    await expect.poll(() => contexts(page)).toEqual(['closed']);
    await expect(button(page, 'Sound')).toHaveAttribute('aria-pressed', 'false');
  });
});
