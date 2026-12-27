import { CATEGORIES } from '@nablara/labs/catalogue';
import { accessibilityProblems, button, cutOff, expect, fits, SIZES, test } from './setup.ts';

const LABS = '/labs/';
const LAB = '/labs/charged-particle/';
/** Lab 1 has a package of its own and comes on top of the catalogue. */
const HOW_MANY = CATEGORIES.reduce((sum, { labs }) => sum + labs.length, 1);

test.describe('the page of labs', () => {
  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('every lab has a card in its subject, and the card is a link', async ({ page }) => {
      await page.goto(LABS);
      await expect(page.locator('.card')).toHaveCount(HOW_MANY);
      for (const [i, { name, labs }] of CATEGORIES.entries()) {
        const links = page.getByRole('list', { name, exact: true }).getByRole('link');
        const questions = labs.map(({ question }) => question);
        await expect(links).toHaveText(i === 0 ? [/northern lights/, ...questions] : questions);
      }
    });

    test('the links on top lead to the subjects', async ({ page }) => {
      await page.goto(LABS);
      await page.getByRole('navigation', { name: 'Subjects' }).getByRole('link', { name: 'Earth and weather' }).click();
      await expect(page.getByRole('heading', { name: 'Earth and weather' })).toBeInViewport();
    });
  });

  test('every card has both pictures', async ({ page }) => {
    await page.goto(LABS);
    const missing = await page.locator('.card img').evaluateAll(async (images) => {
      const loaded = images.map(async (image) => {
        const { src } = image as HTMLImageElement;
        const copy = new Image();
        copy.src = src;
        return copy.decode().then(
          () => '',
          () => src,
        );
      });
      return (await Promise.all(loaded)).filter(Boolean);
    });
    expect(missing).toEqual([]);
    await expect(page.locator('.card img')).toHaveCount(2 * HOW_MANY);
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
      await fits(page, ['h1', '.jumps a', '.card:first-child h3'], true);
      const spills = await page
        .locator('.card')
        .evaluateAll((cards) => cards.filter((card) => card.scrollHeight > card.clientHeight).map(({ id }) => id));
      expect(spills, 'words that run out of the card').toEqual([]);
    });
});

test.describe('the sidebar', () => {
  test('small screens: the menu lists every lab by subject, and Escape closes it', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(LAB);
    await button(page, 'Menu').click();
    const menu = page.getByRole('navigation', { name: 'Nablara' });
    await expect(menu.locator('details li')).toHaveCount(HOW_MANY);
    await expect(menu.getByRole('link', { name: 'Charged particle' })).toBeVisible(); // its subject is open
    await expect(menu.getByRole('link', { name: 'Gravity slingshot' })).toBeHidden();
    await menu.getByText('Space', { exact: true }).click();
    await expect(menu.getByRole('link', { name: 'Gravity slingshot' })).toBeVisible();
    expect(await cutOff(page)).toEqual({ sideways: 0, cut: [] });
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
    const compass = page.locator('.side').getByRole('link', { name: 'Compass' });
    await page.goto(LAB);
    await expect(compass).toBeHidden();
    await button(page, 'Show the list of labs').click();
    await expect(compass).toBeInViewport();
    await expect(button(page, 'Hide the list of labs')).toHaveAttribute('aria-expanded', 'true');
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.getByRole('link', { name: 'All labs' }).click();
    await expect(page).toHaveURL(LABS);
    await expect(page.locator('.side').getByText('Space', { exact: true })).toBeInViewport();
    await button(page, 'Hide the list of labs').click();
    await expect(page.locator('.side').getByText('Space', { exact: true })).toBeHidden();
  });
});
