import { DAY, Water } from '@nablara/scene/land';
import { billows, clouds, scatter } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  type Camera,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  RepeatWrapping,
  type Texture,
  Vector3,
} from 'three';
import { rows } from '../plane/crops.ts';

/**
 * The land under the jet, seen from high up: a plain with fields, woods, a village and a river that comes down from the hills. Round
 * it stand green hills, and mountains in the haze. Low clouds throw their shadows. Code draws all of it, with edges that stay sharp close up. Village, woods and hills are far too
 * large, and the page says so. One unit is 5 km.
 */

/** A kilometre in the scene. */
const KM = 0.2;
/** Fields are drawn this far from the village. Beyond it there are mountains in the haze. */
const FIELDS = 24;
const GROUND = 70;

const FIELD_COLORS = [
  '#7d9a50',
  '#8fae5c',
  '#678a48',
  '#a3b566',
  '#c2b673',
  '#d3c284',
  '#a3865f',
  '#8f7555',
  '#72944e',
];
const HEDGE = '#5d7343';
const CROWNS = ['#47693a', '#557a41', '#3d5f36', '#648747'];

type Spot = [x: number, z: number];
const random = (i: number, salt: number) => scatter(i, salt);
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const TABLE = Float32Array.from({ length: 4096 }, (_, i) => scatter(i, 7));
/** Smooth hills of size 1 between 0 and 1, always the same for the same place. A table makes it quick: the land asks for 200,000. */
function wild(x: number, z: number, salt: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [s, t] = [x - i, z - j];
  const [a, b] = [s * s * (3 - 2 * s), t * t * (3 - 2 * t)];
  const k = i * 57 + j * 131 + salt * 977;
  const near = (TABLE[k & 4095] as number) * (1 - a) + (TABLE[(k + 57) & 4095] as number) * a;
  const far = (TABLE[(k + 131) & 4095] as number) * (1 - a) + (TABLE[(k + 188) & 4095] as number) * a;
  return near * (1 - b) + far * b;
}

/**
 * The river: it comes out of the mountains behind on the left, winds through the plain and close round the village, and leaves between
 * the hills in front on the right. It gets wider on its way.
 */
const COURSE: Spot[] = (() => {
  const through: Spot[] = [
    [-15, -44],
    [-12.5, -32],
    [-13.5, -23],
    [-10.4, -16],
    [-9.2, -11],
    [-6.4, -8],
    [-6.2, -5.4],
    [-3.9, -3.6],
    [-3.3, -1.7],
    [-1.9, -0.7],
    [-1.35, 0.55],
    [-0.1, 1.15],
    [1.3, 1.1],
    [2.4, 2],
    [4, 2.5],
    [5, 4.2],
    [7.3, 5.4],
    [8, 8.2],
    [10.6, 10.5],
    [11.5, 15],
    [15, 20],
    [16.5, 28],
    [21, 44],
  ];
  const line: Spot[] = [];
  for (let i = 0; i < through.length - 1; i++) {
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => through[Math.min(through.length - 1, Math.max(0, k))]) as [
      Spot,
      Spot,
      Spot,
      Spot,
    ];
    const pieces = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.11);
    const bend = (axis: 0 | 1, t: number) =>
      0.5 *
      (2 * b[axis] +
        (c[axis] - a[axis]) * t +
        (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t +
        (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3);
    for (let k = 0; k < pieces; k++) line.push([bend(0, k / pieces), bend(1, k / pieces)]);
  }
  return line;
})();
/** Half the width of the river at a point of its course. */
const halfWide = (n: number): number =>
  0.032 + 0.075 * smooth(0.1, 0.95, n / COURSE.length) + 0.006 * Math.sin(n * 0.31);

/** The points of the river near each square of the land, so that not every question walks along all of it. */
const REACH = 2.4;
const BY_RIVER = new Map<number, number[]>();
const square = (i: number, j: number) => (i + 64) * 128 + j + 64;
for (const [n, [x, z]] of COURSE.entries())
  for (let i = Math.floor(x - REACH); i <= Math.floor(x + REACH); i++)
    for (let j = Math.floor(z - REACH); j <= Math.floor(z + REACH); j++) {
      const list = BY_RIVER.get(square(i, j));
      if (list) list.push(n);
      else BY_RIVER.set(square(i, j), [n]);
    }
