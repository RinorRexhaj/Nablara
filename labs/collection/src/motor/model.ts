import { BufferAttribute, BufferGeometry, Color, type Mesh, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Made in Blender: assets/car/build_car.py. */
const FILE = new URL('../../../../assets/car/car.glb', import.meta.url).href;
/** The pieces in the order that the file counts in, and their colours. Yellow, orange, blue and red already have a meaning here. */
const PIECES = {
  seat: '#7d8891',
  seam: '#3f484f',
  battery: '#66727b',
  module: '#bcc6cb',
  frame: '#8b979f',
  bright: '#e2e7ea',
  disc: '#aab4ba',
  dash: '#56616a',
  caliper: '#465058',
};
const COLORS = Object.values(PIECES).map((hex) => new Color(hex));
const PARTS = ['floor', 'inside', 'seat', 'corner'] as const;
export type CarModel = Record<(typeof PARTS)[number], BufferGeometry>;

let load: Promise<CarModel | null> | null = null;
/** Loads the car once. Without it the lab still runs, so a failed download is no error: then there is no model. */
export function loadCar(): Promise<CarModel | null> {
  load ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(FILE)
    .then(({ scene }) => {
      scene.updateMatrixWorld(true);
      const shapes = PARTS.map((name) => {
        const mesh = scene.getObjectByName(name)?.getObjectByProperty('isMesh', true) as Mesh | undefined;
        if (!mesh?.geometry.hasAttribute('uv')) throw new Error(`The car has no whole ${name}`);
        const shape = painted(mesh);
        mesh.geometry.dispose();
        return [name, shape] as const;
      });
      return Object.fromEntries(shapes) as CarModel;
    })
    .catch((error) => {
      console.warn('The car did not load, so a simpler one is drawn.', error);
      load = null;
      return null;
    });
  return load;
}

/** The shape in metres, each corner with the colour of its piece. It is darker where it sees little of the sky. */
function painted({ geometry, matrixWorld }: Mesh): BufferGeometry {
  const [at, lean, uv] = ['position', 'normal', 'uv'].map((name) => geometry.getAttribute(name)) as [
    BufferAttribute,
    BufferAttribute,
    BufferAttribute,
  ];
  const [places, leans, paint] = [0, 0, 0].map(() => new Float32Array(at.count * 3)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  const [spot, color] = [new Vector3(), new Color()];
  for (let i = 0; i < at.count; i++) {
    spot
      .fromBufferAttribute(at, i)
      .applyMatrix4(matrixWorld)
      .toArray(places, 3 * i);
    spot
      .fromBufferAttribute(lean, i)
      .normalize()
      .toArray(leans, 3 * i);
    const sky = (uv.getY(i) - 0.05) / 0.9;
    color.copy(COLORS[Math.floor(uv.getX(i) * 16)] ?? (COLORS[0] as Color));
    color.multiplyScalar(0.26 + 0.74 * sky ** 0.8).toArray(paint, 3 * i);
  }
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(places, 3))
    .setAttribute('normal', new BufferAttribute(leans, 3))
    .setAttribute('color', new BufferAttribute(paint, 3))
    .setIndex(geometry.index);
}

/** The other half: the same shape, seen in a mirror that stands at z = 0. */
export function mirrored(half: BufferGeometry): BufferGeometry {
  const other = half.clone();
  for (const name of ['position', 'normal']) {
    const side = other.getAttribute(name);
    for (let i = 0; i < side.count; i++) side.setZ(i, -side.getZ(i));
  }
  const order = other.index;
  if (order)
    for (let i = 0; i < order.count; i += 3) {
      const second = order.getX(i + 1);
      order.setX(i + 1, order.getX(i + 2)).setX(i + 2, second);
    }
  return other;
}
