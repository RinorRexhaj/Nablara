import assert from 'node:assert/strict';
import test from 'node:test';
import { onSite } from '../apps/web/on-site.ts';
import { pagesOf, subjectsOf } from '../apps/web/pages.ts';
import { sidebar } from '../apps/web/sidebar.ts';
import { ARCHIVED, CATEGORIES } from '../labs/collection/src/catalogue.ts';

/** Labs that rest. What visitors see of it is tested in a browser, in apps/web. */

const every = CATEGORIES.flatMap(({ labs }) => labs).map(({ id }) => id);
/** Everything that the site makes from the list. */
function site(archived: readonly string[], all = false) {
  const shown = onSite({ CATEGORIES, ARCHIVED: archived }, all);
  const subjects = subjectsOf(shown.categories);
  return {
    subjects: subjects.map(({ name }) => name),
    cards: subjects.flatMap(({ cards }) => cards).map(({ id }) => id),
    menu: [...sidebar(subjects, '/').matchAll(/href="\/labs\/([^/"]+)\/"/g)].map(([, id]) => id),
    pages: pagesOf(shown),
  };
}
const rests = (pages: ReadonlyMap<string, () => string>, address: string) =>
  /This lab is resting/.test(pages.get(address)?.() ?? assert.fail(`no page for ${address}`));

test('every lab that rests is in the catalogue, and is named once', () => {
  assert.deepEqual(
    ARCHIVED.filter((id) => !every.includes(id)),
    [],
  );
  assert.equal(new Set(ARCHIVED).size, ARCHIVED.length);
});

test('labs that rest have no card and no place in the menu, and both their addresses say so', () => {
  const { cards, menu, pages, subjects } = site(ARCHIVED);
  assert.equal(cards.length, 1 + every.length - ARCHIVED.length);
  assert.deepEqual(menu, cards);
  assert.equal(pages.size, 2 * every.length);
  for (const id of every)
    for (const address of [`/labs/${id}/`, `/labs/${id}/real-world/`])
      assert.equal(rests(pages, address), ARCHIVED.includes(id), address);
  assert.ok(subjects.every((name) => subjectsOf(CATEGORIES).some((subject) => subject.name === name)));
});

test('taking one name out of the list brings that lab back everywhere, and its subject too', () => {
  const list = [...new Set([...ARCHIVED, 'rainbow', 'quake', 'hurricane', 'tsunami'])];
  const without = site(list);
  for (const [id, subject] of [
    ['rainbow', 'Light'],
    ['quake', 'Earth and weather'],
  ] as const) {
    const back = site(list.filter((other) => other !== id));
    assert.ok(!without.cards.includes(id) && !without.menu.includes(id) && rests(without.pages, `/labs/${id}/`));
    assert.ok(back.cards.includes(id) && back.menu.includes(id) && back.subjects.includes(subject));
    assert.ok(!rests(back.pages, `/labs/${id}/`) && !rests(back.pages, `/labs/${id}/real-world/`));
    assert.equal(back.cards.length, without.cards.length + 1);
    assert.equal(without.subjects.includes(subject), subject === 'Light', 'a subject without labs is gone');
  }
});

test('the switch brings all of them', () => {
  const { cards, subjects, pages } = site(ARCHIVED, true);
  assert.equal(cards.length, 1 + every.length);
  assert.equal(subjects.length, CATEGORIES.length);
  assert.ok(![...pages.keys()].some((address) => rests(pages, address)));
});

test('if a whole subject rests, lab 1 still stands in the first', () => {
  const [first, ...others] = site(every).subjects;
  assert.equal(first, CATEGORIES[0]?.name);
  assert.deepEqual(others, []);
});
