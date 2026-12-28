import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  LessDepth,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Matrix4,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three';
import { Ahead, billowing, bumps } from '../pieces/index.ts';

/** How wide and how high the picture of rock is before it starts again, m. */
const [WIDE, HIGH] = [15, 13];
/** Dots along each side of that picture. */
const SIZE = 512;
/** After so many rows of dots, the page can draw. */
const ROWS = 16;
/** Ledges on top of each other in the picture. */
const LEDGES = 9;
/** No rock is bare below this height, and a crag that isn't bare lies so far under the snow. */
const [LOWEST, UNDER] = [1.2, 0.15];
/** With less rock than this, a crag is still under the snow. */
const HIDDEN = 0.3;
/** Where the picture and the share of rock at a place together reach this, one sees rock, and elsewhere snow. */
const BARE = 0.5;

const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Layers of broken rock, seen from the front: their colours, and the relief that the sun shines on. Both go on at their edges. How
 * solid a dot is says how well it keeps snow off: least on top of a ledge, and most below its edge.
 */
function* strata(): Generator<void, [colors: Uint8Array, relief: Uint8Array]> {
  const last = SIZE - 1;
  const blocks = yield* billowing(SIZE, [
    [5, 1],
    [11, 0.8],
    [23, 0.5],
  ]);
  const grain = yield* billowing(SIZE, [
    [47, 1],
    [97, 0.8],
    [181, 0.6],
  ]);
  const high = new Float32Array(SIZE * SIZE);
  const ledge = new Float32Array(SIZE * SIZE);
  for (let j = 0, k = 0; j < SIZE; j++) {
    if (j % ROWS === 0) yield;
    for (let i = 0; i < SIZE; i++, k++) {
      // The layers are bent and broken, and each one sticks out most at its top edge.
      const at = (j / SIZE) * LEDGES + 0.75 * (blocks[k] as number);
      const up = at - Math.floor(at);
      ledge[k] = up < 0.8 ? up / 0.8 : (1 - up) / 0.2;
      high[k] = 1.5 * (ledge[k] as number) + 2.2 * (blocks[k] as number) + 0.42 * (grain[k] as number);
    }
  }
  const [colors, relief] = [new Uint8Array(SIZE * SIZE * 4), new Uint8Array(SIZE * SIZE * 4)];
  const [cold, warm] = [new Color('#4c545e').toArray(), new Color('#74726f').toArray()];
  // The byte of a colour takes a power to work out, so all of them come from a table.
  const tone = new Color();
  const bytes = Uint8Array.from({ length: 1025 }, (_, n) => 255 * tone.setScalar(n / 1024).convertLinearToSRGB().r);
  for (let j = 0, k = 0; j < SIZE; j++) {
    if (j % ROWS === 0) yield;
    for (let i = 0; i < SIZE; i++, k++) {
      const [left, right] = [high[j * SIZE + ((i - 1) & last)], high[j * SIZE + ((i + 1) & last)]] as [number, number];
      const [low, top] = [high[((j - 1) & last) * SIZE + i], high[((j + 1) & last) * SIZE + i]] as [number, number];
      const [x, y] = [5 * (left - right), 5 * (low - top)];
      const long = 127.5 / Math.sqrt(x * x + y * y + 1);
      relief[k * 4] = 127.5 + x * long;
      relief[k * 4 + 1] = 127.5 + y * long;
      relief[k * 4 + 2] = 127.5 + long;
      relief[k * 4 + 3] = 255;
      // Cracks are dark, and so is the rock under an edge.
      const [block, fine] = [blocks[k] as number, grain[k] as number];
      const light = (0.5 + 0.5 * smooth(0.1, 0.9, block)) * (0.72 + 0.28 * smooth(0.1, 1.1, fine)) * 1.15;
      const share = smooth(0.5, 1.5, block + 0.4 * fine);
      for (let c = 0; c < 3; c++) {
        const [a, b] = [cold[c] as number, warm[c] as number];
        colors[k * 4 + c] = bytes[Math.round(1024 * Math.min(1, (a + (b - a) * share) * light))] as number;
      }
      const wide = high[((j - 5) & last) * SIZE + i] as number;
      const above = high[((j + 5) & last) * SIZE + i] as number;
      const keeps = 0.72 + 0.2 * (above - wide) + 0.2 * (fine - 0.9) + 0.14 * (block - 0.9);
      colors[k * 4 + 3] = 255 * Math.min(1, Math.max(0.3, keeps));
    }
  }
  return [colors, relief];
}
const strataPicture = new Ahead(strata);

