import assert from 'node:assert/strict';
import test from 'node:test';
import { subjectsOf } from '../apps/web/pages.ts';
import { SEARCH_WORDS } from '../apps/web/search-words.ts';
import { plain, search } from '../apps/web/src/search.ts';
import { CATEGORIES } from '../labs/collection/src/catalogue.ts';

/** The search of the site, with the words of every lab, also those that rest. What it does to a page is tested in a browser, in apps/web. */
const all = subjectsOf(CATEGORIES).flatMap(({ name: subject, cards }) =>
  cards.map(({ id, name, question, idea, andThen, place }) => ({
    id,
    subject: plain(subject),
    shown: plain(`${name} ${question}`),
    about: plain(`${idea} ${andThen} ${place} ${SEARCH_WORDS[id]}`),
  })),
);
const found = (asked: string) => search(all, asked).fits.map(({ id }) => id);

test('every lab has words for the search, and no word belongs to a lab that is gone', () => {
  assert.deepEqual(Object.keys(SEARCH_WORDS).sort(), all.map(({ id }) => id).sort());
  for (const [id, words] of Object.entries(SEARCH_WORDS)) assert.equal(words, plain(words), id);
});

test('words that people use find the lab they mean', () => {
  for (const [asked, id] of [
    ['football', 'freekick'],
    ['Soccer', 'freekick'],
    ['northern lights', 'charged-particle'],
    ['aurora', 'charged-particle'],
    ['magnets', 'compass'],
    ['lightning', 'plane'],
    ['airplane', 'wing'],
    ['wifi', 'wifi'],
    ['Wi-Fi', 'wifi'],
    ['x-ray', 'ct'],
    ['GPS', 'gps'],
    ['roller coaster', 'coaster'],
    ['rollercoaster', 'coaster'],
    ['earthquake', 'quake'],
    ['Milky Way', 'galaxies'],
    ['doesn’t fall', 'gyroscope'],
    ["doesn't fall", 'gyroscope'],
    ['heart', 'artery'],
    ['pool', 'billiards'],
  ] as const)
    assert.ok(found(asked).includes(id), `${asked}: ${found(asked)}`);
});

test('the name of a subject brings all its labs, but one of its words inside doesn’t', () => {
  const space = all.filter(({ subject }) => subject === 'space').map(({ id }) => id);
  assert.ok(space.every((id) => found('space').includes(id)));
  const body = all.filter(({ subject }) => subject === 'the body').map(({ id }) => id);
  assert.ok(body.every((id) => found('body').includes(id)));
  assert.ok(!found('water').includes('drone'), 'in "Flight, wind and water"');
});

test('the best lab is the one that shows the words, and nonsense finds nothing', () => {
  assert.equal(search(all, 'moon').best?.id, 'phases');
  assert.equal(search(all, 'blue sky').best?.id, 'bluesky');
  assert.deepEqual(found('wi-fi'), ['wifi'], 'one word, not two that begin like this');
  assert.deepEqual(found('zzz'), []);
  assert.deepEqual(found('???'), []);
  assert.equal(found('  ').length, all.length);
  assert.equal(search(all, '').best, undefined);
});