/** How far it is to the water: below 0 in it, and never more than about `REACH`. */
function toWater(x: number, z: number): number {
  let [near, at] = [REACH * REACH, 0];
  for (const n of BY_RIVER.get(square(Math.floor(x), Math.floor(z))) ?? []) {
    const [a, b] = COURSE[n] as Spot;
    const far = (a - x) ** 2 + (b - z) ** 2;
    if (far < near) [near, at] = [far, n];
  }
  return Math.sqrt(near) - halfWide(at);
}
/** The village is drawn this much larger again. */
const BIG = 1.35;

/** 0 on the plain round the village, and 1 in the hills round it. Its edge goes in and out, and it is longer along the way of the jet. */
const hilly = (x: number, z: number): number =>
  smooth(6.2, 12.5, Math.hypot(x * 0.72, z) + 4.2 * (wild(x / 4.6, z / 4.6, 27) - 0.5));

/**
 * How high the ground is. The plain is level but for a gentle swell, and hills rise round it. Mountains stand far out. The river has
 * cut a valley through all of it.
 */
export function height(x: number, z: number): number {
  const far = Math.hypot(x, z);
  const open = smooth(0.05, REACH - 0.15, toWater(x, z));
  if (!open) return 0;
  const rise = hilly(x, z);
  const swell = 0.07 * smooth(1.6, 4, far) * wild(x / 2.4, z / 2.4, 8);
  if (!rise) return open * swell;
  const hills = 0.25 + 0.75 * wild(x / 3.6, z / 3.2, 7) ** 1.3 + 0.1 * wild(x / 1.3, z / 1.3, 8);
  // Folded in the middle, so that the mountains have ridges.
  const ridge = (size: number, salt: number) => 1 - Math.abs(2 * wild(x / size, z / size, salt) - 1);
  const peaks = smooth(13, 34, far) * (1.9 * ridge(8.5, 9) ** 2 + 1.5 * ridge(5.2, 10) ** 1.5 + 0.5 * ridge(2.3, 11));
  return open * (swell + rise * (hills + peaks));
}
/** Above this it is too steep and too high to plough, and grass and forest grow. */
const PLOUGHED = 0.12;

/**
 * Low clouds: x, y, z and how wide. They drift in groups, a large one with smaller ones round it, and clear sky lies between the groups. They
 * stay away from the village and from the way of the jet.
 */
const CLOUDS = Array.from({ length: 19 }, (_, i) => {
  const turn = i * 2.39996 + 0.5;
  const far = 6.5 + 17 * ((i + 0.5) / 19) ** 0.8;
  const [x, z, big] = [far * Math.cos(turn), far * Math.sin(turn), 2 + 2.6 * random(i, 32)];
  return Array.from({ length: 2 + Math.floor(3.4 * random(i, 34)) }, (_, k) => {
    const wide = k ? big * (0.22 + 0.4 * random(i * 7 + k, 35)) : big;
    const [aside, round] = [k ? big * (0.42 + 0.4 * random(i * 7 + k, 36)) : 0, k * 2.2 + 6 * random(i, 37)];
    const [cx, cz] = [x + aside * Math.cos(round), z + 0.7 * aside * Math.sin(round)];
    // Their floors are level, as of real ones on a warm day. So a large one reaches higher. Over a hill they lie above its top.
    const floor = Math.max(0.72 + 0.2 * random(i, 31), height(cx, cz) + 0.2);
    return [cx, floor + wide * 0.13, cz, wide] as const;
  });
})
  .flat()
  .filter(([, , z, wide]) => Math.abs(z) > 2.6 + wide / 2);
/** How much light is left under the clouds. The sun stands on the left in front, so their shadows lie behind them on the right. */
function shade(x: number, z: number): number {
  let dark = 0;
  for (const [cx, cy, cz, wide] of CLOUDS) {
    const dx = (x - cx - cy * 0.6) / (wide * 0.42);
    const dz = (z - cz + cy * 0.8) / (wide * 0.3);
    const out = dx * dx + dz * dz;
    if (out < 2.1)
      dark = Math.max(dark, 1 - smooth(0.45, 1.25, Math.sqrt(out) + 0.35 * (wild(x * 2.3, z * 2.3, 33) - 0.5)));
  }
  return 1 - 0.42 * dark;
}

