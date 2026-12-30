import { scatter } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';

/**
 * The land under the jet, seen from high up: fields, a river, woods and a village, drawn as flat shapes with sharp edges rather
 * than as a picture, which would blur close up. It goes on far into the haze on every side. Village and woods are far too
 * large, and the page says so. One unit is 5 km.
 */

/** A kilometre in the scene. */
const KM = 0.2;
/** Fields are drawn this far from the village, each way. Beyond it the ground is plain, and hazy. */
const FIELDS = 24;
const GROUND = 70;
/** How far down the cut face of the ground goes, seen from the side. */
const DEEP = 40;

const FIELD_COLORS = [
  '#6f8a4a',
  '#7f9853',
  '#5d7a43',
  '#93a25c',
  '#a9a368',
  '#b9ab72',
  '#8a7656',
  '#7d6a50',
  '#66834a',
];
const HEDGE = '#4b5f37';
const WOOD = '#39552f';
const CROWNS = ['#3d5c34', '#48693a', '#335030', '#52713d'];

type Spot = [x: number, z: number];
const random = (i: number, salt: number) => scatter(i, salt);

/** Where the river runs at `x`, and where it is nothing but water. */
export const riverAt = (x: number): number => 0.95 + 0.7 * Math.sin(x * 0.55) + 0.28 * Math.sin(x * 1.6 + 1);
const RIVER = 0.07;
/** The village is drawn this much larger again. */
const BIG = 1.35;

/** A shape of flat pieces, each in one colour, lying at its own height. */
class Flat {
  private readonly at: number[] = [];
  private readonly paint: number[] = [];

  /** A patch with straight edges and no dent, given in order round it. */
  patch(points: readonly Spot[], color: Color, y: number): void {
    const first = points[0] as Spot;
    for (let i = 2; i < points.length; i++) {
      const b = points[i - 1] as Spot;
      const c = points[i] as Spot;
      // So that it looks up, whichever way round the points go.
      const up = (b[1] - first[1]) * (c[0] - first[0]) - (b[0] - first[0]) * (c[1] - first[1]) > 0;
      for (const [x, z] of up ? [first, b, c] : [first, c, b]) {
        this.at.push(x, y, z);
        this.paint.push(color.r, color.g, color.b);
      }
    }
  }

  /** A band along a line. */
  band(line: readonly Spot[], wide: number, color: Color, y: number): void {
    const sides = line.map(([x, z], i) => {
      const [ax, az] = line[Math.max(0, i - 1)] as Spot;
      const [bx, bz] = line[Math.min(line.length - 1, i + 1)] as Spot;
      const long = Math.hypot(bx - ax, bz - az) || 1;
      const [nx, nz] = [(-(bz - az) / long) * (wide / 2), ((bx - ax) / long) * (wide / 2)];
      return [
        [x + nx, z + nz],
        [x - nx, z - nz],
      ] as [Spot, Spot];
    });
    for (let i = 1; i < sides.length; i++) {
      const [a, b] = sides[i - 1] as [Spot, Spot];
      const [c, d] = sides[i] as [Spot, Spot];
      this.patch([a, b, d, c], color, y);
    }
  }

  mesh(): Mesh {
    const shape = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.at, 3))
      .setAttribute('color', new Float32BufferAttribute(this.paint, 3))
      .setAttribute(
        'normal',
        new Float32BufferAttribute(
          Array.from({ length: this.at.length }, (_, i) => (i % 3 === 1 ? 1 : 0)),
          3,
        ),
      );
    return new Mesh(shape, new MeshLambertMaterial({ vertexColors: true }));
  }
}

/** A field that is cut in two, again and again, until the parts are small enough. Near the village they are smaller. */
function fields(flat: Flat): void {
  let n = 0;
  const colors = FIELD_COLORS.map((hex) => new Color(hex));
  const mix = (a: Spot, b: Spot, share: number): Spot => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
  const long = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const cut = (corners: [Spot, Spot, Spot, Spot], depth: number): void => {
    const [a, b, c, d] = corners;
    const middle = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4] as Spot;
    const far = Math.hypot(middle[0], middle[1]);
    // A field is about a kilometre wide near the village, and seems that wide from high up far away.
    const most = Math.max(1.6 * KM, Math.min(9 * KM, far * 0.17));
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
    // A strip of hedge or track shows between the fields.
    const gap = 0.05 * KM;
    const inner = corners.map((corner) => mix(corner, middle, Math.min(0.2, gap / (long(corner, middle) || 1))));
    const color = colors[Math.floor(random(n, 3) * colors.length)] as Color;
    flat.patch(inner, color.clone().multiplyScalar(0.92 + 0.16 * random(n, 4)), 0);
  };
  // Blocks of land that lie at their own slant, as real parishes do.
  const step = 4;
  const corner = (i: number, k: number): Spot => {
    const edge = Math.abs(i * step) >= FIELDS || Math.abs(k * step) >= FIELDS;
    const off = (salt: number) => (edge ? 0 : (random(i * 31 + k, salt) - 0.5) * step * 0.55);
    return [i * step + off(5), k * step + off(6)];
  };
  const half = FIELDS / step;
  for (let i = -half; i < half; i++)
    for (let k = -half; k < half; k++) cut([corner(i, k), corner(i + 1, k), corner(i + 1, k + 1), corner(i, k + 1)], 0);
}

