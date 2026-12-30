import assert from 'node:assert/strict';
import test from 'node:test';
import { LIMIT, limited, Once } from '../src/sound.ts';

test('nothing that leaves the loudspeakers is louder than the limit', () => {
  const curve = limited();
  assert.ok(LIMIT > 0 && LIMIT <= 0.3);
  // A browser looks up each sample in this curve, and holds its ends for what is beyond them.
  assert.ok(curve.every((out) => Math.abs(out) <= LIMIT + 1e-6));
  assert.ok(Math.abs(curve[1024] ?? 1) < 1e-6);
});

test('a bang is heard once, at the moment when it comes', () => {
  const once = new Once();
  const heard = (bang: boolean, launches = 1) => once.next(bang, launches);
  assert.deepEqual([heard(false), heard(false), heard(true), heard(true)], [false, false, true, false]);
  // A new run starts over.
  assert.deepEqual([heard(false, 2), heard(true, 2)], [false, true]);
  // Switched on after it happened, or in a run that begins past it: silence.
  assert.equal(new Once().next(true, 1), false);
});