/** The roads: through the village, and on to the next ones. */
const ROADS = [
  [
    [-20, -5],
    [-13, -2],
    [-6, -3.4],
    [-0.7, 0],
    [0.7, 0],
    [4.8, -4.6],
    [12, -1.5],
    [22, -3],
  ],
  [
    [-3.4, -8],
    [0, -2.5],
    [0, -0.4],
    [0, 0.4],
    [0.4, 2.6],
    [2.6, 6.4],
    [3, 16],
  ],
].map((points) => {
  const fine: Spot[] = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1] as Spot, points[i] as Spot];
    for (let k = 0; k < 16; k++) {
      const share = k / 16;
      const bend = Math.hypot(a[0], a[1]) < 1 ? 0 : Math.sin(share * Math.PI) * 0.22 * (i % 2 ? 1 : -1);
      fine.push([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share + bend]);
    }
  }
  fine.push(points.at(-1) as Spot);
  return fine;
});
const ROAD_POINTS = ROADS.flat();
const toRoad = (x: number, z: number) => {
  let near = Number.POSITIVE_INFINITY;
  for (const [a, b] of ROAD_POINTS) near = Math.min(near, (a - x) ** 2 + (b - z) ** 2);
  return Math.sqrt(near);
};

/** Where woods stand in the plain: above 0 there is one. They leave the village, the water and the roads free. */
function wooded(x: number, z: number): number {
  const grown = 0.62 * wild(x / 1.35, z / 1.1, 21) + 0.38 * wild(x / 0.55, z / 0.55, 12);
  // More of them stand in the hills, where nobody ploughs, and none up among the rocks.
  const high = height(x, z);
  const here = grown - 0.6 + 0.13 * smooth(0.1, 0.4, high) - 0.4 * smooth(1.5, 2.3, high);
  if (here < -0.05) return here;
  const room = Math.min(Math.hypot(x, z) - 0.95, toWater(x, z) - 0.06, toRoad(x, z) - 0.1);
  return Math.min(here, room * 0.5);
}

/** Pieces that lie on the land, each corner with its colour, its place in the picture and the way the ground leans there. */
class Cover {
  private readonly at: number[] = [];
  private readonly lean: number[] = [];
  private readonly paint: number[] = [];
  private readonly uv: number[] = [];
  private readonly faces: number[] = [];

  /** A corner at a place, `lift` above the ground. */
  point(x: number, z: number, color: Color, lift: number, u = 0, v = 0): number {
    const e = 0.04;
    const light = shade(x, z);
    const high = height(x, z);
    this.at.push(x, high + lift, z);
    // A little steeper than it is, so that the sun shows the hills.
    const [dx, dz] = [high - height(x + e, z), high - height(x, z + e)];
    const normal = new Vector3((dx / e) * 1.5, 1, (dz / e) * 1.5).normalize();
    this.lean.push(normal.x, normal.y, normal.z);
    this.paint.push(color.r * light, color.g * light, color.b * light);
    this.uv.push(u, v);
    return this.at.length / 3 - 1;
  }

  /** Two faces between four corners, which look up, whichever way round they are given. */
  square(a: number, b: number, c: number, d: number): void {
    const of = (k: number, axis: number) => this.at[k * 3 + axis] as number;
    const turn = (of(b, 2) - of(a, 2)) * (of(c, 0) - of(a, 0)) - (of(b, 0) - of(a, 0)) * (of(c, 2) - of(a, 2));
    if (turn > 0) this.faces.push(a, b, c, a, c, d);
    else this.faces.push(a, c, b, a, d, c);
  }

  /** A band along a line. */
  band(
    line: readonly Spot[],
    wide: (n: number) => number,
    color: Color,
    lift: number | ((far: number) => number),
  ): void {
    let before: [number, number] | null = null;
    for (const [i, [x, z]] of line.entries()) {
      const [ax, az] = line[Math.max(0, i - 1)] as Spot;
      const [bx, bz] = line[Math.min(line.length - 1, i + 1)] as Spot;
      const long = Math.hypot(bx - ax, bz - az) || 1;
      const half = wide(i) / 2;
      const [nx, nz] = [(-(bz - az) / long) * half, ((bx - ax) / long) * half];
      const up = typeof lift === 'number' ? lift : lift(Math.hypot(x, z));
      const now: [number, number] = [this.point(x + nx, z + nz, color, up), this.point(x - nx, z - nz, color, up)];
      if (before) this.square(before[0], before[1], now[1], now[0]);
      before = now;
    }
  }

