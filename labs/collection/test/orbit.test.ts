import assert from 'node:assert/strict';
import test from 'node:test';
import { EARTH_RADIUS } from '@nablara/sim/orbit';
import { MathUtils } from 'three';
import orbit, { AIR, PUSH, STATION, WITH } from '../src/orbit/index.ts';
import { change, model, run } from './play.ts';

test('the words about one push and one brake say what the physics does', () => {
  for (const key of ['faster', 'slower']) {
    const lab = model(orbit.world);
    change(lab, { [key]: 1 });
    run(lab, 1);
    assert.match(lab.getStatus().words, /about 70 km/);
    const { low, high } = lab.now as { low: number; high: number };
    const lifted = key === 'faster' ? high - STATION : STATION - low;
    assert.ok(Math.abs(lifted / 1000 - 70) < 3, `${key}: ${lifted}`);
  }
  // Two pushes and a brake at different places are not one push.
  const lab = model(orbit.world);
  for (const key of ['faster', 'slower', 'faster']) {
    change(lab, { [key]: 1 });
    run(lab, 2);
  }
  assert.doesNotMatch(lab.getStatus().words, /70 km/);
  assert.equal(PUSH, 20);
});

test('the view that goes along stays above the ground, even where the air begins', () => {
  const view = orbit.world.views[WITH];
  assert.ok(view?.above && view.nearest);
  const [x, y, z] = view.from;
  const away = view.fit[1] / Math.tan(MathUtils.degToRad(17));
  const long = Math.hypot(x, y, z);
  const below = 1 + AIR / EARTH_RADIUS; // Earth's middle is this far under the capsule
  assert.ok(Math.hypot((x * away) / long, (y * away) / long + below, (z * away) / long) > 1.04);
});
