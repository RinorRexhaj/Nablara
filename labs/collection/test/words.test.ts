import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import { LABS, PARTS } from './play.ts';

/** Three lines on a phone. Longer words would push the scene and the panel around. */
const THREE_LINES = 122;

test('every folder with a lab is in the catalogue, once', () => {
  const folders = readdirSync(new URL('../src', import.meta.url), { withFileTypes: true });
  const labs = folders.filter((folder) => folder.isDirectory() && folder.name !== 'shared').map(({ name }) => name);
  assert.deepEqual(LABS.map(({ id }) => id).sort(), labs.sort());
});

test('every lab asks a question, and its card says what to do in both parts', () => {
  for (const { id, name, question, card } of LABS) {
    assert.match(question, /^[A-Z].*\?$/, id);
    assert.ok(question.length <= 80 && name.length <= 22, id);
    assert.match(card[0], /^[A-Z].*[^.]$/, id);
    assert.match(card[1], /^[a-z].*[^.]$/, id);
  }
});

for (const { name, part, lab } of PARTS)
  test(`the words of ${name}`, () => {
    const { title, intro, goals, whatNow, controls, views, simplified, rule, unseen, key, readouts = [] } = part;
    assert.ok(title.length <= 42, title);
    assert.ok(intro.length <= 150, `${intro.length} letters: ${intro}`);
    assert.ok(goals.length >= 2 && goals.length <= 3);
    assert.ok(controls.length >= 1 && controls.length <= 4);
    assert.ok(
      readouts.length <= 3 &&
        key.length <= 5 &&
        views.length >= 2 &&
        views.length <= 3 &&
        simplified.length >= 2 &&
        rule.length >= 2,
    );
    // Where one can also look out of somebody's eyes, both views are named by what they show.
    assert.equal(views[0]?.name, views.some(({ eyes }) => eyes) ? 'On the beach' : '3D');
    assert.ok(unseen.length > 60);
    assert.equal(part === lab.world, !!part.place);
    for (const { text, praise } of goals) {
      const last = `${praise}${whatNow ? ` ${whatNow}` : ''}`;
      assert.ok(last.length <= THREE_LINES, `${last.length} letters: ${last}`);
      assert.match(text, /^[A-Z].*[^.]$/, text);
      assert.match(praise, /[.!?]$/, praise);
    }
    for (const control of controls)
      if (control.kind === 'slider') {
        const { min, max, step, size = 1, zero = 0, label } = control;
        for (const value of [min, max, (Number(part.start[control.key]) - zero) / size]) {
          assert.ok(Math.abs(value / step - Math.round(value / step)) < 1e-6, `${label}: ${value} is not a whole step`);
          assert.ok(value >= min - 1e-9 && value <= max + 1e-9, `${label}: ${value} is off the slider`);
          const digits = value.toFixed(Number.isInteger(step) ? 0 : (String(step).split('.')[1]?.length ?? 0));
          assert.ok(digits.replace(/[-.]/g, '').length <= 4, `${label}: ${digits} doesn't fit into its box`);
        }
      }
  });
