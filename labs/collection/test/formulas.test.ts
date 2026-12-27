import assert from 'node:assert/strict';
import test from 'node:test';
import type { Formula } from '@nablara/lab/define';
import { shown } from '@nablara/lab/number';
import { change, model, PARTS, run, settings } from './play.ts';

/** Works out one side of a formula as it is written, with these numbers in place of its terms. */
function side(text: string, numbers: Record<string, number>): number {
  const code = text
    .replace(/9·10⁹/g, '8.988e9')
    .replace(/\{(\w+)\}/g, (_, name: string) => `(${numbers[name] ?? 'missing'})`)
    .replace(/2π/g, '(2*Math.PI)')
    .replace(/√/g, 'Math.sqrt')
    .replace(/\b(sin|cos|tan)\(/g, 'Math.$1(')
    .replace(/½/g, '0.5')
    .replace(/²/g, '**2')
    .replace(/³/g, '**3')
    .replace(/·/g, '*')
    .replace(/−/g, '-');
  assert.doesNotMatch(code, /missing/, `${text} has a term without a number`);
  return Number(new Function(`return ${code}`)());
}

/** Both sides of the formula. With `rounded`, for the numbers as they are shown. */
// biome-ignore lint/suspicious/noExplicitAny: the tests treat every part alike
function sides({ line, terms }: Formula<any, any>, s: object, p: object, time: number, rounded: boolean) {
  const numbers = Object.fromEntries(
    Object.entries(terms).map(([name, term]) => {
      const value = term.value(s, p, time);
      if (!rounded || !Number.isFinite(value)) return [name, value];
      const text = shown(term, value).replace(/,/g, '').replace('−', '-');
      return [name, Number.parseFloat(text) * (term.size ?? 1)];
    }),
  );
  const [left = '', right = ''] = line.split(' = ');
  return { left: side(left, numbers), right: side(right, numbers), numbers };
}

/** Straight up, a tangent has no end, so there both sides only have to be huge. */
const close = (a: number, b: number, share: number, least: number) =>
  Object.is(a, b) ||
  Math.min(Math.abs(a), Math.abs(b)) > 1e9 ||
  Math.abs(a - b) <= share * Math.max(Math.abs(a), Math.abs(b)) + least;

for (const { name, part } of PARTS) {
  const { formula } = part;
  if (!formula) continue;
  test(`the formula of ${name} holds at every moment, also with the rounded numbers`, () => {
    for (const term of Object.values(formula.terms)) assert.ok(term.word.length <= 16, term.word);
    for (const values of settings(part)) {
      const lab = model(part);
      change(lab, values);
      for (let i = 0; i < 5; i++) {
        run(lab, 0.7);
        const { params } = lab.getStatus();
        const exact = sides(formula, lab.now, params, lab.time, false);
        // On a hill or at a standstill, some numbers mean nothing for a moment. Then a dash stands there.
        if (Object.values(exact.numbers).some((value) => Number.isNaN(value))) continue;
        const what = `${formula.line} with ${JSON.stringify(exact.numbers)}`;
        assert.ok(close(exact.left, exact.right, 0.015, 1e-6), `${exact.left} and ${exact.right}: ${what}`);
        const read = sides(formula, lab.now, params, lab.time, true);
        // Where a number is so small that rounding changes it a lot, the others can't fit it.
        const rough = Object.entries(read.numbers).some(([n, v]) => !close(v, exact.numbers[n] ?? 0, 0.02, 0));
        if (!rough) assert.ok(close(read.left, read.right, 0.08, 0), `shown ${read.left} and ${read.right}: ${what}`);
      }
    }
  });
}
