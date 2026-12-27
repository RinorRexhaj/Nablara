import assert from 'node:assert/strict';
import test from 'node:test';
import { type BufferGeometry, type Mesh, Vector3 } from 'three';
import motor from '../src/motor/index.ts';
import { simple } from '../src/motor/simple.ts';
import { carParts } from './car.ts';
import { PARTS } from './play.ts';

/** Half of what the camera sees from top to bottom, as in viewpoint.ts. */
const HALF = Math.tan((17 * Math.PI) / 180);

test('no view opens closer to its middle, or further from it, than one can zoom there', () => {
  for (const { name, part } of PARTS)
    for (const view of part.views) {
      if (view.flat) continue;
      const [away, nearest, farthest] = [view.fit[1] / HALF, view.nearest ?? part.nearest ?? 1, part.farthest ?? 20];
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
