import { type Point, Rod } from '@nablara/scene/pieces';
import { leanOf, type SailState } from '@nablara/sim/sail';
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  type MeshLambertMaterialParameters,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { bar, painted, plate } from '../shared/shapes.ts';

/** How high its side is over the water at the lowest place, for a boat two units long. */
export const SIDE = 0.21;
const [MAST, BOOM_HIGH, BOOM] = [-0.24, 0.45, 0.92] as const;
const TOP = 2.2;
/** The front sail hangs on a rope from the bow to the mast. */
const TACK: Point = [0, 0.33, -0.95];
const HEAD: Point = [0, 1.92, MAST - 0.03];
const FOOT = 0.6;
/** That rope leans back this much for each unit up. So the foot of the sail has to rise as much, or it wouldn't be level. */
const LEANS = (HEAD[2] - TACK[2]) / (HEAD[1] - TACK[1]);

const PAINT = {
  hull: '#f1f2ef',
  stripe: '#1d3f6e',
  below: '#22303f',
  deck: '#dfe0da',
  cabin: '#f3f3f0',
  glass: '#1a242c',
};
const WOOD = '#a5794c';
const METAL = '#aeb6bb';

export interface Sloop {
  whole: Group;
  /** Sails, rudder and lean as the physics says. `seconds` moves a sail that flaps, and `turn` is how far the bow still has to go. */
  set(s: SailState, turn: number, seconds: number): void;
  /** The corners of both sails and of the side of the hull, in the scene, three for each triangle. */
  corners(): readonly Vector3[];
}

/** Half as wide as the boat is on deck, at a share of its length from the bow. */
export const half = (t: number) => 0.33 * Math.max(0, Math.sin(Math.PI * 0.7 * t)) ** 0.72;
const edge = (t: number) => SIDE + 0.075 * (1 - t) ** 2;
const deep = (t: number) => 0.1 * Math.sin(Math.PI * Math.min(1, 0.08 + 0.86 * t)) ** 0.6;
/** A point on the hull: `t` from bow to stern, and how high. The stem leans forward, and the side curves in below. */
function skin(t: number, y: number, side: number): Point {
  const [top, low] = [edge(t), deep(t)];
  const v = Math.min(1, (top - y) / (top + low));
  return [side * half(t) * (1 - v ** 3) ** 0.62, y, -1 + 2 * t + 0.16 * (1 - t) ** 4 * v];
}
/** A sheet through `rows` by `columns` points, with smooth shading. */
function sheet(rows: number, columns: number, at: (i: number, j: number) => Point): BufferGeometry {
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= columns; j++) {
      points.push(...at(i, j));
      if (i === rows || j === columns) continue;
      const a = i * (columns + 1) + j;
      index.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
    }
  const made = new BufferGeometry();
  made.setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(index);
  made.computeVertexNormals();
  return made;
}

const LONG = 40;
/** The open place at the back where the crew would sit, in shares of the length, and half as wide as this. */
const [FROM, TO, WIDE] = [26 / LONG, 38 / LONG, 0.17];
const FLOOR = 0.1;

