import { accessibilityProblems, button, expect, fits, SIZES, test } from './setup.ts';

const LABS = '/labs/';
const LAB = '/labs/charged-particle/';

test.describe('the page of labs', () => {
  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('a lab that works has a card, which is a link, and the others are plain rows', async ({ page }) => {
      await page.goto(LABS);
      const ready = page.locator('h2:text("Ready to try") + ul > li');
      const later = page.locator('h2:text("Not built yet") + ul > li');
      await expect(ready).toHaveCount(1);
      await expect(ready.getByRole('link')).toHaveText(/northern lights/);
      await expect(later).toHaveCount(4);
      await expect(later.getByRole('link')).toHaveCount(0);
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
      await fits(page, ['h1', '.card h3', '.card .open', '.row h3', '.row p'], viewport.width < 1400);
      const spill = await page.locator('.card').evaluate((card) => card.scrollHeight - card.clientHeight);
      expect(spill, 'words that run out of the card').toBeLessThanOrEqual(0);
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

  for (const path of [LABS, LAB])
    test(`turning a tablet closes an open menu, so that it doesn't cover the page: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto(path);
      await button(page, 'Menu').click();
      await expect(button(page, 'Close menu')).toBeVisible();
      await page.setViewportSize({ width: 1024, height: 768 });
      await expect(page.locator('#side:popover-open')).toHaveCount(0);
      const side = await page.locator('#side').boundingBox();
      expect(side?.width).toBeLessThan(260);
      await expect(page.locator('h1').first()).toBeInViewport();
    });

  test('wide screens: open on the page of labs, a strip inside a lab', async ({ page }) => {
    await page.goto(LAB);
    await expect(page.getByText('Lenses and mirrors')).not.toBeInViewport();
    await button(page, 'Show the list of labs').click();
    await expect(page.getByText('Lenses and mirrors')).toBeInViewport();
    await expect(button(page, 'Hide the list of labs')).toHaveAttribute('aria-expanded', 'true');
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.getByRole('link', { name: 'All labs' }).click();
    await expect(page).toHaveURL(LABS);
    await button(page, 'Hide the list of labs').click();
    await expect(page.locator('.side').getByText('Lenses and mirrors')).not.toBeInViewport();
  });
});
