import assert from 'node:assert/strict';
import test from 'node:test';
import { energyBetween, waterAt } from '@nablara/sim/sea';
import sailing from '../src/sailing/index.ts';
import { BOAT, FETCH, UNIT, WAVES } from '../src/sailing/size.ts';
import { SIDE } from '../src/sailing/sloop.ts';
import { change, model, run } from './play.ts';

test('the waves are at most a third as high as the side of the drawn boat, and as high as measured ones', () => {
  // Sailors give the height of the sea as the mean of its highest third: four times the root of its energy.
  const drawn = 4 * Math.sqrt(WAVES.reduce((sum, { size }) => sum + size ** 2 / 2, 0));
  const side = SIDE * BOAT * UNIT;
  assert.ok(drawn < side / 3, `${drawn.toFixed(2)} m of ${side.toFixed(2)} m`);
  const all = 4 * Math.sqrt(energyBetween(0.4, 8, 6, FETCH, 2000));
  assert.ok(drawn > 0.75 * all && drawn <= 1.05 * all, `${drawn.toFixed(2)} m of ${all.toFixed(2)} m`);
});

test('the view can’t get under a crest where the camera is lowest', () => {
  let highest = 0;
  for (let i = 0; i < 4000; i++) highest = Math.max(highest, waterAt(WAVES, 13 * i, 7 * i, 0)[0]);
  const lowest = sailing.world.middle?.[1] ?? 0;
  assert.ok(highest / UNIT < 0.5 * lowest, `${highest.toFixed(2)} m`);
});

test('nothing on the page says that it is on a lake', () => {
  assert.doesNotMatch(JSON.stringify({ ...sailing.world, say: null }), /\blake/i);
  assert.doesNotMatch(String(sailing.world.say), /\blake/i);
});

test('both goals can be reached with gusts, and without', () => {
  for (const gusts of [1, 0])
    for (const [i, { text, by }] of sailing.world.goals.entries()) {
      const lab = model({ ...sailing.world, start: { ...sailing.world.start, gusts } });
      const done = () => lab.getStatus().done.has(i);
      for (const step of by) typeof step === 'number' ? run(lab, step, done) : change(lab, step);
      run(lab, 20, done);
      assert.ok(done(), `${text}, gusts ${gusts}`);
    }
});