function hull(): BufferGeometry {
  const band = (low: (t: number) => number, high: (t: number) => number, rows: number) =>
    [1, -1].map((side) =>
      sheet(LONG, rows, (i, j) => {
        const t = i / LONG;
        const share = side > 0 ? j / rows : 1 - j / rows;
        return skin(t, high(t) + (low(t) - high(t)) * share, side);
      }),
    );
  const [stripeTop, stripeLow] = [(t: number) => edge(t) - 0.045, (t: number) => edge(t) - 0.07];
  const water = () => 0.012;
  const deckAt = (t: number, x: number): Point => {
    const b = half(t);
    return [x, edge(t) + 0.018 * (1 - (x / Math.max(b, 1e-3)) ** 2), -1 + 2 * t];
  };
  const across = (from: number, to: number, a: (t: number) => number, b: (t: number) => number) =>
    sheet(Math.round((to - from) * LONG), 6, (i, j) => {
      const t = from + i / LONG;
      return deckAt(t, a(t) + ((b(t) - a(t)) * j) / 6);
    });
  const [z0, z1] = [-1 + 2 * FROM, -1 + 2 * TO];
  const [length, middle] = [z1 - z0, (z0 + z1) / 2];
  const rim = (t: number) => deckAt(t, WIDE)[1];
  const wall = (side: number) =>
    sheet(12, 1, (i, j) => {
      const t = FROM + ((TO - FROM) * i) / 12;
      return [side * WIDE, (side > 0 ? j : 1 - j) ? FLOOR : rim(t), -1 + 2 * t];
    });
  const cabin: [number, number][] = [
    [-0.18, -0.02],
    [-0.17, 0.44],
    [-0.1, 0.66],
    [0.1, 0.66],
    [0.17, 0.44],
    [0.18, -0.02],
  ];
  const transom = sheet(1, 12, (i, j) => {
    const x = half(1) * (j / 6 - 1);
    const deepest = -deep(1) * (1 - (x / half(1)) ** 4);
    return [x, i ? deepest : edge(1), 1];
  });
  return painted([
    [PAINT.hull, [...band(stripeTop, edge, 2), ...band(water, stripeLow, 6), transom]],
    [PAINT.stripe, band(stripeLow, stripeTop, 1)],
    [PAINT.below, band((t) => -deep(t), water, 5)],
    [
      PAINT.deck,
      [
        across(0, FROM, (t) => -half(t), half),
        across(TO, 1, (t) => -half(t), half),
        across(
          FROM,
          TO,
          (t) => -half(t),
          () => -WIDE,
        ),
        across(FROM, TO, () => WIDE, half),
        wall(1),
        wall(-1),
        new BoxGeometry(2 * WIDE, 0.12, 0.01).translate(0, FLOOR + 0.06, z0),
        new BoxGeometry(2 * WIDE, 0.12, 0.01).translate(0, FLOOR + 0.05, z1),
      ],
    ],
    [
      WOOD,
      [
        new BoxGeometry(2 * WIDE, 0.008, length).translate(0, FLOOR, middle),
        new BoxGeometry(0.1, 0.02, length).translate(-WIDE + 0.05, FLOOR + 0.06, middle),
        new BoxGeometry(0.1, 0.02, length).translate(WIDE - 0.05, FLOOR + 0.06, middle),
      ],
    ],
    [
      PAINT.cabin,
      [
        plate(cabin, 0.13)
          .rotateX(-Math.PI / 2)
          .translate(0, SIDE + 0.06, z0),
        new BoxGeometry(0.17, 0.02, 0.2).translate(0, SIDE + 0.13, z0 - 0.14),
      ],
    ],
    [
      PAINT.glass,
      [1, -1].flatMap((side) => [
        new BoxGeometry(0.006, 0.04, 0.17).rotateY(-side * 0.02).translate(side * 0.178, SIDE + 0.08, z0 - 0.14),
        new BoxGeometry(0.006, 0.036, 0.1).rotateY(-side * 0.02).translate(side * 0.174, SIDE + 0.08, z0 - 0.33),
      ]),
    ],
  ]);
}

/** Mast and ropes that never move. */
function rig(): BufferGeometry {
  const foot = (t: number, side: number): Point => [side * half(t) * 0.94, edge(t), -1 + 2 * t];
  const rope = 0.0035;
  const sides = [1, -1].flatMap((side) => [
    bar(foot(0.4, side), [side * 0.17, 1.28, MAST], rope, 5),
    bar([side * 0.17, 1.28, MAST], [0, 1.95, MAST], rope, 5),
    bar(foot(0.44, side), [0, 1.22, MAST], rope, 5),
  ]);
  const rail = [1, -1].flatMap((side) => {
    const at = (t: number): Point => [side * half(t) * 0.93, edge(t) + 0.1, -1 + 2 * t];
    const posts = [0.5, 0.66, 0.82, 0.97];
    return [
      ...posts.map((t) => bar(foot(t, side), at(t), 0.004, 5)),
      ...posts.slice(1).map((t, i) => bar(at(posts[i] as number), at(t), 0.003, 5)),
    ];
  });
  return painted([
    [
      METAL,
      [
        new CylinderGeometry(0.013, 0.018, TOP + 0.12 - SIDE, 10).translate(0, (TOP + 0.12 + SIDE) / 2, MAST),
        bar([-0.17, 1.28, MAST], [0.17, 1.28, MAST], 0.007, 6),
        ...rail,
      ],
    ],
    ['#6d777e', [bar(TACK, HEAD, rope, 5), bar([0, TOP + 0.1, MAST], [0, edge(1), 0.98], rope, 5), ...sides]],
  ]);
}