  mesh(material: MeshLambertMaterial): Mesh {
    const shape = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.at, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.lean, 3))
      .setAttribute('color', new Float32BufferAttribute(this.paint, 3))
      .setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
      .setIndex(this.faces);
    return new Mesh(shape, material);
  }
}

/** One picture of a crop is this wide. */
const CROP = 0.42;
/**
 * A field that is cut in two, again and again, until the parts are small enough. Near the village they are smaller. Calls back with
 * the borders, where hedges grow.
 */
function fields(cover: Cover, border: (a: Spot, b: Spot, n: number) => void): void {
  let n = 0;
  const colors = FIELD_COLORS.map((hex) => new Color(hex));
  const mix = (a: Spot, b: Spot, share: number): Spot => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
  const long = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const cut = (corners: [Spot, Spot, Spot, Spot], depth: number): void => {
    const [a, b, c, d] = corners;
    const middle = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4] as Spot;
    const far = Math.hypot(middle[0], middle[1]);
    // A field is about a kilometre wide near the village, and seems that wide from high up far away.
    const most = Math.max(2 * KM, Math.min(8 * KM, far * 0.17));
    const [across, along] = [(long(a, b) + long(d, c)) / 2, (long(b, c) + long(a, d)) / 2];
    if (Math.max(across, along) > most && depth < 16) {
      n++;
      const at = 0.36 + 0.28 * random(n, 1);
      const at2 = at + (random(n, 2) - 0.5) * 0.14;
      if (across > along) {
        const [p, q] = [mix(a, b, at), mix(d, c, at2)];
        cut([a, p, q, d], depth + 1);
        cut([p, b, c, q], depth + 1);
      } else {
        const [p, q] = [mix(b, c, at), mix(a, d, at2)];
        cut([a, b, p, q], depth + 1);
        cut([q, p, c, d], depth + 1);
      }
      return;
    }
    n++;
    // Only the plain is ploughed. The hills are grass and forest.
    if (far > FIELDS || [middle, ...corners].some(([x, z]) => height(x, z) > PLOUGHED || hilly(x, z) > 0.4)) return;
    border(a, b, n);
    border(b, c, n);
    // Where a whole wood stands, nobody sees a field.
    if (corners.every(([x, z]) => wooded(x, z) > 0.07) && wooded(...middle) > 0.07) return;
    // A strip of hedge or track shows between the fields.
    const gap = 0.045 * KM;
    const [p, q, r, s] = corners.map((corner) =>
      mix(corner, middle, Math.min(0.2, gap / (long(corner, middle) || 1))),
    ) as [Spot, Spot, Spot, Spot];
    const color = (colors[Math.floor(random(n, 3) * colors.length)] as Color)
      .clone()
      .multiplyScalar(0.92 + 0.16 * random(n, 4));
    // The rows of the crop lie along one side of the field.
    const side = across > along ? [p, q] : [q, r];
    const [dx, dz] = [(side[1] as Spot)[0] - (side[0] as Spot)[0], (side[1] as Spot)[1] - (side[0] as Spot)[1]];
    const size = (Math.hypot(dx, dz) || 1) * CROP;
    const fine = far < 4 ? 1 : Math.max(across, along) > 0.95 ? 3 : 2;
    const points: number[] = [];
    for (let j = 0; j <= fine; j++)
      for (let i = 0; i <= fine; i++) {
        const [x, z] = mix(mix(p, q, i / fine), mix(s, r, i / fine), j / fine);
        points.push(cover.point(x, z, color, 0, (x * dz - z * dx) / size + random(n, 6), (x * dx + z * dz) / size));
      }
    for (let j = 0; j < fine; j++)
      for (let i = 0; i < fine; i++) {
        const k = j * (fine + 1) + i;
        cover.square(
          ...([k, k + 1, k + fine + 2, k + fine + 1].map((one) => points[one]) as [number, number, number, number]),
        );
      }
  };
  // Blocks of land that lie at their own slant, as real parishes do.
  const step = 4;
  const corner = (i: number, k: number): Spot => {
    const off = (salt: number) => (random(i * 31 + k, salt) - 0.5) * step * 0.55;
    return [i * step + off(5), k * step + off(6)];
  };
  const half = FIELDS / step + 1;
  for (let i = -half; i < half; i++)
    for (let k = -half; k < half; k++) cut([corner(i, k), corner(i + 1, k), corner(i + 1, k + 1), corner(i, k + 1)], 0);
}

