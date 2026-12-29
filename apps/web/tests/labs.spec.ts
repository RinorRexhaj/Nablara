import { onSite } from '../on-site.ts';
import { accessibilityProblems, button, cutOff, expect, fits, type Page, SIZES, test } from './setup.ts';

const LABS = '/labs/';
const LAB = '/labs/charged-particle/';
/** Lab 1 has a package of its own and comes on top of the catalogue. */
const { categories: CATEGORIES } = onSite();
const HOW_MANY = CATEGORIES.reduce((sum, { labs }) => sum + labs.length, 1);

const PHONE = { width: 375, height: 812 };
const strip = (page: Page) => page.getByRole('navigation', { name: 'Nablara' });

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

    for (const { size, links } of [
      { size: { width: 1280, height: 720 }, links: 'Nablara' },
      { size: PHONE, links: 'Subjects' },
    ])
      test(`links lead to the subjects, at ${size.width} × ${size.height}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto(LABS);
        await page.getByRole('navigation', { name: links }).getByRole('link', { name: 'Space' }).click();
        await expect(page.getByRole('heading', { name: 'Space', exact: true })).toBeInViewport();
        await expect(page.getByRole('searchbox')).toBeHidden(); // it would do nothing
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
      const subjects = viewport.width >= 1000 ? '.jump' : '.jumps a';
      await fits(page, ['h1', subjects, '.search .box', '.card:first-child h3'], true);
      const spills = await page
        .locator('.card')
        .evaluateAll((cards) => cards.filter((card) => card.scrollHeight > card.clientHeight).map(({ id }) => id));
      expect(spills, 'words that run out of the card').toEqual([]);
    });
});

test.describe('the search on the page of labs', () => {
  const field = (page: Page) => page.getByRole('searchbox', { name: 'Find a lab' });
  const cards = (page: Page) => page.locator('.card:visible');
  const status = (page: Page) => page.locator('.search').getByRole('status');

  for (const viewport of [{ width: 1280, height: 720 }, PHONE])
    test(`it leaves the cards that fit, at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(LABS);
      // Find leads to the field from anywhere on the page.
      await page.getByRole('heading', { name: 'Space', exact: true }).scrollIntoViewIfNeeded();
      if (viewport === PHONE) await button(page, 'Menu').click();
      await button(page, 'Find').click();
      await expect(field(page)).toBeFocused();
      await expect(field(page)).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.side:popover-open')).toHaveCount(0);

      await page.keyboard.type('day');
      await expect(cards(page)).toHaveCount(2);
      await expect(status(page)).toHaveText('2 labs');
      await expect(page.locator('#main h2:visible')).toHaveText(['Space']);
      expect(await cutOff(page)).toEqual({ sideways: 0, cut: [] });
      expect(await accessibilityProblems(page)).toEqual([]);

      // The field stays on top of the cards that go by, and nothing shows above it.
      await field(page).fill('light');
      await page.locator('#main').evaluate((main) => main.scrollTo({ top: 900, behavior: 'instant' }));
      const above = await field(page).evaluate((field) => {
        const { left, top } = field.getBoundingClientRect();
        const edge = document.querySelector('#main')?.getBoundingClientRect().top ?? 0;
        const at = (y: number) => document.elementFromPoint(left + 10, y);
        return { field: at(top + 10) === field, card: !!at(edge + 2)?.closest('.card') };
      });
      expect(above).toEqual({ field: true, card: false });

      // Never a dead end: a subject without a match brings all cards back, and goes there.
      await field(page).fill('zzz');
      await expect(status(page)).toHaveText('No lab has that word yet. Try another one.');
      await expect(cards(page)).toHaveCount(0);
      expect(await accessibilityProblems(page)).toEqual([]);
      const subjects = page.getByRole('navigation', { name: viewport === PHONE ? 'Subjects' : 'Nablara' });
      await subjects.getByRole('link', { name: /^Space/ }).click();
      await expect(cards(page)).toHaveCount(HOW_MANY);
      await expect(field(page)).toHaveValue('');
      await expect(page.getByRole('heading', { name: 'Space', exact: true })).toBeInViewport();
    });

  for (const viewport of [PHONE, { width: 640, height: 400 }, { width: 320, height: 256 }])
    test(`on small screens typing takes the field to the top, at ${viewport.width} × ${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(LABS);
      await button(page, 'Menu').click();
      await button(page, 'Find').click();
      await page.keyboard.type('day');
      await expect(cards(page)).toHaveCount(2);
      const top = () => field(page).evaluate((field) => field.getBoundingClientRect().top);
      await expect.poll(top).toBeLessThan(90);
      await expect(field(page)).toBeInViewport({ ratio: 1 });
      await expect(cards(page).first()).toBeInViewport();
      await page.keyboard.press('Enter');
      const under = await page.locator('.card a:focus').evaluate((link) => {
        const { left, top } = link.getBoundingClientRect();
        return !!document.elementFromPoint(left + 5, top + 5)?.closest('.search');
      });
      expect(under).toBe(false);
    });

  test('from the keyboard: Enter goes to the best card, and once more opens it. Back keeps the search', async ({
    page,
  }) => {
    await page.goto(LABS);
    await page.keyboard.press('Control+k');
    await expect(field(page)).toBeFocused();
    await page.keyboard.type('football');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('link', { name: /free kick/ })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/labs/freekick/');
    await page.goBack();
    await expect(field(page)).toHaveValue('football');
    await expect(cards(page)).toHaveCount(1);
  });

  test('the strip marks the subject in view', async ({ page }) => {
    await page.goto(LABS);
    const marked = strip(page).locator('.jump[aria-current]');
    await expect(strip(page).getByRole('link', { name: 'All labs' })).toHaveAttribute('aria-current', 'page');
    await expect(marked).toHaveCount(0);
    await page
      .getByRole('heading', { name: 'Light', exact: true })
      .evaluate((name) => name.scrollIntoView({ behavior: 'instant' }));
    await expect(marked).toHaveAccessibleName('Light');
    await page.locator('#main').evaluate((main) => main.scrollTo({ top: main.scrollHeight, behavior: 'instant' }));
    await expect(marked).toHaveAccessibleName(CATEGORIES.at(-1)?.name ?? '');
  });
});

test.describe('the sidebar', () => {
  /** The labs of one subject, in the column that its button opens. */
  const column = (page: Page, subject: string) =>
    page.locator('.column', { has: page.getByRole('heading', { name: subject }) });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    for (const viewport of [{ width: 1280, height: 720 }, PHONE])
      test(`it leads from one lab to another, at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(LAB);
        if (viewport === PHONE) await button(page, 'Menu').click();
        await expect(button(page, 'Find')).toBeHidden(); // it would do nothing
        await button(page, 'Space').click();
        await strip(page).getByRole('link', { name: 'Black holes' }).click();
        await expect(page).toHaveURL('/labs/blackhole/');
      });
  });

  test('every lab is under its subject', async ({ page }) => {
    await page.goto(LAB);
    for (const [i, { name, labs }] of CATEGORIES.entries()) {
      await button(page, name).click();
      const names = labs.map((lab) => lab.name);
      await expect(column(page, name).locator('.name')).toHaveText(i === 0 ? ['Charged particle', ...names] : names);
      await expect(page.locator('.column:popover-open')).toHaveCount(1);
    }
  });

  test('wide screens: a subject opens over the scene, which keeps its size', async ({ page }) => {
    await page.goto('/labs/galaxies/');
    await expect(button(page, 'Pause')).toBeVisible();
    const stage = page.locator('.stage:visible');
    const before = await stage.boundingBox();
    const space = button(page, 'Space');
    await expect(space).toHaveAttribute('aria-current', 'true');
    await space.press('Enter');
    const here = column(page, 'Space').getByRole('link', { name: 'Colliding galaxies' });
    await expect(here).toBeInViewport({ ratio: 1 }); // the last one
    await expect(here).toHaveAttribute('aria-current', 'page');
    expect(await stage.boundingBox()).toEqual(before);
    expect(await cutOff(page)).toEqual({ sideways: 0, cut: [] });
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(here).toBeHidden();
    await expect(space).toBeFocused();
    await button(page, 'Light').click();
    await column(page, 'Light').getByRole('link', { name: 'Blue sky' }).click();
    await expect(page).toHaveURL('/labs/bluesky/');
  });

  test('small screens: the menu shows the subjects, with the labs of this one beside them', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto(LAB);
    await button(page, 'Menu').click();
    const menu = strip(page);
    await expect(menu.getByRole('link', { name: 'Charged particle' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Black holes' })).toBeHidden();
    expect(await cutOff(page)).toEqual({ sideways: 0, cut: [] });
    expect(await accessibilityProblems(page)).toEqual([]);
    await button(page, 'Space').click();
    await expect(menu.getByRole('link', { name: 'Black holes' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Charged particle' })).toBeHidden();
    await button(page, 'Close menu').click();
    await expect(menu).toBeHidden();
    await button(page, 'Menu').click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape'); // first the labs, then the subjects
    await expect(menu).toBeHidden();
  });

  for (const path of [LABS, LAB])
    test(`turning a tablet closes an open menu, so that it doesn't cover the page: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto(path);
      await button(page, 'Menu').click();
      await expect(button(page, 'Close menu')).toBeVisible();
      await page.setViewportSize({ width: 1024, height: 768 });
      await expect(page.locator(':popover-open')).toHaveCount(0);
      const side = await page.locator('#side').boundingBox();
      expect(side?.width).toBeLessThan(100);
      await expect(page.locator('h1').first()).toBeInViewport();
    });

  test.describe('Find in a lab', () => {
    const find = (page: Page) => page.getByRole('searchbox', { name: 'A word that the lab is about' });
    const results = (page: Page) => page.locator('.results').getByRole('link');

    test('a word leaves the labs that fit, and Enter opens the best one', async ({ page }) => {
      await page.goto('/labs/tides/');
      await page.keyboard.press('ControlOrMeta+k');
      await expect(find(page)).toBeFocused();
      await expect(results(page)).toHaveCount(HOW_MANY);
      expect(await accessibilityProblems(page)).toEqual([]);
      await page.keyboard.type('day');
      await expect(results(page)).toHaveCount(2);
      await expect(page.locator('#find').getByRole('status')).toHaveText('2 labs');
      await expect(results(page).first()).toBeInViewport({ ratio: 1 }); // the list was scrolled to this lab before
      expect(await cutOff(page)).toEqual({ sideways: 0, cut: [] });
      await page.keyboard.press('ArrowDown');
      await expect(results(page).first()).toBeFocused();
      await page.keyboard.press('ArrowUp');
      await expect(find(page)).toBeFocused();
      await find(page).fill('football');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL('/labs/freekick/');
    });

    test('on a phone it is in the menu', async ({ page }) => {
      await page.setViewportSize(PHONE);
      await page.goto('/labs/compass/');
      await button(page, 'Menu').click();
      await button(page, 'Find').click();
      await find(page).fill('wi-fi');
      await expect(results(page)).toHaveCount(1);
      expect(await cutOff(page)).toEqual({ sideways: 0, cut: [] });
      expect(await accessibilityProblems(page)).toEqual([]);
      await results(page).click();
      await expect(page).toHaveURL('/labs/wifi/');
    });

    test('it finds the same labs as the page of labs', async ({ page }) => {
      const words = ['moon', 'car', 'water', 'light', 'magnets', 'phone', 'sound', 'plane', 'heat', 'bay', 'Andromeda'];
      const found: Record<string, string[]>[] = [];
      for (const [path, links] of [
        [LABS, '.card:visible a'],
        ['/labs/compass/', '.results li:visible a'],
      ] as const) {
        await page.goto(path);
        await page.keyboard.press('ControlOrMeta+k');
        await expect(page.locator(links)).toHaveCount(HOW_MANY);
        const here: Record<string, string[]> = {};
        for (const word of words) {
          await page.getByRole('searchbox').fill(word);
          here[word] = await page
            .locator(links)
            .evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).pathname));
        }
        found.push(here);
      }
      expect(found[1]).toEqual(found[0]);
      const ids = CATEGORIES.flatMap(({ labs }) => labs).map(({ id }) => id);
      const moon = ids.filter((id) => ['phases', 'eclipse', 'tides'].includes(id)); // of these, the ones that don't rest
      expect(found[0]?.moon).toEqual(moon.map((id) => `/labs/${id}/`));
      expect(found[0]?.Andromeda).toEqual(['/labs/galaxies/']);
    });
  });
});

test('when the search can’t be downloaded, Find says so and the subjects still work', async ({ page, errors }) => {
  await page.goto('/labs/compass/');
  await expect(button(page, 'Pause')).toBeVisible();
  await page.route(/find-lab.*\.js$/, (route) => route.abort());
  await button(page, 'Find').click();
  await expect(page.locator('#find').getByRole('status')).toContainText('The search didn’t load');
  await button(page, 'Space').click();
  await expect(strip(page).getByRole('link', { name: 'Tides' })).toBeVisible();
  errors.length = 0; // the browser itself reports the file that didn't come
});
