import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Point } from '@nablara/scene/pieces';
import { PerspectiveCamera, Vector2, Vector3 } from 'three';
import { nearest, onScreen } from '../src/handles.ts';

/** The way of the compass above Earth: half a circle, from the south end to the north end. */
const OUT = 1.42;
const place = (degrees: number): Point => {
  const turn = (degrees * Math.PI) / 180;
  return [OUT * Math.cos(turn), OUT * Math.sin(turn), 0];
};
const WAY = Array.from({ length: 97 }, (_, i) => place((180 * i) / 96 - 90));

/** The same phone's picture from every side. */
function* views() {
  for (let around = 0; around < 360; around += 15)
    for (const up of [-60, -30, 0, 11, 30, 60]) {
      const camera = new PerspectiveCamera(35, 428 / 298, 0.1, 100);
      const [a, b] = [(around * Math.PI) / 180, (up * Math.PI) / 180];
      camera.position.set(7 * Math.sin(a) * Math.cos(b), 7 * Math.sin(b), 7 * Math.cos(a) * Math.cos(b));
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const pixels = (at: Vector3) => {
        const { x, y } = at.project(camera);
        return new Vector2(((x + 1) / 2) * 428, ((1 - y) / 2) * 298);
      };
      yield { name: `${around}° around, ${up}° up`, pixels };
    }
}

test('a thing on a path follows the pointer from any place to any other, seen from every side', () => {
  // As the compass does, it catches at the ends and in the middle.
  const caught = (at: Vector3) => {
    const degrees = (Math.atan2(at.y, at.x) * 180) / Math.PI;
    const kept =
      Math.abs(degrees) < 4 ? 0 : Math.abs(degrees) > 78 ? 90 * Math.sign(degrees) : 2 * Math.round(degrees / 2);
    return new Vector3(...place(kept));
  };
  const missed: string[] = [];
  for (const { name, pixels } of views())
    for (const from of [90, -90, 0, 50])
      for (const to of [90, 60, 40, 0, -40, -60, -90]) {
        const [begin, end] = [from, to].map((degrees) => pixels(new Vector3(...place(degrees)))) as [Vector2, Vector2];
        let at = new Vector3(...place(from));
        // The pointer goes there along the path, in small steps.
        for (let i = 1; i <= 30; i++) {
          const pointer = pixels(new Vector3(...place(from + ((to - from) * i) / 30)));
          at = caught(nearest(WAY, at, pointer, pixels));
        }
        const off = pixels(at.clone()).distanceTo(end);
        // Where the compass catches, it can be as far off as it jumps.
        if (off > 24)
          missed.push(
            `${name}, from ${from}° to ${to}°: ${off.toFixed(0)} px off, ${begin.distanceTo(end).toFixed(0)} px long`,
          );
      }
  assert.deepEqual(missed, []);
});

test('pulled far past an end, it stays at that end', () => {
  const camera = [...views()].find(({ name }) => name === '0° around, 0° up');
  assert.ok(camera);
  for (const end of [90, -90]) {
    const at = nearest(WAY, new Vector3(...place(end * 0.8)), new Vector2(150, end > 0 ? -300 : 700), camera.pixels);
    assert.ok(at.distanceTo(new Vector3(...place(end))) < 1e-6);
  }
});

test('what lies behind the camera is nowhere in the picture', () => {
  const camera = new PerspectiveCamera(60, 1.5, 0.1, 100);
  camera.position.set(0, 2, 5);
  camera.lookAt(0, 2, 0);
  camera.updateMatrixWorld();
  assert.deepEqual(onScreen(new Vector3(0, 2, -50), camera), { x: 0.5, y: 0.5 });
  assert.equal(onScreen(new Vector3(3, 4, 60), camera), null);
  // Straight up is neither in front nor behind.
  assert.equal(onScreen(new Vector3(0, 60, 5), camera), null);
});
