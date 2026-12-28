import { accessibilityProblems, button, expect, type Page, test } from './setup.ts';

const SKIP = 'Skip the close-up';

/** Sets up a kick over the wall that goes in, and shoots. */
async function score(page: Page) {
  await page.goto('/labs/freekick/real-world/');
  await expect(page.locator('.stage canvas')).toBeVisible();
  for (const [name, value] of [
    ['Aim', '-7'],
    ['Height', '21'],
    ['Speed', '80'],
  ] as const)
    await page.getByRole('slider', { name }).fill(value);
  await button(page, 'Shoot').click();
}

test('a goal is shown slowly and from close by, and Escape or the button end that', async ({ page }) => {
  test.setTimeout(240_000); // two real kicks, and on GitHub they took all of 90 seconds: its processors draw this scene slowly
  await score(page);
  const [skip, slow] = [page.getByRole('button', { name: SKIP }), page.locator('.stage .slow')];
  await expect(skip).toBeVisible({ timeout: 40_000 });
  await expect(slow).toHaveText('Slowed 3.3 times');
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(skip).toBeHidden();
  await expect(slow).toHaveText('Slowed 1.4 times');

  await button(page, 'Shoot').click();
  await expect(skip).toBeVisible({ timeout: 40_000 });
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(skip).toBeHidden();
  // The keyboard stays in the scene.
  await expect(page.getByRole('button', { name: '3D' })).toBeFocused();
});

test.describe('for people who turn motion off', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('a goal is not shown slowly, and one press of Step goes to the kick', async ({ page }) => {
    test.slow(); // two real kicks
    const words = page.locator('.now');
    // On a busy computer the ball can be in the goal before Pause is pressed. Then the page is opened again.
    await expect(async () => {
      await score(page);
      await button(page, 'Pause').click();
      await button(page, 'Shoot').click();
      await button(page, 'Pause').click();
      await expect(words).toContainText('Here comes the run-up.', { timeout: 1000 });
    }).toPass();
    await button(page, 'Step').click();
    await expect(words).toContainText('The ball is on its way.');
    await button(page, 'Play').click();
    await expect(words).toContainText('Goal!', { timeout: 40_000 });
    await expect(page.locator('.stage .slow')).toHaveText('Slowed 1.4 times');
    await expect(page.getByRole('button', { name: SKIP })).toHaveCount(0);
  });
});