/** The roof of a wood, seen from above: round crowns with dark gaps between them. The picture goes on at its edges. With less `deep` it is grass. */
function crowns(size = 512, deep = 1): Texture {
  const high = billows(size, [
    [5, 0.3],
    [37, 0.8],
    [61, 0.9],
    [128, 0.25],
  ]);
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  const picture = pen?.createImageData(size, size);
  if (pen && picture) {
    for (let k = 0; k < high.length; k++) {
      const i = k % size;
      const j = (k - i) / size;
      const at = (x: number, y: number) => high[((y + size) % size) * size + ((x + size) % size)] as number;
      // The side that looks to the sun is lighter.
      const sunny = at(i + 1, j - 1) - at(i - 1, j + 1);
      const light = 255 * Math.min(1, Math.max(0.1, 0.47 + deep * (0.28 * at(i, j) - 0.17 - 0.6 * sunny)));
      picture.data.set([light, light, light * 0.92, 255], 4 * k);
    }
    pen.putImageData(picture, 0, 0);
  }
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** The woods: a lumpy roof of leaves that comes out of the ground where a wood stands. */
function woods(map: Texture): Mesh {
  const cover = new Cover();
  const [dark, pale] = [new Color('#4d733c'), new Color('#70924e')];
  const lines = (reach: number) => {
    const list = [0];
    while ((list.at(-1) as number) < reach)
      list.push((list.at(-1) as number) + Math.max(0.15, 0.037 * (list.at(-1) as number)));
    return [
      ...list
        .slice(1)
        .map((v) => -v)
        .reverse(),
      ...list,
    ];
  };
  const [xs, zs] = [lines(19), lines(17)];
  const here = zs.map((z) => xs.map((x) => wooded(x, z)));
  const points = new Map<number, number>();
  const point = (i: number, j: number): number => {
    const key = j * xs.length + i;
    const known = points.get(key);
    if (known !== undefined) return known;
    const [x, z] = [xs[i] as number, zs[j] as number];
    const share = Math.max(-1, (here[j]?.[i] as number) / 0.03);
    const lift = Math.min(1, share) * 0.06 + 0.022 * (random(key, 13) - 0.5) * smooth(0, 1, share);
    const color = dark.clone().lerp(pale, wild(x / 1.3, z / 1.3, 14) * 0.9);
    const made = cover.point(x, z, color, lift, x / 1.3, z / 1.3);
    points.set(key, made);
    return made;
  };
  for (let j = 1; j < zs.length; j++)
    for (let i = 1; i < xs.length; i++) {
      const all = [here[j - 1]?.[i - 1], here[j - 1]?.[i], here[j]?.[i], here[j]?.[i - 1]] as number[];
      if (all.every((one) => one <= 0)) continue;
      cover.square(point(i - 1, j - 1), point(i, j - 1), point(i, j), point(i - 1, j));
    }
  const material = new MeshLambertMaterial({ map, vertexColors: true, color: new Color().setScalar(1.5) });
  material.addEventListener('dispose', () => map.dispose());
  return cover.mesh(material);
}

/** Single trees: in the hedges, along the water, at the edges of the woods and between the houses. */
function trees(places: readonly (readonly [x: number, z: number, size: number])[]): InstancedMesh {
  // A crown of two uneven rings and a top. Nobody sees it from below. It is dark there, where it shades itself.
  const [at, paint, faces]: [number[], number[], number[]] = [[], [], []];
  const corner = (x: number, y: number, z: number, light: number) => {
    at.push(x, y, z);
    paint.push(light, light, light);
  };
  for (const [ring, [wide, high, light]] of (
    [
      [0.75, 0.15, 0.2],
      [0.95, 0.95, 0.62],
    ] as const
  ).entries())
    for (let k = 0; k < 6; k++) {
      const turn = ((k + ring / 2) * Math.PI) / 3;
      const out = wide * (0.8 + 0.4 * random(k + ring * 6, 9));
      corner(out * Math.cos(turn), high, out * Math.sin(turn), light);
      const next = (k + 1) % 6;
      if (ring) faces.push(k, k + 6, next, next, k + 6, next + 6, k + 6, 12, next + 6);
    }
  corner(0.1, 1.65, -0.1, 1);
  const shape = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(at, 3))
    .setAttribute('color', new Float32BufferAttribute(paint, 3))
    .setIndex(faces);
  shape.computeVertexNormals();
  const mesh = new InstancedMesh(shape, new MeshLambertMaterial({ vertexColors: true }), places.length);
  const [place, turn, up] = [new Matrix4(), new Quaternion(), new Vector3(0, 1, 0)];
  const colors = CROWNS.map((hex) => new Color(hex));
  for (const [i, [x, z, size]] of places.entries()) {
    turn.setFromAxisAngle(up, 6.3 * random(i, 16));
    mesh.setMatrixAt(i, place.compose(new Vector3(x, height(x, z), z), turn, new Vector3(size, size, size)));
    mesh.setColorAt(
      i,
      (colors[Math.floor(random(i, 17) * colors.length)] as Color).clone().multiplyScalar(shade(x, z) * 1.25),
    );
  }
  return mesh;
}