/** Where woods stand: mostly away from the village and the river. */
function woods(): { x: number; z: number; r: number }[] {
  const all: { x: number; z: number; r: number }[] = [];
  for (let i = 0; all.length < 46 && i < 400; i++) {
    const x = (random(i, 11) - 0.5) * 22;
    const z = (random(i, 12) - 0.5) * 16;
    const r = 0.14 + 0.45 * random(i, 13) ** 2;
    if (Math.hypot(x, z) < 0.85 + r || Math.abs(z - riverAt(x)) < r + 0.15 || Math.abs(z + 0.02) < r) continue;
    all.push({ x, z, r });
  }
  // One close by, so that the village has a wood of its own.
  all.push({ x: -0.95, z: -0.75, r: 0.38 }, { x: 1.25, z: 0.3, r: 0.22 });
  return all;
}

/** Trees as small cones, all at once. */
function trees(clumps: readonly { x: number; z: number; r: number }[]): InstancedMesh {
  const spots: { x: number; z: number; size: number }[] = [];
  let n = 0;
  for (const { x, z, r } of clumps)
    for (let i = 0; i < Math.round(260 * r * r + 14); i++) {
      n++;
      const [out, round] = [r * Math.sqrt(random(n, 14)), 2 * Math.PI * random(n, 15)];
      spots.push({
        x: x + out * Math.cos(round) * 1.3,
        z: z + out * Math.sin(round) * 0.8,
        size: 0.7 + 0.6 * random(n, 16),
      });
    }
  const shape = new ConeGeometry(0.036, 0.075, 5, 1, true).translate(0, 0.0375, 0);
  const mesh = new InstancedMesh(shape, new MeshLambertMaterial(), spots.length);
  const [place, turn] = [new Matrix4(), new Quaternion()];
  const colors = CROWNS.map((hex) => new Color(hex));
  for (const [i, { x, z, size }] of spots.entries()) {
    mesh.setMatrixAt(i, place.compose(new Vector3(x, 0, z), turn, new Vector3(size, size, size)));
    mesh.setColorAt(i, colors[Math.floor(random(i, 17) * colors.length)] as Color);
  }
  return mesh;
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
  ])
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
      mesh.setMatrixAt(i, place.compose(new Vector3(x, 0, z), turn, new Vector3(size, size, size)));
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

/** Everything on the ground, as one thing to add to the scene. */
export function land(): Group {
  const flat = new Flat();
  const all = new Group();
  const plain = (size: number): Spot[] => [
    [-size, -size],
    [size, -size],
    [size, size],
    [-size, size],
  ];
  // Under the fields: the hedges show between them. Farther out, only the colour of far land.
  flat.patch(plain(FIELDS), new Color(HEDGE), -0.012);
  const out = new Color('#74874f');
  for (const [a, b, c, d] of [
    [-GROUND, -GROUND, GROUND, -FIELDS],
    [-GROUND, FIELDS, GROUND, GROUND],
    [-GROUND, -FIELDS, -FIELDS, FIELDS],
    [FIELDS, -FIELDS, GROUND, FIELDS],
  ] as const)
    flat.patch(
      [
        [a, b],
        [c, b],
        [c, d],
        [a, d],
      ],
      out,
      -0.012,
    );
  fields(flat);

  const clumps = woods();
  for (const { x, z, r } of clumps) {
    const round: Spot[] = Array.from({ length: 11 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 11;
      const out = r * (0.85 + 0.4 * random(Math.round(x * 90) + i, 18));
      return [x + out * 1.3 * Math.cos(a), z + out * 0.8 * Math.sin(a)];
    });
    flat.patch(round, new Color(WOOD), 0.004);
  }

  // The river, with its banks. It runs from one side of the land to the other.
  const course: Spot[] = Array.from({ length: 321 }, (_, i) => {
    const x = -FIELDS + (i * FIELDS) / 160;
    return [x, riverAt(x)];
  });
  flat.band(course, RIVER * 2.1, new Color('#9a9a6a'), 0.007);
  flat.band(course, RIVER * 1.35, new Color('#5b83a0'), 0.01);

  // Roads: through the village, and on to the next ones.
  const road = new Color('#c9c2b2');
  const way = (points: readonly Spot[], wide: number) => {
    const fine: Spot[] = [];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1] as Spot, points[i] as Spot];
      for (let k = 0; k < 8; k++) {
        const share = k / 8;
        const bend = Math.sin(share * Math.PI) * 0.22 * (i % 2 ? 1 : -1);
        fine.push([
          a[0] + (b[0] - a[0]) * share,
          a[1] + (b[1] - a[1]) * share + (Math.hypot(a[0], a[1]) < 1 ? 0 : bend),
        ]);
      }
    }
    fine.push(points.at(-1) as Spot);
    flat.band(fine, wide, road, 0.014);
  };
  way(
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
    0.028,
  );
  way(
    [
      [-3.4, -8],
      [0, -2.5],
      [0, -0.4],
      [0, 0.4],
      [0.4, 2.6],
      [2.6, 6.4],
      [3, 16],
    ],
    0.022,
  );

  const houses = village();
  houses.scale.setScalar(BIG);
  // Seen from the side, the ground is cut open: soil below it, and no sky. From above it can’t be seen.
  const soil = new Mesh(
    new PlaneGeometry(2 * GROUND, DEEP).translate(0, -DEEP / 2 - 0.02, 0),
    new MeshBasicMaterial({ color: '#5d4c39', fog: false }),
  );
  all.add(flat.mesh(), trees(clumps), houses, soil);
  return all;
}
