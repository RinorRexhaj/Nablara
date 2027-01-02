import assert from 'node:assert/strict';
import test from 'node:test';
import { outside, within } from '@nablara/scene/viewpoint';
import { type BufferGeometry, type Mesh, Vector3 } from 'three';
import motor from '../src/motor/index.ts';
import { simple } from '../src/motor/simple.ts';
import { carParts } from './car.ts';
import { PARTS } from './play.ts';

/** Half of what the camera sees from top to bottom, as in viewpoint.ts. */
const half = (field = 34) => Math.tan((field * Math.PI) / 360);

test('in a room, the camera stops at the wall that it looks away from, in every direction', () => {
  const room = { from: [-4, 0, -2], to: [3, 2.5, 5] } as const;
  const middle = new Vector3(0.5, 1, 0);
  for (let i = 0; i < 400; i++) {
    const [turn, high] = [i * 2.4, Math.asin((2 * i) / 399 - 1)];
    const way = new Vector3(Math.cos(turn) * Math.cos(high), Math.sin(high), Math.sin(turn) * Math.cos(high));
    const at = middle.clone().addScaledVector(way, within(room, middle, way));
    const gaps = at.toArray().flatMap((v, n) => [v - (room.from[n] as number), (room.to[n] as number) - v]);
    // Inside all six, and right at one of them.
    assert.ok(Math.abs(Math.min(...gaps)) < 1e-9, `${at.toArray()}`);
  }
});

test('no view opens closer to its middle, or further from it, than one can zoom there', () => {
  for (const { name, part } of PARTS)
    for (const view of part.views) {
      // Out of somebody's eyes, nobody can zoom.
      if (view.flat || view.eyes) continue;
      const [away, nearest, farthest] = [
        view.fit[1] / half(view.field),
        view.nearest ?? part.nearest ?? 1,
        part.farthest ?? 20,
      ];
      const words = `${name}, ${view.name}: ${away.toFixed(2)} away, and the limits are ${nearest} and ${farthest}`;
      assert.ok(away >= nearest && away <= farthest, words);
    }
});

test('nobody can zoom into Earth where it fills the middle of the scene', () => {
  const inside = ['compass, world', 'gps, world', 'orbit, idea', 'orbit, world', 'quake, world'];
  const found = PARTS.filter(({ name }) => inside.includes(name));
  assert.equal(found.length, inside.length, PARTS.map(({ name }) => name).join('; '));
  // Earth is one unit in radius there. A little room is left for its mountains, its air and the camera itself.
  for (const { name, part } of found) assert.ok((part.nearest ?? 1) >= 1.5, name);
});

test('close to the eclipse, the camera comes near but never stands inside Earth', () => {
  const { ball, middle = [0, 0, 0], nearest = 1 } = PARTS.find(({ name }) => name === 'eclipse, world')?.part ?? {};
  assert.ok(ball);
  const [earth, target] = [new Vector3(...ball.at), new Vector3(...middle)];
  let closest = Number.POSITIVE_INFINITY;
  for (let around = 0; around < 360; around += 5)
    for (let up = -80; up <= 80; up += 10) {
      const way = new Vector3().setFromSphericalCoords(1, ((90 - up) * Math.PI) / 180, (around * Math.PI) / 180);
      const away = target
        .clone()
        .addScaledVector(way, Math.max(nearest, outside(ball, target, way)))
        .distanceTo(earth);
      assert.ok(away > 1.03 * ball.radius, `inside from ${around}°, ${up}°`);
      closest = Math.min(closest, away);
    }
  assert.ok(closest < 1.2 * ball.radius, 'the black spot is small, so one has to come close');
});

test('the car says in every view how much slower its motor is drawn', () => {
  const { timeLabel, solver, start, views } = motor.world;
  assert.ok(typeof timeLabel === 'function');
  const car = solver();
  car.reset({ ...start }, 1);
  for (const view of views.keys()) assert.match(timeLabel(car.read({} as never), view), /60 times slower/);
});

test('the viewer never stands inside the car, except to look at its motor', async () => {
  const { middle = [0, 0, 0], nearest = 1, views } = motor.world;
  const eye = new Vector3(...middle);
  const at = new Vector3();
  const reach = (shapes: readonly BufferGeometry[]) => {
    let furthest = 0;
    for (const shape of shapes) {
      const points = shape.getAttribute('position');
      for (let i = 0; i < points.count; i++)
        furthest = Math.max(furthest, at.fromBufferAttribute(points, i).distanceTo(eye));
    }
    return furthest;
  };
  const plain: BufferGeometry[] = [];
  simple().body.traverse((part) => {
    const shape = (part as Mesh<BufferGeometry>).geometry;
    if (shape) plain.push(shape);
  });
  const { paint, panes } = await carParts();
  assert.ok(paint && panes);
  for (const [name, shapes] of Object.entries({ 'the car': [paint, panes], 'the plain car': plain })) {
    const furthest = reach(shapes);
    assert.ok(
      furthest > 2 && furthest + 0.2 < nearest,
      `${name} reaches ${furthest.toFixed(2)} m, the limit is ${nearest} m`,
    );
  }
  assert.deepEqual(
    views.filter((view) => view.nearest !== undefined).map(({ name }) => name),
    ['The motor'],
  );
});
