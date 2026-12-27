import assert from 'node:assert/strict';
import test from 'node:test';
import { change, model, PARTS, run, settings } from './play.ts';

const THREE_LINES = 122;
/** Frames that never match the steps, so what you see is a blend of two steps, as on a real screen. */
const UNEVEN = 1 / 53;

/** Every number in a state. */
const numbers = (state: object) =>
  Object.values(state).flatMap((value) => (typeof value === 'number' ? [value] : [...value]));

/** One file calls this for each of the two parts, so that both run at the same time. */
export function sweep(which: 'idea' | 'world'): void {
  const parts = PARTS.filter(({ part, lab }) => part === lab[which]);
  for (const { name, part } of parts)
    test(`${name}: any settings give sound numbers and short words`, () => {
      const lab = model(part);
      const look = (where: string) => {
        const { params } = lab.getStatus();
        assert.ok(numbers(lab.now).every(Number.isFinite), `${where}: a number is broken`);
        const words = part.say(lab.now, params, lab.time, null);
        assert.ok(words.length <= THREE_LINES, `${where}: ${words.length} letters: ${words}`);
        const texts = [words, ...(part.readouts ?? []).map(({ value }) => value(lab.now, params, lab.time))];
        for (const text of texts) {
          assert.doesNotMatch(text, /NaN|Infinity|undefined|null/, where);
          // A count between two steps is a broken number: 2,047.936 looks.
          assert.doesNotMatch(text, /\d,\d{3}\.\d|\.\d{4}/, where);
        }
        if (part.chart) assert.ok(Number.isFinite(part.chart.value(lab.now, params)), where);
      };
      for (const values of settings(part)) {
        change(lab, values);
        lab.launch();
        const where = JSON.stringify(values);
        look(where);
        for (let i = 0; i < 3; i++) {
          run(lab, 1);
          lab.advance(UNEVEN);
          look(where);
        }
      }
    });

  for (const { name, part } of parts)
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
}