/** The ground under the hedges, the green hills and the mountains behind them: fine near the village and coarse far out. */
function rest(map: Texture): Mesh {
  const cover = new Cover();
  const [hedge, meadow, pale, wood, rock] = [HEDGE, '#7f9a52', '#98a862', '#4a683c', '#8f9086'].map(
    (hex) => new Color(hex),
  ) as [Color, Color, Color, Color, Color];
  const [around, rings] = [216, 74];
  const radius = (j: number) => GROUND * (j / (rings - 1)) ** 1.75;
  const points: number[] = [];
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < around; i++) {
      const turn = (2 * Math.PI * (i + (j % 2) / 2)) / around;
      const r = radius(j);
      const [x, z] = [r * Math.cos(turn), r * Math.sin(turn)];
      const high = height(x, z);
      const hill = Math.max(smooth(PLOUGHED * 0.5, PLOUGHED * 1.6, high), smooth(0.2, 0.4, hilly(x, z)));
      // Grass at the foot, forest higher up with a soft edge, and bare rock on top.
      const leaves = smooth(0.34, 0.72, high * 0.55 + 0.55 * wild(x / 5, z / 5, 15) + 0.12 * wild(x, z, 18));
      const color = hedge.clone().lerp(
        meadow
          .clone()
          .lerp(pale, wild(x / 6, z / 6, 16) * 0.7)
          .lerp(wood, leaves)
          .lerp(rock, smooth(2, 3.1, high + 0.5 * wild(x / 1.5, z / 1.5, 19))),
        hill,
      );
      // Under the fields it lies a little lower, so that it never comes through them.
      points.push(cover.point(x, z, color, -0.02 - 0.05 * smooth(1.7, 5, r) * (1 - hill), x / 3, z / 3));
    }
  for (let j = 1; j < rings; j++)
    for (let i = 0; i < around; i++) {
      const of = (a: number, b: number) => points[b * around + (a % around)] as number;
      cover.square(of(i, j - 1), of(i + 1, j - 1), of(i + 1, j), of(i, j));
    }
  const material = new MeshLambertMaterial({ map, vertexColors: true, color: new Color().setScalar(1.9) });
  material.addEventListener('dispose', () => map.dispose());
  return cover.mesh(material);
}

