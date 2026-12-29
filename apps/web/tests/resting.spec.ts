import { ARCHIVED, CATEGORIES } from '@nablara/labs/catalogue';
import { onSite, WITH_ARCHIVED } from '../on-site.ts';
import { SEARCH_WORDS } from '../search-words.ts';
import { ALL_LABS, addressOf, CHARGED_PARTICLE, REAL_WORLD } from '../src/labs.ts';
import { expect, fits, SIZES, test } from './setup.ts';

/** Labs that rest: the site doesn't lead to them, and their old addresses say so. With NABLARA_ARCHIVED=1 none does. */
const { resting } = onSite();
const both = (id: string) => [addressOf(id), addressOf(id) + REAL_WORLD];
const every = CATEGORIES.flatMap(({ labs }) => labs).map(({ id }) => id);
const shown = [CHARGED_PARTICLE.id, ...every.filter((id) => !resting.includes(id))];

test('the page of labs has a card for every lab that doesn’t rest, and no other', async ({ request }) => {
  const html = await (await request.get(ALL_LABS)).text();
  const cards = [...html.matchAll(/<li class="card" id="([^"]+)"/g)].map(([, id]) => id);
  expect(cards).toHaveLength(1 + every.length - (WITH_ARCHIVED ? 0 : ARCHIVED.length));
  expect(cards.sort()).toEqual([...shown].sort());
});

test('no page and no file that it loads leads to a lab that rests', async ({ request }) => {
  const files = new Set<string>();
  /** Its address, its pictures and scripts, its question, or the words that find it. */
  const signs = CATEGORIES.flatMap(({ labs }) => labs)
    .filter(({ id }) => resting.includes(id))
    .map(({ id, question }) => ({
      id,
      texts: [question, SEARCH_WORDS[id] ?? id],
      link: new RegExp(`(labs/${id}\\b|assets/${id}-)`),
    }));
  const leads = (text: string) =>
    signs
      .filter(({ texts, link }) => link.test(text) || texts.some((words) => text.includes(words)))
      .map(({ id }) => id);
  for (const page of ['/', ALL_LABS, ...shown.flatMap(both)]) {
    const html = await (await request.get(page)).text();
    expect(html, page).toContain('<script type="module"');
    expect(leads(html), page).toEqual([]);
    for (const [file] of html.matchAll(/\/assets\/[^"]+\.js/g)) files.add(file);
  }
  // Scripts name the scripts that they load later, such as the words for the search.
  let search = false;
  for (const file of files) {
    const script = await (await request.get(file)).text();
    expect(leads(script), file).toEqual([]);
    search ||= script.includes(SEARCH_WORDS.freekick ?? '?');
    for (const [, name] of script.matchAll(/["'`](?:\.\/|\/?assets\/)([\w-]+\.js)["'`]/g)) files.add(`/assets/${name}`);
  }
  expect(search, 'the words for the search were among them').toBe(true);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const id of resting)
    test(`the old addresses of ${id} say that it rests, and lead to all labs`, async ({ page }) => {
      for (const address of both(id)) {
        await page.goto(address);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('This lab is resting.');
        await expect(page.getByText('It may come back.')).toBeVisible();
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
        await page.keyboard.press('Tab');
        await expect(page.getByRole('link', { name: 'See all labs' })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(ALL_LABS);
      }
    });
});

for (const id of resting.slice(0, 1)) // they are all the same page
  for (const viewport of SIZES)
    test(`the page of a resting lab fits ${viewport.width} × ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(addressOf(id));
      await fits(page, ['h1', 'p', '.btn']);
    });
