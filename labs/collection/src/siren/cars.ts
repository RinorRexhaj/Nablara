import { type BufferAttribute, type BufferGeometry, Color, Mesh, MeshPhongMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadPieces } from '../shared/pieces.ts';

/** Made in Blender: assets/cars/build_cars.py. */
const FILE = new URL('../../../../assets/cars/cars.glb', import.meta.url).href;
/**
 * The pieces in the order that the file counts in. The first one is the paint, of which each car has its own. In the file it is white, and
 * nothing else has as much red as green and blue, so it can be told from the rest.
 */
const PIECES = {
  skin: '#ffffff',
  trim: '#16181c',
  dark: '#08090b',
  glass: '#182230',
  rim: '#8d949e',
  lamp: '#c9d2dc',
  tail: '#8a1c17',
};
const PARTS = ['hatch', 'saloon'] as const;
export type Cars = Record<(typeof PARTS)[number], BufferGeometry>;

/** Both cars in metres, their noses toward +x, or nothing if the file is lost. */
export const loadCars = (): Promise<Cars | null> =>
  loadPieces(FILE, PARTS, PIECES)
    .then(({ hatch, saloon }) => ({ hatch: whole(hatch), saloon: whole(saloon) }))
    .catch((error) => {
      console.warn('The parked cars did not load, so the street has none.', error);
      return null;
    });

/** The file holds one half of a car. This adds the other one, its mirror picture. */
function whole(half: BufferGeometry): BufferGeometry {
  const other = half.clone().scale(1, 1, -1);
  const [index, lean] = [other.index as BufferAttribute, other.getAttribute('normal')];
  // The mirror turns each triangle inside out, so its corners are counted the other way round.
  for (let k = 0; k < index.count; k += 3) {
    const first = index.getX(k);
    index.setX(k, index.getX(k + 2));
    index.setX(k + 2, first);
  }
  for (let k = 0; k < lean.count; k++) {
    const way = half.getAttribute('normal');
    lean.setXYZ(k, way.getX(k), way.getY(k), -way.getZ(k));
  }
  const car = mergeGeometries([half, other]);
  half.dispose();
  other.dispose();
  return car;
}

/** Gives a white car its paint. */
function sprayed(car: BufferGeometry, paint: string): BufferGeometry {
  const shape = car.clone();
  const at = shape.getAttribute('color');
  const color = new Color(paint);
  for (let k = 0; k < at.count; k++) {
    const light = at.getX(k);
    if (Math.abs(light - at.getY(k)) < 1e-6 && Math.abs(light - at.getZ(k)) < 1e-6)
      at.setXYZ(k, color.r * light, color.g * light, color.b * light);
  }
  return shape;
}

/** Cars that stand by the kerb, in one draw. A place is x, z, and whether the nose points to −x. `unit` is so many metres. */
export function parked(
  cars: Cars,
  places: readonly (readonly [kind: keyof Cars, paint: string, x: number, z: number, back?: boolean])[],
  unit: number,
): Mesh {
  const shapes = places.map(([kind, paint, x, z, back]) => {
    const shape = sprayed(cars[kind], paint).scale(1 / unit, 1 / unit, 1 / unit);
    if (back) shape.rotateY(Math.PI);
    return shape.translate(x, 0, z);
  });
  const all = mergeGeometries(shapes);
  for (const shape of shapes) shape.dispose();
  return new Mesh(all, new MeshPhongMaterial({ vertexColors: true, specular: 0x4a5260, shininess: 60 }));
}
