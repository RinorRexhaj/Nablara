import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, SphereGeometry } from 'three';
import { Passing } from '../src/motor/passing.ts';

/** One thing of this size beside the road, that comes again every 1000 m. */
function beside(reach: number, x: number, z: number, grass = false): { passing: Passing; row: InstancedMesh } {
  const one = new InstancedMesh(new SphereGeometry(reach, 6, 4), new MeshBasicMaterial(), 1);
  one.setMatrixAt(0, new Matrix4().makeTranslation(x, 0.7, z));
  const passing = new Passing();
  passing.plant(one, 1000, 90, grass);
  return { passing, row: passing.children[0] as InstancedMesh };
}

/** A camera at this place that looks at the car. */
function from(x: number, y: number, z: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(40, 1.5, 0.1, 500);
  camera.position.set(x, y, z);
  camera.lookAt(0, 0.7, 0);
  return camera;
}

test('what passes the car is drawn only while the camera sees it', () => {
  const { passing, row } = beside(1, 40, -8);
  passing.show(0, from(0, 2, 12));
  assert.equal(row.visible, false); // too far to the side
  passing.show(40, from(0, 2, 12));
  assert.deepEqual([row.visible, row.count], [true, 1]);
  const at = new Matrix4();
  row.getMatrixAt(0, at);
  assert.ok(Math.abs(at.elements[12] as number) < 1e-4); // the road has brought it beside the car
  passing.show(40, from(0, 2, -20)); // now it is behind the car, still in the picture
  assert.equal(row.visible, true);
  passing.show(1040, from(0, 2, 12)); // and it comes again after a round
  assert.equal(row.visible, true);
});

test('a tree never stands between the camera and the car, but a bush may', () => {
  const tree = beside(3, 0, 8);
  tree.passing.show(0, from(0, 2, 18));
  assert.equal(tree.row.visible, false);
  tree.passing.show(8, from(0, 2, 18)); // it has gone by
  assert.equal(tree.row.visible, true);
  const bush = beside(1, 0, 8);
  bush.passing.show(0, from(0, 2, 18));
  assert.equal(bush.row.visible, true);
});

test('grass gets smaller while the camera rises, and is gone from high above', () => {
  const { passing, row } = beside(0.3, 0, 4, true);
  const size = (y: number) => {
    passing.show(0, from(0, y, 12));
    const at = new Matrix4();
    row.getMatrixAt(0, at);
    return row.visible ? at.getMaxScaleOnAxis() : 0;
  };
  assert.ok(Math.abs(size(2) - 1) < 1e-6);
  const half = size(5.75);
  assert.ok(Math.abs(half - 0.5) < 1e-6);
  assert.equal(size(9), 0);
  assert.ok(size(2) > half); // and it comes back
});
