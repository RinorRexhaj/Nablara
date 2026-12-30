import { bumps, relief } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  Vector2,
} from 'three';

const [DRY, WET] = [new Color('#dcc59a'), new Color('#8f7650')];
/** Half as long to the sides and toward the viewer, m, and how high it is in the middle. */
const [WIDE, DEEP, HIGH] = [6.4, 4.6, 0.5];

/** How high the sand is at a place, m above the still sea. It is a low bank of sand with water all round. */
export function sandAt(x: number, z: number): number {
  const turn = Math.atan2(z / DEEP, x / WIDE);
  const uneven = 1 + 0.09 * Math.sin(2 * turn + 0.6) + 0.06 * Math.sin(3 * turn + 2) + 0.03 * Math.sin(7 * turn);
  const far = Math.hypot(x / WIDE, z / DEEP) / uneven;
  const soft = 0.05 * (bumps(x * 0.9, z * 0.9, 3) - 0.5) + 0.018 * (bumps(x * 3.1, z * 3.1, 4) - 0.5);
  return HIGH * (1 - far ** 1.7) + soft * Math.max(0, 1.2 - far);
}

/** The piece of beach. It goes on under the water, so nobody sees an end of it. */
export function beach(): Mesh<BufferGeometry, MeshLambertMaterial> {
  const [rings, around] = [56, 150];
  const at: number[] = [];
  const uv: number[] = [];
  const paint: number[] = [];
  const index: number[] = [];
  const color = new Color();
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= around; i++) {
      const turn = (2 * Math.PI * i) / around;
      const far = 1.75 * (j / rings);
      const [x, z] = [WIDE * far * Math.cos(turn), DEEP * far * Math.sin(turn)];
      const y = sandAt(x, z);
      at.push(x, y, z);
      uv.push(x / 1.1, z / 1.1);
      // Where waves reach, the sand is wet and dark.
      const wet = 1 - Math.min(1, Math.max(0, (y - 0.09 - 0.05 * bumps(x * 1.3, z * 1.3, 9)) / 0.07));
      color
        .copy(DRY)
        .lerp(WET, wet)
        .multiplyScalar(0.94 + 0.12 * bumps(x * 2.3, z * 2.3, 6));
      paint.push(color.r, color.g, color.b);
      if (i === around || j === rings) continue;
      const a = j * (around + 1) + i;
      index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
  const shape = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(at, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setAttribute('color', new Float32BufferAttribute(paint, 3))
    .setIndex(index);
  shape.computeVertexNormals();
  const grain = relief(256, undefined, 2.2);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  const sand = new MeshLambertMaterial({ vertexColors: true, normalMap: grain, normalScale: new Vector2(0.2, 0.2) });
  sand.addEventListener('dispose', () => grain.dispose());
  const mesh = new Mesh(shape, sand);
  mesh.receiveShadow = true;
  return mesh;
}
