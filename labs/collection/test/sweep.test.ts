import assert from 'node:assert/strict';
import test from 'node:test';
import { change, model, PARTS, run, settings } from './play.ts';

const THREE_LINES = 122;

/** Every number in a state. */
const numbers = (state: object) =>
  Object.values(state).flatMap((value) => (typeof value === 'number' ? [value] : [...value]));

for (const { name, part } of PARTS)
  test(`${name}: any settings give sound numbers and short words`, () => {
    const lab = model(part);
    const look = (where: string) => {
      const { params } = lab.getStatus();
      assert.ok(numbers(lab.now).every(Number.isFinite), `${where}: a number is broken`);
      const words = part.say(lab.now, params, lab.time, null);
      assert.ok(words.length <= THREE_LINES, `${where}: ${words.length} letters: ${words}`);
      const texts = [words, ...(part.readouts ?? []).map(({ value }) => value(lab.now, params, lab.time))];
      for (const text of texts) assert.doesNotMatch(text, /NaN|Infinity|undefined|null/, where);
      if (part.chart) assert.ok(Number.isFinite(part.chart.value(lab.now, params)), where);
    };
    for (const values of settings(part)) {
      change(lab, values);
      lab.launch();
      const where = JSON.stringify(values);
      look(where);
      for (let i = 0; i < 3; i++) {
        run(lab, 1);
        look(where);
      }
    }
  });

for (const { name, part } of PARTS)
  test(`${name}: going back to a moment gives the same future, bit for bit`, () => {
    const [a, b] = [part.solver(), part.solver()];
    a.reset(part.start, 7);
    for (let i = 0; i < 40; i++) a.step();
    const moment = a.snapshot();
    for (let i = 0; i < 40; i++) a.step();
    const once = a.snapshot();
    b.reset(part.start, 7);
    b.restore(moment);
    for (let i = 0; i < 40; i++) b.step();
    assert.deepEqual(new Uint8Array(b.snapshot()), new Uint8Array(once));
  });