/** Cloth with its seams. White cloth lets light through, so the side away from the sun isn't dark. */
function cloth(): MeshLambertMaterial {
  const [w, h] = [32, 256];
  const pixels = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const seam = (j + i * 0.35) % 25.6 < 1.3 || i < 1 || i > w - 2;
      pixels.set(seam ? [205, 209, 211, 255] : [250, 250, 246, 255], (j * w + i) * 4);
    }
  const map = new DataTexture(pixels, w, h);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const looks: MeshLambertMaterialParameters = { map, side: DoubleSide, emissive: 0xffffff, emissiveMap: map };
  return new MeshLambertMaterial({ ...looks, emissiveIntensity: 0.32 });
}

const [UP, OUT] = [16, 10];
/** A sail that hangs along +y with its foot along +z. It bulges to +x, and its upper part falls off to the same side. */
class Sail extends Mesh<BufferGeometry, MeshLambertMaterial> {
  private readonly foot: number;
  private readonly tall: number;
  /** How much the back edge is rounder than a straight line. */
  private readonly round: number;
  private readonly rise: number;

  constructor(foot: number, tall: number, round: number, rise: number, material: MeshLambertMaterial) {
    const shape = sheet(UP, OUT, () => [0, 0, 0]);
    const uv: number[] = [];
    for (let i = 0; i <= UP; i++) for (let j = 0; j <= OUT; j++) uv.push(j / OUT, i / UP);
    shape.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    super(shape, material);
    [this.foot, this.tall, this.round, this.rise] = [foot, tall, round, rise];
    this.castShadow = true;
    this.frustumCulled = false;
  }
  /** `full` goes from −1 to 1: to which side and how full the wind blows it. A sail that isn't full flaps. */
  fill(full: number, seconds: number): void {
    const { foot, tall, round, rise } = this;
    const at = this.geometry.getAttribute('position');
    const flaps = (1 - Math.abs(full)) ** 2;
    for (let i = 0, n = 0; i <= UP; i++)
      for (let j = 0; j <= OUT; j++, n++) {
        const [up, out] = [i / UP, j / OUT];
        const wide = foot * (1 - up) + round * Math.sin(Math.PI * up) + 0.012;
        const belly = 0.115 * wide * Math.sin(Math.PI * out ** 0.75) + 0.13 * up * wide * out;
        const wave = 0.05 * out * Math.sin(7 * out + 5 * up - 9 * seconds);
        at.setXYZ(
          n,
          full * belly + flaps * wave * (up > 0 ? 1 : 0.2),
          up * tall + rise * out * wide * (1 - up),
          out * wide,
        );
      }
    at.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

/** The boat of the real place, two units long. Its bow points to −z, and the water stands at 0. */
export function sloop(): Sloop {
  const whole = new Group();
  const paint = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const body = new Mesh(hull(), paint);
  const ropes = new Mesh(rig(), paint);
  body.castShadow = body.receiveShadow = ropes.castShadow = true;

  const white = cloth();
  const main = new Group();
  main.position.set(0, BOOM_HIGH, MAST + 0.02);
  const mainSail = new Sail(BOOM - 0.04, TOP - BOOM_HIGH - 0.02, 0.07, 0, white);
  mainSail.position.y = 0.02;
  const boom = new Mesh(painted([[METAL, [bar([0, 0, 0], [0, 0, BOOM], 0.012, 8)]]]), paint);
  boom.castShadow = true;
  main.add(mainSail, boom);

  // It turns about the rope that it hangs on, which leans back. So its own upright is that rope.
  const jib = new Group();
  const stay = new Vector3(...HEAD).sub(new Vector3(...TACK));
  jib.position.set(...TACK);
  jib.rotation.x = Math.atan2(stay.z, stay.y);
  const front = new Group();
  const jibSail = new Sail(FOOT, stay.length() * 0.94, -0.03, LEANS, white);
  jibSail.position.y = 0.03;
  front.add(jibSail);
  jib.add(front);

  const helm = new Group();
  helm.position.set(0, 0, 0.99);
  const blade: [number, number][] = [
    [0, -0.35],
    [0.11, -0.35],
    [0.13, 0.1],
    [0.05, edge(1) + 0.03],
    [0, edge(1) + 0.03],
  ];
  helm.add(
    new Mesh(
      painted([
        [PAINT.hull, [plate(blade, 0.02).rotateY(-Math.PI / 2)]],
        [WOOD, [bar([0, edge(1) + 0.035, 0.05], [0, edge(1) + 0.06, -0.36], 0.009, 6)]],
      ]),
      paint,
    ),
  );
  // A small flag at the top of the mast shows the wind that the boat feels.
  const flag = new Group();
  flag.position.set(0, TOP + 0.13, MAST);
  const strip = new Mesh(
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute([0, 0.05, 0, 0, -0.05, 0, 0, 0, 0.3], 3)),
    new MeshLambertMaterial({ color: 0x1b2a38, side: DoubleSide }),
  );
  strip.geometry.computeVertexNormals();
  flag.add(strip);
  const rope = new Color('#e8e4d8');
  const [mainSheet, jibSheet] = [new Rod(0.005, rope), new Rod(0.004, rope)];
  whole.add(body, ropes, main, jib, helm, flag, mainSheet, jibSheet);

  let [filled, last] = [0, Number.NaN];
  const all = Array.from({ length: 12 }, () => new Vector3());
  const spot = new Vector3();
  return {
    whole,
    set(s, turn, seconds) {
      const side = s.boom >= 0 ? 1 : -1;
      // Square to the cloth, the wind presses this hard, compared with a sail that is well full.
      const press = Math.min(1, Math.hypot(s.drive, s.shove) / 70);
      const aim = side * press;
      const passed = seconds - last;
      filled = passed > 0 && passed < 0.5 ? filled + (aim - filled) * (1 - Math.exp(-passed / 0.15)) : aim;
      last = seconds;
      main.rotation.y = s.boom;
      front.rotation.y = s.boom * 0.92;
      mainSail.fill(filled, seconds);
      jibSail.fill(filled, seconds + 0.4);
      helm.rotation.y = -Math.max(-0.5, Math.min(0.5, turn * 3));
      flag.rotation.y = Math.atan2(s.feltAside, -s.feltAhead) + 0.06 * Math.sin(8 * seconds);
      whole.rotation.order = 'YXZ';
      whole.rotation.z = -leanOf(s.shove);
      const [sin, cos] = [Math.sin(s.boom), Math.cos(s.boom)];
      const far = 0.72 * BOOM;
      mainSheet.between([sin * far, BOOM_HIGH - 0.01, MAST + 0.02 + cos * far], [0, FLOOR + 0.02, 0.42]);
      jib.updateMatrix();
      front.updateMatrix();
      spot
        .set(0, 0.03 + LEANS * FOOT, FOOT)
        .applyMatrix4(front.matrix)
        .applyMatrix4(jib.matrix);
      jibSheet.between([spot.x, spot.y, spot.z], [side * 0.24, SIDE + 0.03, 0.28]);
    },
    corners() {
      whole.updateMatrixWorld(true);
      const put = (n: number, from: Group, x: number, y: number, z: number) =>
        (all[n] as Vector3).set(x, y, z).applyMatrix4(from.matrixWorld);
      put(0, main, 0, 0, 0);
      put(1, main, 0, 0, BOOM);
      put(2, main, 0, TOP - BOOM_HIGH, 0);
      put(3, front, 0, 0, 0);
      put(4, front, 0, LEANS * FOOT, FOOT);
      put(5, front, 0, stay.length() * 0.94, 0);
      put(6, whole, 0, SIDE + 0.07, -1);
      put(7, whole, 0, SIDE, 1);
      put(8, whole, 0, -0.1, 0.95);
      put(9, whole, 0, SIDE + 0.07, -1);
      put(10, whole, 0, -0.1, 0.95);
      put(11, whole, 0, -0.1, -0.85);
      return all;
    },
  };
}
