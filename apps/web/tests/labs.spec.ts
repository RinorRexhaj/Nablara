import { accessibilityProblems, button, expect, fits, SIZES, test } from './setup.ts';

const LABS = '/labs/';
const LAB = '/labs/charged-particle/';

test.describe('the page of labs', () => {
  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('every lab has a card, and only a lab that works is a link', async ({ page }) => {
      await page.goto(LABS);
      const cards = page.locator('.card');
      await expect(cards).toHaveCount(5);
      await expect(cards.getByRole('link')).toHaveCount(1);
      await expect(cards.filter({ hasText: 'First part ready' }).getByRole('link')).toHaveText(/northern lights/);
      await expect(cards.filter({ hasNot: page.getByRole('link') }).locator('.card-top b')).toHaveText(
        Array(4).fill('Not built yet'),
      );
    });
  });

  test('pressing anywhere on a card opens the lab, already running', async ({ page }) => {
    await page.goto(LABS);
    await page.locator('.card').first().locator('.pair').click({ force: true }); // the link lies over the picture
    await expect(page).toHaveURL(LAB);
    await expect(button(page, 'Pause')).toBeVisible();
  });

  for (const viewport of SIZES)
    test(`it fits ${viewport.width} × ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(LABS);
      await fits(page, ['h1', '.card h2', '.card dd'], viewport.width < 1400);
      const sizes = await page
        .locator('.card')
        .evaluateAll((cards) => cards.map((card) => [card.clientWidth, card.clientHeight].join(' × ')));
      expect(new Set(sizes).size, sizes.join(', ')).toBe(1);
    });
});

test.describe('the sidebar', () => {
  test('small screens: the menu lists every lab, and Escape closes it', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(LAB);
    await button(page, 'Menu').click();
    const menu = page.getByRole('navigation', { name: 'Nablara' });
    await expect(menu.getByRole('list', { name: 'Physics' }).getByRole('listitem')).toHaveCount(5);
    await expect(menu.getByText('Not built yet')).toHaveCount(4);
    await expect(menu.getByRole('link', { name: /Charged particle/ })).toBeVisible();
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });

  test('wide screens: open on the page of labs, a strip of numbers inside a lab', async ({ page }) => {
    await page.goto(LAB);
    await expect(page.getByText('Lenses and mirrors')).not.toBeInViewport();
    await button(page, 'Show the names of the labs').click();
    await expect(page.getByText('Lenses and mirrors')).toBeInViewport();
    await expect(button(page, 'Show only the numbers of the labs')).toHaveAttribute('aria-expanded', 'true');
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.getByRole('link', { name: 'All labs' }).click();
    await expect(page).toHaveURL(LABS);
    await button(page, 'Show only the numbers of the labs').click();
    await expect(page.locator('.side').getByText('Lenses and mirrors')).not.toBeInViewport();
  });
});