/** Those pictures for the graphics chip: the colours and the relief. */
const pictures = (): [DataTexture, DataTexture] =>
  strataPicture.now().map((dots, n) => {
    const picture = new DataTexture(dots, SIZE, SIZE);
    picture.wrapS = picture.wrapT = RepeatWrapping;
    picture.minFilter = LinearMipmapLinearFilter;
    picture.magFilter = LinearFilter;
    picture.generateMipmaps = true;
    picture.anisotropy = 1;
    if (n === 0) picture.colorSpace = SRGBColorSpace;
    picture.needsUpdate = true;
    return picture;
  }) as [DataTexture, DataTexture];

/**
 * The corners of a box around everywhere that people can look from, in units of the scene. What faces a place in the box faces at
 * least one of its corners, too.
 */
export type Eyes = readonly (readonly [x: number, y: number, z: number])[];
/** A wide box around the middle, for a camera that goes round something there. */
export const AROUND: Eyes = [-13, 13].flatMap((x) => [0, 15].flatMap((y) => [-13, 13].map((z) => [x, y, z] as const)));
type Face = [Vector3, Vector3, Vector3];
const corners: Face = [new Vector3(), new Vector3(), new Vector3()];
/** Whether anybody can see the front of a face. Nobody sees the far side of a mountain. */
function seen([p, q, r]: Face, eyes: Eyes): boolean {
  const front = q.sub(p).cross(r.sub(p));
  return eyes.some(([x, y, z]) => front.x * (x - p.x) + front.y * (y - p.y) + front.z * (z - p.z) > 0);
}

/** The faces of a land that can be seen and lie higher than `deep`. `place` puts it where it stands. */
export function inSight(land: BufferGeometry, place: Matrix4, deep: number, eyes: Eyes): BufferGeometry {
  const at = land.getAttribute('position');
  const faces: number[] = [];
  const { index } = land;
  for (let k = 0; index && k < index.count; k += 3) {
    const face = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
    const places = face.map((n, c) => corners[c]?.fromBufferAttribute(at, n).applyMatrix4(place)) as Face;
    if (places.some(({ y }) => y > deep) && seen(places, eyes)) faces.push(...face);
  }
  const part = new BufferGeometry();
  for (const [name, values] of Object.entries(land.attributes)) part.setAttribute(name, values);
  return part.setIndex(faces);
}

/** All faces of a sheet with so many rows of points. */
function sheet(rows: number, row: number): number[] {
  const faces: number[] = [];
  for (let j = 0; j + 1 < rows; j++)
    for (let k = j * row; k + 1 < (j + 1) * row; k++) faces.push(k, k + row, k + row + 1, k, k + row + 1, k + 1);
  return faces;
}

/** The rings that a land has: how many points in each, and the radius of each ring, in units of the scene. */
export interface Rings {
  around: number;
  radii: readonly number[];
  /** How far the picture of the land reaches to each side. */
  edge: number;
}

/** The faces with bare rock, and all faces of the crags. */
export type Crags = [bare: BufferGeometry, all: BufferGeometry];

/**
 * Bare rock where a land in rings is too steep for snow. It is a sheet of crags that comes out of the snow and goes back under it. Its
 * picture is laid out as seen from the middle, so nothing on it is stretched from there. `height` is the land without the crags,
 * and `free` how far a place is from the next tree: a crag would swallow its stem. It takes
 * long, so it comes in small pieces, and the pictures of the rock are painted with it.
 */