/** Houses with pitched roofs, and a church. Drawn far too large, or nobody would see the village. */
function village(): Group {
  const houses: { x: number; z: number; turn: number; size: number }[] = [];
  for (let i = 0; houses.length < 46 && i < 300; i++) {
    // Along two streets that cross, and a few off them.
    const street = i % 3 === 0;
    const along = (random(i, 21) - 0.5) * (street ? 0.7 : 1.05);
    const off = (random(i, 22) < 0.5 ? -1 : 1) * (0.055 + 0.1 * random(i, 23) ** 3);
    const [x, z] = street ? [off, along] : [along, off];
    if (houses.some((one) => Math.hypot(one.x - x, one.z - z) < 0.075)) continue;
    houses.push({ x, z, turn: street ? Math.PI / 2 : 0, size: 0.85 + 0.35 * random(i, 24) });
  }
  // A few small places farther off, so that the village is not alone in the world.
  for (const [hx, hz] of [
    [-6, -3.4],
    [4.8, -4.6],
    [7.6, 2.9],
    [-9, 3.8],
    [2.6, 6.4],
    [-3.4, -8],
    [12, -1.5],
    [-13, -2],
  ].map((at) => at.map((v) => v / BIG)))
    for (let i = 0; i < 9; i++)
      houses.push({
        x: (hx as number) + (random(i, (hx as number) + 30) - 0.5) * 0.42,
        z: (hz as number) + (random(i, (hz as number) + 40) - 0.5) * 0.3,
        turn: random(i, 25) * Math.PI,
        size: 0.8,
      });
  const walls = new CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4)
    .rotateY(Math.PI / 4)
    .scale(0.064, 0.032, 0.044)
    .translate(0, 0.016, 0);
  // A ridge along the house: a prism of three sides, lying down.
  const roof = new CylinderGeometry(1, 1, 1, 3, 1, false, Math.PI / 2)
    .rotateZ(Math.PI / 2)
    .scale(0.07, 0.019, 0.029)
    .translate(0, 0.0415, 0);
  const group = new Group();
  const [place, turn, up] = [new Matrix4(), new Quaternion(), new Vector3(0, 1, 0)];
  const instances = (shape: BufferGeometry, hexes: readonly string[]) => {
    const mesh = new InstancedMesh(shape, new MeshLambertMaterial({ flatShading: true }), houses.length);
    const colors = hexes.map((hex) => new Color(hex));
    for (const [i, { x, z, turn: angle, size }] of houses.entries()) {
      turn.setFromAxisAngle(up, angle);
      mesh.setMatrixAt(
        i,
        place.compose(new Vector3(x, height(x * BIG, z * BIG) / BIG, z), turn, new Vector3(size, size, size)),
      );
      mesh.setColorAt(i, colors[Math.floor(random(i, 26) * colors.length)] as Color);
    }
    return mesh;
  };
  group.add(
    instances(walls, ['#e9e2d2', '#d9cbb2', '#f1eee6', '#c9b9a4']),
    instances(roof, ['#9a4a38', '#84402f', '#565c66', '#a5603f']),
  );
  const tower = new Mesh(
    new CylinderGeometry(0.026, 0.026, 0.14, 4).rotateY(Math.PI / 4).translate(0.09, 0.07, -0.1),
    new MeshLambertMaterial({ color: '#d8cfbd', flatShading: true }),
  );
  const spire = new Mesh(
    new ConeGeometry(0.026, 0.09, 4).rotateY(Math.PI / 4).translate(0.09, 0.185, -0.1),
    new MeshLambertMaterial({ color: '#545a64', flatShading: true }),
  );
  const nave = new Mesh(
    new CylinderGeometry(0.03, 0.03, 0.12, 3, 1, false, Math.PI / 2).rotateZ(Math.PI / 2).translate(0.16, 0.035, -0.1),
    new MeshLambertMaterial({ color: '#6b707a', flatShading: true }),
  );
  group.add(tower, spire, nave);
  return group;
}

/** The point of the river that is nearest to the village. */
const MIDWAY = COURSE.reduce(
  (best, [x, z], n) => (Math.hypot(x, z) < Math.hypot(...(COURSE[best] as Spot)) ? n : best),
  0,
);

/** The corners of a cloud's picture: right or left, and up or down. */
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

/** Everything on the ground, and the clouds above it. */
export class Land extends Group {
  private readonly water = new Water(DAY);
  private readonly ground = new Group();
  private readonly sky = clouds(CLOUDS, { base: '#b9c8d6', opacity: 0.9 });

