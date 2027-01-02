import { billows, scatter } from '@nablara/scene/pieces';
import {
  type BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  type Material,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
} from 'three';

/** One picture of a crop is this wide in units of the scene, and this many tracks of a tractor lie in it. */
const [WIDE, TRACKS] = [0.5, 4];
/** Points of the ground in one field: two rows of five. */
const POINTS = 10;

/**
 * Lays the rows of the crop on the fields. Each field has them along one of its own sides. The first `many` pieces of the ground are
 * fields. What comes after them, the river and the roads, stays plain.
 */
export function crops(ground: Mesh<BufferGeometry, Material>, many: number): Mesh {
  const at = ground.geometry.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  for (let field = 0; field < many; field++) {
    const first = field * POINTS;
    // From one end of the field to the other, across its five points.
    const [dx, dz] = [at.getX(first + 4) - at.getX(first), at.getZ(first + 4) - at.getZ(first)];
    const long = Math.hypot(dx, dz) || 1;
    const [x, z] = [dx / long / WIDE, dz / long / WIDE];
    for (let k = first; k < first + POINTS; k++)
      uv.set([at.getX(k) * x + at.getZ(k) * z, at.getZ(k) * x - at.getX(k) * z + scatter(field, 71)], 2 * k);
  }
  ground.geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  ground.material.dispose();
  const map = rows();
  const material = new MeshLambertMaterial({ map, vertexColors: true });
  material.addEventListener('dispose', () => map.dispose());
  const drawn = new Mesh(ground.geometry, material);
  drawn.receiveShadow = ground.receiveShadow;
  return drawn;
}

/** Tracks of a tractor through a crop that has grown unevenly. It goes on at its edges, and its first corner is plain. */
export function rows(size = 256): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  const uneven = billows(size, [
    [3, 1],
    [11, 0.6],
    [47, 0.5],
  ]);
  const picture = pen?.createImageData(size, size);
  if (!pen || !picture) return new CanvasTexture(canvas);
  for (let y = 0, k = 0; y < size; y++)
    for (let x = 0; x < size; x++, k++) {
      // Two wheels leave two thin lines beside each other.
      const off = Math.abs((((x / size) * TRACKS) % 1) - 0.5);
      const track = Math.abs(off - 0.07) < 0.035 ? 0.86 : 1;
      const light = 255 * track * (0.74 + 0.17 * (uneven[k] as number) + 0.05 * scatter(k, 72));
      picture.data.set([light, light, light, 255], 4 * k);
    }
  pen.putImageData(picture, 0, 0);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
