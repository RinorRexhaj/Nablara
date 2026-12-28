import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshLambertMaterial, Vector3 } from 'three';
import { AROUND, crags, rock } from '../src/land/rock.ts';
import { Ahead } from '../src/pieces/index.ts';

/** A round mountain with steep sides at x = 40, on level ground. */
const height = (x: number, z: number) => Math.max(0, 14 - 1.3 * Math.hypot(x - 40, z));
const rings = { around: 112, radii: Array.from({ length: 42 }, (_, j) => (j ? 10 + 1.25 * j : 0)), edge: 64 };
const snow = new MeshLambertMaterial();
const TREE: [x: number, z: number] = [33, 3];
const toTree = (x: number, z: number) => Math.hypot(x - TREE[0], z - TREE[1]);

const mountain = () => new Ahead(() => crags(height, rings, toTree, AROUND)).now();

/** Every corner of every face that is drawn, and how much of the place is rock. */
function corners(mesh: ReturnType<typeof rock>[number]): { at: Vector3; share: number }[] {
  const { index, attributes } = mesh.geometry;
  assert.ok(index && attributes.position && attributes.color);
  return Array.from(index.array, (n) => ({
    at: new Vector3(attributes.position?.getX(n), attributes.position?.getY(n), attributes.position?.getZ(n)),
    share: attributes.color?.getW(n) ?? 0,
  }));
}

test('rock is bare where a mountain is steep, never on level ground, and never at a tree', () => {
  const [bare] = rock(mountain(), snow);
  const bared = corners(bare).filter(({ share }) => share > 0.5);
  assert.ok(bared.length > 500, `${bared.length} corners`);
  for (const { at } of bared) {
    assert.ok(Math.hypot(at.x - 40, at.z) < 13, `rock on level ground at ${at.x}, ${at.z}`);
    assert.ok(toTree(at.x, at.z) > 0.3, 'rock in a stem');
  }
});

test('no edge of the crags hangs in the air', () => {
  const [, cover] = rock(mountain(), snow);
  const edges = new Map<string, Vector3[]>();
  const all = corners(cover);
  const name = ({ x, y, z }: Vector3) => [x, y, z].map((v) => v.toFixed(3)).join();
  for (let k = 0; k < all.length; k += 3)
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ] as const) {
      const [p, q] = [all[k + a]?.at, all[k + b]?.at] as [Vector3, Vector3];
      const key = [name(p), name(q)].sort().join(' ');
      if (!edges.delete(key)) edges.set(key, [p, q]);
    }
  // What faces the middle shows its edges. Behind the mountain, faces are left out that nobody can see.
  const front = [...edges.values()].flat().filter(({ x, z }) => x < 36 && Math.abs(z) < 6);
  assert.ok(front.length > 10, `${front.length} corners`);
  for (const { x, y, z } of front)
    assert.ok(y < height(x, z), `an edge ${(y - height(x, z)).toFixed(2)} m above the snow`);
});
