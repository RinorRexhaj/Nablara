import { BufferAttribute, BufferGeometry, Color, type Mesh, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Made in Blender: assets/car/build_car.py. */
const FILE = new URL('../../../../assets/car/car.glb', import.meta.url).href;
/** The pieces in the order that the file counts in, and their colours. Yellow, orange, blue and red already have a meaning here. */
const PIECES = {
  seat: '#56616a',
  seam: '#2c3338',
  battery: '#525d65',
  module: '#a3adb3',
  frame: '#737e86',
  bright: '#d5dbde',
  disc: '#949ea4',
  dash: '#3b444b',
  caliper: '#3a434a',
  paint: '#7b858b',
  trim: '#1b2024',
  gloss: '#0d1013',
  gap: '#0b0d0f',
  window: '#0f1417',
  clear: '#cfdade',
  white: '#ffffff',
  lens: '#dfe9f2',
  red: '#ff2a1c',
  tyre: '#2c3033',
  rimdark: '#394147',
  edge: '#c6cfd2',
};
/** How much of what is behind them these keep away. All others are solid. */
const SHARES: Record<string, number> = { window: 0.42, clear: 0.12, edge: 0.7 };
const COLORS = Object.entries(PIECES).map(([piece, hex]) => ({ color: new Color(hex), share: SHARES[piece] ?? 1 }));
const PARTS = [
  'floor',
  'inside',
  'seat',
  'corner',
  'paint',
  'panes',
  'lamps',
  'tail',
  'tyre',
  'spokes',
  'hull',
] as const;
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
        const shape = painted(mesh, name);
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
function painted({ geometry, matrixWorld }: Mesh, name: string): BufferGeometry {
  const clear = name === 'panes';
  const lit = name === 'lamps' || name === 'tail';
  const size = clear ? 4 : 3;
  const [at, lean, uv] = ['position', 'normal', 'uv'].map((name) => geometry.getAttribute(name)) as [
    BufferAttribute,
    BufferAttribute,
    BufferAttribute,
  ];
  const [places, leans, paint] = [3, 3, size].map((each) => new Float32Array(at.count * each)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  const [spot, color] = [new Vector3(), new Color()];
  for (let i = 0; i < at.count; i++) {
    spot
      .fromBufferAttribute(at, i)
      .applyMatrix4(matrixWorld)
      // The file rounds places. Two halves have to meet exactly in the middle.
      .setZ(Math.abs(spot.z) < 0.002 ? 0 : spot.z)
      .toArray(places, 3 * i);
    spot
      .fromBufferAttribute(lean, i)
      .normalize()
      .toArray(leans, 3 * i);
    const sky = (uv.getY(i) - 0.05) / 0.9;
    const piece = COLORS[Math.floor(uv.getX(i) * 32)] ?? (COLORS[0] as (typeof COLORS)[number]);
    color.copy(piece.color).multiplyScalar(piece.share * (lit ? 1 : 0.2 + 0.8 * sky));
    color.toArray(paint, size * i);
    if (clear) paint[size * i + 3] = piece.share;
  }
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(places, 3))
    .setAttribute('normal', new BufferAttribute(leans, 3))
    .setAttribute('color', new BufferAttribute(paint, size))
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
