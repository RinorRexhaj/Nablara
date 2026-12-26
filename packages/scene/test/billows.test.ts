import assert from 'node:assert/strict';
import { test } from 'node:test';
import { billows } from '../src/pieces/billows.ts';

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
