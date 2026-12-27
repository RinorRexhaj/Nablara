import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ahead, finish } from '../src/pieces/ahead.ts';
import { billows, levels } from '../src/pieces/billows.ts';

test('billows go on at the edges, so that no seam shows where they start again', () => {
  const size = 128;
  const heights = billows(size, [
    [5, 1],
    [11, 0.5],
  ]);
  const at = (i: number, j: number) => heights[(j % size) * size + (i % size)] as number;
  const step = (edge: boolean, turned: boolean) => {
    let most = 0;
    for (let i = edge ? size - 1 : 0; i < (edge ? size : size - 1); i++)
      for (let j = 0; j < size; j++)
        most = Math.max(most, Math.abs(turned ? at(j, i + 1) - at(j, i) : at(i + 1, j) - at(i, j)));
    return most;
  };
  for (const turned of [false, true]) {
    const inside = step(false, turned);
    assert.ok(inside > 0.02, 'there are bumps');
    assert.ok(step(true, turned) <= inside * 1.05, `${step(true, turned)} at the edge, ${inside} inside`);
  }
  assert.ok(heights.every((high) => high >= 0 && high <= 1.5));
});

test('levels are the same as those of sorted heights', () => {
  const heights = billows(64, [[7, 1]]);
  const sorted = Float32Array.from(heights).sort();
  const shares = [0, 0.42, 0.5, 0.98, 1];
  assert.deepEqual(
    finish(levels(heights, shares)),
    shares.map((share) => sorted[Math.floor(share * (sorted.length - 1))]),
  );
});

test('what is made ahead is made once, in pieces, and at once for someone who can’t wait', async () => {
  let [pieces, times] = [0, 0];
  function* make(): Generator<void, string> {
    times++;
    for (; pieces < 5; pieces++) yield;
    return 'made';
  }
  const early = new Ahead(make);
  const coming = early.begin();
  assert.equal(pieces, 0, 'nothing stands still when it begins');
  assert.equal(early.now(), 'made');
  await coming;
  await early.begin();
  assert.equal(early.now(), 'made');
  assert.equal(times, 1);
});
