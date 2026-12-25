import assert from 'node:assert/strict';
import test from 'node:test';
import { seeded } from '../src/random.ts';

test('the same seed gives the same numbers, spread evenly from 0 to 1', () => {
  const [a, b, other] = [seeded(7), seeded(7), seeded(8)];
  const numbers = Array.from({ length: 20_000 }, a);
  assert.deepEqual(numbers.slice(0, 100), Array.from({ length: 100 }, b));
  assert.notEqual(numbers[0], other());
  const tenths = Array(10).fill(0);
  for (const x of numbers) tenths[Math.floor(x * 10)]++;
  for (const count of tenths) assert.ok(Math.abs(count - 2000) < 200, `${tenths}`); // 200 is about 4.7 standard deviations
});
