import { CATEGORIES } from '@nablara/labs/catalogue';
import { addressOf, CHARGED_PARTICLE, REAL_WORLD } from '../src/labs.ts';
import { expect, test } from './setup.ts';

const FILES = { '/icon-32.png': 'image/png', '/icon.svg': 'image/svg+xml', '/apple-touch-icon.png': 'image/png' };

test('every page has the icon for the tab', async ({ request }) => {
  // A missing file would come back as a page, so its kind counts too.
  for (const [file, kind] of Object.entries(FILES)) {
    const answer = await request.get(file);
    expect(answer.ok(), file).toBe(true);
    expect(answer.headers()['content-type'], file).toContain(kind);
  }
  const labs = [CHARGED_PARTICLE, ...CATEGORIES.flatMap(({ labs }) => labs)].map(({ id }) => addressOf(id));
  expect(labs.length).toBeGreaterThan(50); // also the addresses of labs that rest
  for (const page of ['/', '/labs/', ...labs.flatMap((lab) => [lab, lab + REAL_WORLD])]) {
    const html = await (await request.get(page)).text();
    expect(html, page).toContain('<title>');
    for (const file of Object.keys(FILES)) expect(html, page).toContain(`href="${file}"`);
  }
});
