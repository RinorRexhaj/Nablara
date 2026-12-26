import type { Kit } from '@nablara/lab/kit';
import { type BufferGeometry, IcosahedronGeometry, type Mesh, SphereGeometry, Vector3 } from 'three';

/** A ball with dark patches, so that you can see it turn. */
export function football(kit: Kit, radius: number): Mesh {
  const corners = new IcosahedronGeometry(1).attributes.position;
  const seen = new Set<string>();
  const patches: BufferGeometry[] = [];
  for (let i = 0; i < (corners?.count ?? 0); i++) {
    const at = new Vector3().fromBufferAttribute(corners as never, i);
    const name = at
      .toArray()
      .map((v) => v.toFixed(2))
      .join();
    if (seen.has(name)) continue;
    seen.add(name);
    const [polar, round] = [Math.acos(at.y), Math.atan2(at.x, at.z)];
    patches.push(new SphereGeometry(radius * 1.012, 10, 4, 0, 2 * Math.PI, 0, 0.36).rotateX(polar).rotateY(round));
  }
  return kit.solid(
    { lit: [new SphereGeometry(radius, 32, 22)], [kit.ground === 'bench' ? 'ink' : 'shade']: patches },
    { edge: null },
  );
}
