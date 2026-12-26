import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as quake from '../src/solvers/quake.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);
const DEGREE = Math.PI / 180;

test('waves go straight where the speed is the same everywhere', () => {
  const planet: quake.Planet = [{ from: 0, to: 1, speed: () => 8000 }];
  for (const lean of [0.05, 0.4, 0.9, 1.3]) {
    const way = quake.wayOf(planet, lean);
    near(way.angle, Math.PI - 2 * lean, 2e-4, 'where it comes out');
    near(way.time, (2 * quake.RADIUS * Math.cos(lean)) / 8000, 2e-4, 'time');
    near(way.deepest, Math.sin(lean), 2e-3, 'deepest place');
  }
});

test('where speed falls with the square of the distance from the middle, ways are arcs of circles', () => {
  for (const lean of [0.3, 0.7, 1.1]) {
    const { points, steps } = quake.wayOf(quake.plain(0, 1), lean);
    const at = (i: number): [number, number] => [points[i * 2] ?? 0, points[i * 2 + 1] ?? 0];
    const [[ax, ay], [bx, by], [cx, cy]] = [at(0), at(Math.round(steps / 2)), at(steps - 1)];
    // The circle through three of its points holds all the others.
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const [a2, b2, c2] = [ax * ax + ay * ay, bx * bx + by * by, cx * cx + cy * cy];
    const x = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
    const y = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
    const r = Math.hypot(ax - x, ay - y);
    for (let i = 0; i < steps; i++) near(Math.hypot(at(i)[0] - x, at(i)[1] - y), r, 1e-3, `point ${i}`);
  }
});

test('waves need as long through Earth as the tables of travel times say', () => {
  const first = (fan: quake.Fan, angle: number) => (quake.arrivals(fan, angle * DEGREE)[0]?.time ?? 0) / 60;
  const [p, s] = [quake.fanOfP(1), quake.fanOfS()];
  // Minutes from the tables made with the same model of Earth (for a quake at the surface).
  for (const [angle, minutes] of [
    [30, 6.2],
    [60, 10.1],
    [90, 13.0],
    [180, 20.2],
  ] as const)
    near(first(p, angle), minutes, 0.015, `P at ${angle}°`);
  for (const [angle, minutes] of [
    [30, 11.1],
    [60, 18.3],
    [90, 23.9],
  ] as const)
    near(first(s, angle), minutes, 0.015, `S at ${angle}°`);
});

test('the core leaves a silent ring, and only the inner core sends anything into it', () => {
  const heard = (fan: quake.Fan, angle: number) => quake.arrivals(fan, angle * DEGREE).length > 0;
  const [liquid, whole, s] = [quake.fanOfP(0), quake.fanOfP(1), quake.fanOfS()];
  assert.ok(heard(liquid, 95) && !heard(liquid, 105) && !heard(liquid, 130) && heard(liquid, 150));
  assert.ok(!heard(whole, 105) && heard(whole, 130), 'the inner core');
  assert.ok(heard(s, 95) && !heard(s, 105) && !heard(s, 170), 'S waves end at the liquid');
});

test('the plain planet with Earth’s core has Earth’s silent ring', () => {
  assert.equal(quake.silence(quake.fanOf(quake.plain(0, 8000), 90)), null);
  const [from, to] = quake.silence(quake.fanOf(quake.plain(quake.CORE, 8060), 90)) ?? [0, 0];
  near(from, quake.EARTHS_RING[0], 0.02, 'from');
  near(to, quake.EARTHS_RING[1], 0.02, 'to');
});
