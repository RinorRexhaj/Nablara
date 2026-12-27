import assert from 'node:assert/strict';
import test from 'node:test';
import { CAR } from '@nablara/sim/magnets';
import { type BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { AXLE, WHEELS } from '../src/motor/car.ts';
import { carParts } from './car.ts';

const parts = await carParts();
const part = (name: string) => {
  const shape = parts[name];
  assert.ok(shape, `the car has no ${name}`);
  return shape;
};
const box = (shape: BufferGeometry) => {
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox ?? assert.fail('no box');
  return { min, max };
};

test('the wheels from Blender are as large as those of the physics', () => {
  const { max } = box(part('tyre'));
  assert.ok(Math.abs(max.x - CAR.wheel) < 0.002, `${max.x} m, and the physics has ${CAR.wheel} m`);
});

test('every wheel is held by parts that reach from the wheel into the car', () => {
  // A corner is drawn around the middle of its wheel, with the outside at z > 0. The closed disc stands 3 to 10 cm outside of that.
  const { min, max } = box(part('corner'));
  assert.ok(max.z > -0.03, 'the hub reaches the wheel');
  const [, track] = WHEELS[0];
  const { max: floor } = box(part('floor'));
  assert.ok(
    track + min.z < floor.z,
    `the arms end ${(track + min.z).toFixed(2)} m from the middle, and the frame ${floor.z.toFixed(2)} m`,
  );
});

test('what stands in the car stays inside its body, and the wheels turn free of it', () => {
  // From above every point is covered by the skin or the glass, wherever it is.
  const skin = ['paint', 'panes'].map((name) => new Mesh(part(name), new MeshBasicMaterial({ side: DoubleSide })));
  const [down, ray, at] = [new Vector3(0, -1, 0), new Raycaster(), new Vector3()];
  const [axle, track] = WHEELS[0];
  for (const [name, x, y, z] of [
    ['floor', 0, 0, 0],
    ['inside', 0, 0, 0],
    ['seat', 0, 0, 0.37],
    ['corner', axle, CAR.wheel, track],
    ['corner', -axle, CAR.wheel, track],
  ] as const) {
    const places = part(name).getAttribute('position');
    for (let i = 0; i < places.count; i++) {
      at.fromBufferAttribute(places, i).add({ x, y, z });
      // Between the paint and a pane the file leaves up to a millimetre open, so a second ray falls 5 mm beside the first.
      const [first] = [0.001, 0.006].flatMap((aside) => {
        ray.set(new Vector3(at.x + aside, 3, Math.abs(at.z) + aside), down);
        return ray.intersectObjects(skin);
      });
      const room = (first?.point.y ?? 0) - at.y;
      assert.ok(
        room > 0.01,
        `${name} is ${(room * 100).toFixed(1)} cm under the skin at ${at.toArray().map((v) => v.toFixed(2))}`,
      );
    }
  }
  for (const name of ['floor', 'inside']) assert.ok(box(part(name)).max.z < 0.76);
  // No corner of the skin comes nearer to an axle than the tyre does, at the places where the tyre is.
  const places = part('paint').getAttribute('position');
  for (let i = 0; i < places.count; i++) {
    const [x, y, z] = [places.getX(i), places.getY(i), places.getZ(i)];
    if (z < 0.66 || z > 0.9) continue;
    const near = Math.min(Math.hypot(x - AXLE, y - CAR.wheel), Math.hypot(x + AXLE, y - CAR.wheel));
    assert.ok(
      near > CAR.wheel + 0.02,
      `the skin comes ${(near * 100).toFixed(1)} cm near an axle at ${x.toFixed(2)}, ${y.toFixed(2)}`,
    );
  }
});

test('the block that throws the shadow is closed, so no sun comes through', () => {
  // On a closed shape, the areas that face one way are as large as those that face the other way. The middle of the car lies
  // open here, because the page adds the other half, so only the two ways along the middle count.
  const shape = part('hull').toNonIndexed();
  const at = shape.getAttribute('position');
  const sum = { x: 0, y: 0 };
  let all = 0;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    for (const [k, corner] of [a, b, c].entries()) corner.fromBufferAttribute(at, i + k);
    const area = b.sub(a).cross(c.sub(a)).multiplyScalar(0.5);
    sum.x += area.x;
    sum.y += area.y;
    all += area.length();
  }
  assert.ok(
    Math.hypot(sum.x, sum.y) < 0.002 * all,
    `${sum.x.toFixed(3)} and ${sum.y.toFixed(3)} m² of ${all.toFixed(1)} are open`,
  );
});

test('the two halves of the body meet in the middle', () => {
  for (const name of ['paint', 'panes', 'tail']) {
    const places = part(name).getAttribute('position');
    let middle = 0;
    for (let i = 0; i < places.count; i++) if (Math.abs(places.getZ(i)) < 0.002) middle++;
    assert.ok(middle > 1, `${name} has ${middle} points in the middle`);
  }
});

test('what sees the sky is light, and what is hidden is dark', () => {
  const light = (name: string, from: number, to: number) => {
    const [places, uv] = [part(name).getAttribute('position'), part(name).getAttribute('uv')];
    const seen: number[] = [];
    for (let i = 0; i < places.count; i++)
      if (places.getY(i) >= from && places.getY(i) <= to) seen.push((uv.getY(i) - 0.05) / 0.9);
    assert.ok(seen.length > 5, `${name} has points there`);
    return seen.reduce((sum, share) => sum + share, 0) / seen.length;
  };
  // The roof is glass, so the highest paint is the frame that holds it.
  const [roof, floor, below] = [light('paint', 1.35, 2), light('floor', 0.3, 0.36), light('floor', 0, 0.2)];
  const words = `the frame of the roof sees ${roof.toFixed(2)} of the sky, the battery ${floor.toFixed(2)}, its underside ${below.toFixed(2)}`;
  assert.ok(roof > 0.9 && floor < 0.75 && floor > 0.2 && below < 0.6, words);
});