  constructor() {
    super();
    const cover = new Cover();
    const places: [number, number, number][] = [];
    fields(cover, ([ax, az], [bx, bz], n) => {
      // Trees stand in some of the hedges, near enough to be seen as trees.
      const many = random(n, 41) > 0.64 ? 1 + Math.floor(random(n, 42) * 5) : 0;
      for (let k = 0; k < many; k++) {
        const share = random(n * 7 + k, 43);
        const [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
        if (
          Math.hypot(x, z) < 8 &&
          Math.hypot(x, z) > 0.75 &&
          toWater(x, z) > 0.04 &&
          toRoad(x, z) > 0.03 &&
          wooded(x, z) < 0
        )
          places.push([x, z, 0.014 + 0.014 * random(n * 7 + k, 44)]);
      }
    });
    for (let i = 0; i < 150; i++) {
      // Along the water, more of them near the village.
      const n = MIDWAY + Math.round(150 * (random(i, 45) - 0.5) * (0.35 + 0.65 * random(i, 46)));
      const [[ax, az], [bx, bz]] = [COURSE[n] as Spot, COURSE[n + 1] as Spot];
      const off =
        ((i % 2 ? 1 : -1) * (halfWide(n) + 0.035 + 0.05 * random(i, 47))) / (Math.hypot(bx - ax, bz - az) || 1);
      const [x, z] = [ax - (bz - az) * off, az + (bx - ax) * off];
      if (toRoad(x, z) > 0.03 && toWater(x, z) > 0.02) places.push([x, z, 0.016 + 0.014 * random(i, 48)]);
    }
    for (let i = 0; i < 90; i++) {
      // Gardens.
      const [x, z] = [1.5 * (random(i, 49) - 0.5), 1.1 * (random(i, 50) - 0.5)];
      if (Math.min(Math.abs(x), Math.abs(z)) > 0.14) places.push([x, z, 0.014 + 0.01 * random(i, 51)]);
    }

    cover.band(COURSE, (n) => 2 * halfWide(n) + 0.05, new Color('#a9a57a'), 0.005);
    const road = new Color('#e0dacb');
    for (const [i, line] of ROADS.entries())
      cover.band(
        line,
        () => (i ? 0.022 : 0.028),
        road,
        (r) => 0.014 + 0.035 * smooth(2, 8, r),
      );
    const map = rows();
    const ploughed = new MeshLambertMaterial({ map, vertexColors: true, color: new Color().setScalar(1.12) });
    ploughed.addEventListener('dispose', () => map.dispose());

    const houses = village();
    houses.scale.setScalar(BIG);
    // They hang over the land, but the cone and the waves are drawn on top of them.
    this.sky.renderOrder = -0.5;
    const leaves = crowns();
    this.ground.add(rest(crowns(256, 0.35)), cover.mesh(ploughed), woods(leaves), trees(places), this.stream(), houses);
    this.add(this.ground, this.sky);
  }

  private stream(): Mesh {
    const cover = new Cover();
    cover.band(COURSE, (n) => 2 * halfWide(n), new Color('#ffffff'), 0.009);
    const { geometry } = cover.mesh(this.water);
    const [at, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
    for (let k = 0; k < at.count; k++) uv.setXY(k, at.getX(k) / 0.9, at.getZ(k) / 0.9);
    return new Mesh(geometry, this.water);
  }

  /** Once for each picture: the waves on the water after so many seconds, which are drawn, not computed, and the clouds, which turn to
   * whoever looks. */
  show(time: number, camera: Camera): void {
    this.water.flow(time);
    const at = this.sky.geometry.getAttribute('position');
    for (const [i, [x, y, z, wide]] of CLOUDS.entries()) {
      const [dx, dy, dz] = [camera.position.x - x, camera.position.y - y, camera.position.z - z];
      const flat = Math.hypot(dx, dz) || 1;
      const [half, lean] = [wide / 2, Math.atan2(dy, flat) * 0.8];
      // They lean back toward who looks from above, and every other one shows its picture the other way round.
      const [up, back] = [(Math.cos(lean) * half) / 2, (Math.sin(lean) * half) / 2 / flat];
      const turned = i % 2 ? 1 : -1;
      for (const [k, [side, top]] of CORNERS.entries()) {
        const out = (side * turned * half) / flat;
        at.setXYZ(i * 4 + k, x + out * dz - top * back * dx, y + top * up, z - out * dx - top * back * dz);
      }
    }
    at.needsUpdate = true;
  }
}
