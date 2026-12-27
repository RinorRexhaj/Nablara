import assert from 'node:assert/strict';
import test from 'node:test';
import { Contours } from '../src/pieces/contours.ts';

test('lines of equal height around a bowl are circles, with the higher side on their left', () => {
  const bowl = new Contours(-1, 1, -1, 1, 0.04);
  bowl.fill((x, y) => x * x + y * y);
  const long = new Map<number, number>();
  bowl.trace(0.25, (ax, ay, bx, by, line) => {
    const wanted = Math.sqrt((line + 0.5) * 0.25);
    for (const r of [Math.hypot(ax, ay), Math.hypot(bx, by)]) assert.ok(Math.abs(r / wanted - 1) < 0.01, `${r}`);
    // Outside is higher, so a line goes round with the clock.
    assert.ok(ax * by - ay * bx <= 1e-12);
    long.set(line, (long.get(line) ?? 0) + Math.hypot(bx - ax, by - ay));
  });
  for (const line of [0, 1, 2]) {
    const round = 2 * Math.PI * Math.sqrt((line + 0.5) * 0.25);
    assert.ok(Math.abs((long.get(line) ?? 0) / round - 1) < 0.01, `${line}: ${long.get(line)} ${round}`);
  }
});
