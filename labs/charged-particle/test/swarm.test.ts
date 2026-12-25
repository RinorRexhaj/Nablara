import assert from 'node:assert/strict';
import test from 'node:test';
import type { Vec3 } from '@nablara/sim';
import { AIR_TOP, EARTH_RADIUS, magneticAcceleration } from '@nablara/sim/charged-particle';
import { EARTH_SLOWDOWN, EARTH_SPEED, Swarm, TICK_SECONDS } from '../src/swarm.ts';

test('the same seed gives the same swarm at 30, 60 and 144 frames per second', () => {
  const runs = [30, 60, 144].map((rate) => {
    const landings: [seconds: number, at: Vec3][] = [];
    const swarm = new Swarm(8, 5, (_, random) => ({
      aim: random() * 12,
      turn: random() * 6,
      wait: random() * 0.5,
      life: 4,
    }));
    swarm.onLanding = (at) => landings.push([swarm.time, at]);
    while (swarm.time < 7) swarm.advance(1 / rate);
    return landings.filter(([seconds]) => seconds < 6.9);
  });
  assert.ok((runs[0]?.length ?? 0) >= 8, 'something must land for this to mean anything');
  assert.deepEqual(runs[0], runs[1]);
  assert.deepEqual(runs[0], runs[2]);
});

test('turned paths still obey the law: the turning measured from the path matches charge × speed × field', () => {
  const swarm = new Swarm(6, 1, (i) => ({ aim: 20 + i * 25, turn: i * 1.1, wait: 0, life: 99 }));
  for (let i = 0; i < 80; i++) swarm.step();
  const seen = [0, 1, 2].map(() => {
    swarm.step();
    return swarm.flyers.map(({ to }) => to.map((x) => x * EARTH_RADIUS) as Vec3);
  });
  const dt = TICK_SECONDS / EARTH_SLOWDOWN;
  for (const [i] of swarm.flyers.entries()) {
    const [a, b, c] = seen.map((positions) => positions[i] ?? [0, 0, 0]) as [Vec3, Vec3, Vec3];
    const velocity = a.map((x, k) => ((c[k] ?? 0) - x) / (2 * dt)) as Vec3;
    const turning = a.map((x, k) => (x - 2 * (b[k] ?? 0) + (c[k] ?? 0)) / dt ** 2);
    const law = magneticAcceleration('earth', { field: 0, sign: 1 }, b, velocity);
    const miss = Math.hypot(...turning.map((x, k) => x - (law[k] ?? 0))) / Math.hypot(...law);
    assert.ok(miss < 0.02, `particle ${i} is off by ${miss}`);
    assert.ok(Math.abs(Math.hypot(...velocity) / EARTH_SPEED - 1) < 0.02);
  }
});

test('particles aimed near the lines reach the air on both sides, 50 to 60 degrees from the equator', () => {
  const swarm = new Swarm(12, 1, (i) => ({ aim: i % 2 ? 180 - i : i, turn: i, wait: 0, life: 99 }));
  const latitudes: number[] = [];
  swarm.onLanding = (at) => {
    const radius = Math.hypot(...at);
    assert.ok(radius < AIR_TOP && radius > 0.99);
    latitudes.push((Math.asin(at[1] / radius) * 180) / Math.PI);
  };
  while (swarm.time < 4) swarm.step();
  assert.equal(latitudes.length, 12);
  assert.equal(latitudes.filter((latitude) => latitude > 0).length, 6);
  for (const latitude of latitudes) assert.ok(Math.abs(latitude) > 50 && Math.abs(latitude) < 60, `${latitude}`);
});

test('a particle that stays trapped is taken away when its time is up, and another one starts', () => {
  const swarm = new Swarm(1, 1, () => ({ aim: 60, turn: 0, wait: 0.5, life: 2 }));
  while (swarm.time < 6) swarm.step();
  assert.equal(swarm.landed, 0);
  assert.equal(swarm.launched, 3);
});
