import { readFileSync } from 'node:fs';
import { CATEGORIES } from '@nablara/labs/catalogue';
import { accessibilityProblems, button, cutOff, expect, type Page, test } from './setup.ts';

/** What every lab in the catalogue has to do in a real browser. How each one plays is tested without one, in labs/collection. */

const ONLY_THE_SCENE = readFileSync('tests/only-the-scene.css', 'utf8');

// The labs open paused then, and draw only when something changes. Running, they keep the processor busy with pictures.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** What lies over the scene: none of it may cover another part of it, or stick out of the stage. */
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const stage = document.querySelector('.stage')?.getBoundingClientRect();
    const boxes = [...document.querySelectorAll('.stage :is(.key, .readouts, .chart, .slow, .views)')]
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

async function check(page: Page, title: string) {
  await expect(page.locator('.title')).toHaveText(title);
  await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 20_000 });
  const step = button(page, 'Step');
  if (await step.isVisible()) await step.click(); // some labs have no time
  // A picture of one colour is a few kilobytes at this size. Even the emptiest scene has far more to it.
  const picture = await page.locator('.scene canvas').screenshot({ style: ONLY_THE_SCENE });
  expect(picture.length, `${title}: the scene is empty`).toBeGreaterThan(5000);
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

for (const { name, labs } of CATEGORIES)
  test.describe(name, () => {
    for (const { id, question, idea, world } of labs)
      test(`${id}: ${question}`, async ({ page }) => {
        test.slow(); // both parts, at three sizes each
        await page.goto(`/labs/${id}/`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(question);
        await check(page, idea.title);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.locator('.parts').getByRole('link', { name: 'In the real world' }).click();
        await expect(page).toHaveURL(`/labs/${id}/real-world/`);
        await check(page, world.title);
      });
  });