export function* crags(
  height: (x: number, z: number) => number,
  { around, radii, edge }: Rings,
  free: (x: number, z: number) => number,
  eyes: Eyes,
): Generator<void, Crags> {
  // Twice as fine as the land.
  const [along, rows] = [around * 2, radii.length * 2 - 1];
  const radius = (j: number) => {
    const [a, b] = [radii[j >> 1] as number, radii[(j + 1) >> 1] as number];
    return (a + b) / 2;
  };
  const row = along + 1;
  const [at, uv, paint] = [
    new Float32Array(rows * row * 3),
    new Float32Array(rows * row * 2),
    new Float32Array(rows * row * 4),
  ];
  const whole = new Float32Array(rows * row * 2);
  const turns = Math.round((2 * Math.PI * 46) / WIDE);
  const shares = new Float32Array(rows * row);
  for (let j = 0, k = 0; j < rows; j++) {
    yield;
    for (let i = 0; i <= along; i++, k++) {
      const [turn, out] = [(-2 * Math.PI * (i % along)) / along, radius(j)];
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const [x, z] = [out * cos, out * sin];
      const y = height(x, z);
      whole.set([(x / edge + 1) / 2, (z / edge + 1) / 2], k * 2);
      if (y <= LOWEST) {
        at.set([x, y - UNDER, z], k * 3);
        continue; // never bare, and so it is under the snow
      }
      const near = 0.9;
      const [dx, dz] = [height(x + near, z) - height(x - near, z), height(x, z + near) - height(x, z - near)];
      const steep = Math.hypot(dx, dz) / (2 * near);
      const patch = 0.6 * bumps(x / 5, z / 5, 21) + 0.4 * bumps(x / 1.9, z / 1.9, 22);
      let share = smooth(LOWEST, LOWEST + 1, y) * smooth(0.5, 1.15, steep + 1.1 * (patch - 0.5) + 0.02 * y);
      if (share > 0) share *= smooth(0.3, 1.6, free(x, z));
      shares[k] = share;
      // Crags: sharp edges between hollows, and they stick out to where the slope looks.
      const crag = 1 - Math.abs(2 * bumps(x / 3.1, z / 3.1 + y / 3, 23) - 1);
      const small = 1 - Math.abs(2 * bumps(x / 1.3, z / 1.3 + y / 1.5, 24) - 1);
      const sticks = smooth(HIDDEN, 1, share) * (0.35 + (1.3 + 0.12 * Math.max(0, y - 7)) * crag ** 1.6 + 0.4 * small);
      const thick = sticks - UNDER;
      const lean = 1 / Math.hypot(dx / (2 * near), 1, dz / (2 * near));
      at.set([x - (dx / (2 * near)) * lean * thick, y + lean * thick, z - (dz / (2 * near)) * lean * thick], k * 3);
      uv.set([(i / along) * turns, (y + 0.45 * out) / HIGH], k * 2);
      const tone = 0.78 + 0.5 * bumps(x / 8, z / 8, 25);
      paint.set([tone * 1.02, tone, tone * 0.98, share], k * 4);
    }
  }
  const [all, bare]: [number[], number[]] = [[], []];
  for (let j = 0; j + 1 < rows; j++) {
    if (j % ROWS === 0) yield;
    for (let i = 0; i < along; i++) {
      const k = j * row + i;
      for (const face of [
        [k, k + row, k + row + 1],
        [k, k + row + 1, k + 1],
      ] as const) {
        const most = Math.max(...face.map((n) => shares[n] as number));
        if (most <= HIDDEN || !seen(face.map((n, c) => corners[c]?.fromArray(at, n * 3)) as Face, eyes)) continue;
        all.push(...face);
        if (most > BARE) bare.push(...face);
      }
    }
  }
  yield;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(at, 3));
  geometry.setAttribute('uv', new BufferAttribute(whole, 2));
  geometry.setAttribute('uv1', new BufferAttribute(uv, 2));
  geometry.setAttribute('color', new BufferAttribute(paint, 4));
  // The light needs all faces, or the last ones that are drawn would lean wrongly.
  geometry.setIndex(sheet(rows, row));
  geometry.computeVertexNormals();
  geometry.setIndex(all);
  const stone = new BufferGeometry();
  for (const [name, values] of Object.entries(geometry.attributes)) stone.setAttribute(name, values);
  stone.setIndex(bare);
  while (!strataPicture.ready) {
    strataPicture.step();
    yield;
  }
  return [stone, geometry];
}

/**
 * The crags as two meshes: the bare rock, and the `snow` that lies on the rest of them, with the picture of the land. Drawn in this
 * order, no snow is worked out where the rock already is.
 */
export function rock([bare, all]: Crags, snow: MeshLambertMaterial): [bare: Mesh, snow: Mesh] {
  const [map, relief] = pictures();
  map.channel = relief.channel = 1;
  const material = new MeshLambertMaterial({
    map,
    color: snow.color,
    normalMap: relief,
    normalScale: new Vector2(0.8, 0.8),
    vertexColors: true,
    alphaTest: BARE,
    alphaToCoverage: true,
  });
  material.addEventListener('dispose', () => {
    map.dispose();
    relief.dispose();
  });
  // The crags give it all the shape it needs.
  const cover = new MeshLambertMaterial({ map: snow.map, color: snow.color });
  cover.depthFunc = LessDepth;
  return [new Mesh(bare, material), new Mesh(all, cover)];
}
