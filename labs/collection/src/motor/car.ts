import { type Point, surroundings } from '@nablara/scene/pieces';
import { CAR } from '@nablara/sim/magnets';
import {
  AddOperation,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, painted, plate } from '../shared/shapes.ts';
import { type CarModel, mirrored } from './model.ts';

/** Our own car, in metres. It drives toward +x, and its middle is 0, 0. The axles are this far from the middle. */
export const AXLE = 1.35;
/** The motor lies this far along the car, in front of the back axle. */
export const MOTOR_AT = -AXLE + 0.27;
const { wheel: R } = CAR;
const TRACK = 0.785;

/** A smooth line through points of rising x. */
const line =
  (...points: readonly (readonly [number, number])[]) =>
  (x: number): number => {
    let i = 0;
    while (i < points.length - 2 && x > (points[i + 1]?.[0] ?? 0)) i++;
    const at = (k: number) => points[Math.min(points.length - 1, Math.max(0, k))] as readonly [number, number];
    const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
    const way = (k: number) => {
      const [[xa, ya], [xb, yb]] = [at(k - 1), at(k + 1)];
      return ((yb - ya) / (xb - xa || 1)) * (x1 - x0);
    };
    const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
    const [a, b] = [t * t * (3 - 2 * t), t * (1 - t)];
    return y0 + (y1 - y0) * a + b * ((1 - t) * way(i) - t * way(i + 1));
  };
const [TAIL, NOSE] = [-2.24, 2.26];
/** Along the car: the middle of the roof and the hood, the lower edge of the windows, the lower edge of the doors. */
const top = line(
  [TAIL, 0.74],
  [-2.16, 0.93],
  [-1.95, 1.06],
  [-1.5, 1.26],
  [-0.9, 1.44],
  [-0.25, 1.5],
  [0.3, 1.44],
  [0.8, 1.21],
  [1.2, 0.99],
  [1.6, 0.9],
  [2, 0.78],
  [2.2, 0.62],
  [NOSE, 0.5],
);
const belt = line([TAIL, 0.72], [-1.95, 0.95], [-1, 0.93], [0, 0.9], [1.1, 0.9], [NOSE, 0.9]);
const sill = line([TAIL, 0.42], [-2.05, 0.28], [-1.8, 0.2], [0, 0.19], [1.85, 0.2], [2.1, 0.25], [NOSE, 0.37]);
/** Half the width at the doors, and at the edge of the roof. */
const wide = line(
  [TAIL, 0.64],
  [-2, 0.82],
  [-1.5, 0.895],
  [0, 0.905],
  [1.5, 0.885],
  [1.95, 0.79],
  [2.18, 0.6],
  [NOSE, 0.46],
);
const roof = line(
  [TAIL, 0.54],
  [-1.9, 0.66],
  [-1.4, 0.6],
  [0.3, 0.6],
  [0.9, 0.67],
  [1.2, 0.75],
  [1.7, 0.72],
  [2.18, 0.5],
  [NOSE, 0.38],
);
/** The lower edge, with round arches over the wheels. */
const ARCH = R + 0.055;
const lower = (x: number) => {
  const off = Math.min(Math.abs(x - AXLE), Math.abs(x + AXLE));
  return Math.max(sill(x), off < ARCH ? R + Math.sqrt(ARCH ** 2 - off ** 2) : 0);
};
const shoulder = (x: number) => Math.min(belt(x), top(x) - 0.045);

/** Points on one side of the body, from the bottom up: 0 to 1 is the door, to 2 the window, to 3 the roof. */
function skin(x: number, v: number): Point {
  const [w, high] = [wide(x), shoulder(x)];
  if (v <= 1) {
    const y = lower(x) + (high - lower(x)) * v;
    const up = Math.min(1, Math.max(0, (y - 0.2) / (high - 0.2)));
    return [x, y, w * (1 - 0.075 * (1 - up) ** 2 - 0.035 * up ** 4)];
  }
  const edge = top(x) - 0.05 * Math.min(1, (top(x) - high) / 0.2) - 0.012;
  if (v <= 2) {
    const t = v - 1;
    return [
      x,
      high + (edge - high) * t,
      0.965 * w + (roof(x) - 0.965 * w) * t + 0.03 * Math.sin(Math.PI * t) * (edge - high),
    ];
  }
  const t = v - 2;
  return [x, edge + (top(x) - edge) * Math.sin((t * Math.PI) / 2), roof(x) * (1 - t)];
}

/** Where the body is cut for drawing: close together at the arches, where it is steep. */
const STATIONS = [
  ...Array.from({ length: 48 }, (_, i) => TAIL + ((NOSE - TAIL) * i) / 47),
  ...[-AXLE, AXLE].flatMap((middle) =>
    Array.from({ length: 15 }, (_, i) => middle - ARCH * 0.9999 * Math.cos((Math.PI * i) / 14)),
  ),
].sort((a, b) => a - b);
const [WINDOWS, SCREEN, REAR] = [[-1.78, 1.02] as const, [0.36, 1.2] as const, [-1.92, -0.86] as const];
const within = (x: number, [from, to]: readonly [number, number]) => x >= from && x <= to;

/** One side of the body in two parts: what is painted, and what is glass. */
function half(side: 1 | -1): { paint: BufferGeometry; glass: BufferGeometry } {
  const parts = { paint: [] as number[], glass: [] as number[] };
  const add = (into: number[], ...points: Point[]) => {
    for (const [x, y, z] of points) into.push(x, y, z * side);
  };
  const quad = (into: number[], a: Point, b: Point, c: Point, d: Point) =>
    side > 0 ? add(into, a, b, c, a, c, d) : add(into, a, c, b, a, d, c);
  for (let i = 0; i + 1 < STATIONS.length; i++) {
    const [a, b] = [STATIONS[i] as number, STATIONS[i + 1] as number];
    if (b - a < 1e-6) continue;
    const middle = (a + b) / 2;
    for (const [from, rows, glass] of [
      [0, 6, false],
      [1, 3, within(middle, WINDOWS)],
      [2, 4, within(middle, SCREEN) || within(middle, REAR) || within(middle, [-0.78, 0.28])],
    ] as const)
      for (let k = 0; k < rows; k++) {
        const [v, w] = [from + k / rows, from + (k + 1) / rows];
        quad(glass ? parts.glass : parts.paint, skin(a, v), skin(b, v), skin(b, w), skin(a, w));
      }
  }
  // The two ends.
  for (const [x, turn] of [
    [TAIL, -1],
    [NOSE, 1],
  ] as const)
    for (let k = 0; k < 13; k++) {
      const [v, w] = [(3 * k) / 13, (3 * (k + 1)) / 13];
      const [p, q] = [skin(x, v), skin(x, w)];
      const [m, n]: [Point, Point] = [
        [x, p[1], 0],
        [x, q[1], 0],
      ];
      if (turn > 0) quad(parts.paint, p, m, n, q);
      else quad(parts.paint, m, p, q, n);
    }
  const shape = (at: number[]) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    return smooth(geometry);
  };
  return { paint: shape(parts.paint), glass: shape(parts.glass) };
}
/** Normals that are the same wherever corners meet, except across a sharp edge of the body. */
function smooth(geometry: BufferGeometry): BufferGeometry {
  geometry.computeVertexNormals();
  const [at, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const sums = new Map<string, number[][]>();
  const key = (i: number) => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 2000)).join();
  for (let i = 0; i < at.count; i++) {
    const own = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const all = sums.get(key(i)) ?? [];
    all.push(own);
    sums.set(key(i), all);
  }
  for (let i = 0; i < at.count; i++) {
    const own = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const near = (sums.get(key(i)) ?? []).filter((n) => n.reduce((sum, v, k) => sum + v * (own[k] ?? 0), 0) > 0.75);
    const sum = [0, 1, 2].map((k) => near.reduce((all, n) => all + (n[k] ?? 0), 0));
    const long = Math.hypot(...sum) || 1;
    own.splice(0, 3, ...sum.map((v) => v / long));
    normal.setXYZ(i, own[0] ?? 0, own[1] ?? 1, own[2] ?? 0);
  }
  return geometry;
}
/** The lines that make a see-through body readable: its edges, the doors and the windows. */
function edges(side: 1 | -1): number[] {
  const at: number[] = [];
  const draw = (points: readonly Point[]) => {
    for (let i = 0; i + 1 < points.length; i++)
      for (const [x, y, z] of [points[i] as Point, points[i + 1] as Point]) at.push(x, y, (z + 0.002) * side);
  };
  const lengthwise = (v: number, from = TAIL, to = NOSE) =>
    draw(STATIONS.filter((x) => x >= from && x <= to).map((x) => skin(x, v)));
  const across = (x: number, from: number, to: number) =>
    draw(Array.from({ length: 13 }, (_, i) => skin(x, from + ((to - from) * i) / 12)));
  lengthwise(0);
  lengthwise(1);
  lengthwise(2, WINDOWS[0], SCREEN[1]);
  for (const x of [0.86, -0.12]) across(x, 0, 1);
  across(-0.97, 0.45, 1);
  for (const x of [-0.12, -0.97]) across(x, 1, 2);
  for (const x of [SCREEN[0], SCREEN[1], REAR[0], REAR[1]]) across(x, 2, 3);
  for (const x of [TAIL, NOSE]) across(x, 0, 3);
  return at;
}

/** The side of the car that is put away: 1 where z is positive, −1 where it is negative, or neither. */
export type Side = 1 | 0 | -1;

/** A body that one can see through. One of its sides can be put away. */
export class Body extends Group {
  /** Each part starts with side 1, which ends here. */
  private readonly parts: readonly { shape: BufferGeometry; first: number }[];
  constructor() {
    super();
    const around = surroundings('day');
    const clear = {
      envMap: around,
      combine: AddOperation,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    } as const;
    const [near, far] = [half(1), half(-1)];
    const lamps = (side: 1 | -1) =>
      painted([
        ['#fbfdff', [new BoxGeometry(0.05, 0.035, 0.26).rotateY(side * 0.55).translate(2.13, 0.605, side * 0.53)]],
        ['#8c4a45', [new BoxGeometry(0.03, 0.03, 0.3).rotateY(side * -0.35).translate(-2.185, 0.845, side * 0.55)]],
        [
          '#dfe7ea',
          [
            new SphereGeometry(0.075, 12, 8).scale(0.7, 0.75, 1.15).translate(0.7, 0.96, side * 0.99),
            bar([0.74, 0.9, side * 0.86], [0.71, 0.945, side * 0.95], 0.016),
          ],
        ],
      ]);
    const lines = (side: 1 | -1) =>
      new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(edges(side)), 3));
    this.parts = [
      [near.paint, far.paint],
      [near.glass, far.glass],
      [lines(1), lines(-1)],
      [lamps(1), lamps(-1)],
    ].map((both) => {
      const shape = mergeGeometries(both);
      const count = both[0]?.getAttribute('position').count ?? 0;
      for (const one of both) one.dispose();
      return { shape, first: count };
    });
    const [paint, glass, ink, small] = this.parts.map(({ shape }) => shape) as [
      BufferGeometry,
      BufferGeometry,
      BufferGeometry,
      BufferGeometry,
    ];
    const painting = new MeshPhongMaterial({
      ...clear,
      color: '#e6edf0',
      opacity: 0.42,
      shininess: 90,
      reflectivity: 0.22,
    });
    painting.addEventListener('dispose', () => around.dispose());
    this.add(
      new Mesh(paint, painting),
      new Mesh(
        glass,
        new MeshPhongMaterial({ ...clear, color: '#9fb4c0', opacity: 0.18, shininess: 160, reflectivity: 0.3 }),
      ),
      new LineSegments(ink, new LineBasicMaterial({ color: '#35424d' })),
      new Mesh(small, new MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.12 })),
    );
  }

  open(away: Side): void {
    for (const { shape, first } of this.parts)
      shape.setDrawRange(away === 1 ? first : 0, away === -1 ? first : Number.POSITIVE_INFINITY);
  }
}

/** Where the four wheels stand: along the car, and to the side. */
const WHEELS = [
  [AXLE, TRACK],
  [AXLE, -TRACK],
  [-AXLE, -TRACK],
  [-AXLE, TRACK],
] as const;
/** The four wheels. Turning fast, their spokes melt into a grey disc. */
export class Wheels extends Group {
  private readonly tyres: InstancedMesh;
  private readonly spokes: InstancedMesh<BufferGeometry, MeshLambertMaterial>;
  private readonly blur: InstancedMesh<BufferGeometry, MeshLambertMaterial>;
  private readonly hold: InstancedMesh;
  private readonly place = new Matrix4();
  private first = true;

  constructor(model: CarModel | null) {
    super();
    const ring = (...points: readonly (readonly [number, number])[]) =>
      new LatheGeometry(
        points.map(([r, z]) => new Vector2(r, z)),
        40,
      ).rotateX(Math.PI / 2);
    const tyre = ring(
      [0.225, -0.1],
      [0.3, -0.108],
      [0.33, -0.088],
      [R, -0.05],
      [R, 0.05],
      [0.33, 0.088],
      [0.3, 0.108],
      [0.225, 0.1],
    );
    const rim = ring([0.215, -0.09], [0.232, -0.09], [0.232, 0.095], [0.215, 0.09]);
    const spokes = [0, 1, 2, 3, 4].flatMap((i) =>
      [-0.13, 0.13].map((off) =>
        new BoxGeometry(0.026, 0.215, 0.03).translate(0, 0.1255, 0).rotateZ((i * 2 * Math.PI) / 5 + off),
      ),
    );
    const four = <T extends Material>(shape: BufferGeometry, material: T) =>
      new InstancedMesh(shape, material, WHEELS.length);
    this.tyres = four(
      painted([
        ['#23282d', [tyre]],
        ['#aeb8be', [rim]],
      ]),
      new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
    );
    this.spokes = four(
      painted([['#c3ccd1', [...spokes, new CylinderGeometry(0.05, 0.05, 0.05, 18).rotateX(Math.PI / 2)]]]),
      new MeshLambertMaterial({ vertexColors: true, transparent: true }),
    );
    this.blur = four(
      new CylinderGeometry(0.22, 0.22, 0.02, 32).rotateX(Math.PI / 2),
      new MeshLambertMaterial({ color: 0x9aa5ac, transparent: true, depthWrite: false }),
    );
    this.hold = four(model?.corner ?? corner(), new MeshLambertMaterial({ vertexColors: true }));
    this.tyres.castShadow = true;
    for (const part of [this.tyres, this.spokes, this.blur, this.hold]) part.frustumCulled = false;
    this.add(this.tyres, this.spokes, this.blur, this.hold);
  }

  /**
   * `turn` is how far they have turned, and `fast` how far they turn from one picture to the next, both in radians. The back wheel
   * on the side `away` is left out, because it hides the motor.
   */
  roll(turn: number, fast: number, away: Side): void {
    const shown = WHEELS.filter(([x, z]) => x > 0 || Math.sign(z) !== away);
    for (const [i, [x, z]] of shown.entries()) {
      this.place.makeRotationZ(-turn).setPosition(x, R, z);
      for (const part of [this.tyres, this.spokes, this.blur]) part.setMatrixAt(i, this.place);
      // What holds a wheel doesn't turn with it.
      this.hold.setMatrixAt(i, this.place.makeRotationY(z > 0 ? 0 : Math.PI).setPosition(x, R, z));
    }
    for (const part of [this.tyres, this.spokes, this.blur, this.hold]) {
      part.count = shown.length;
      part.instanceMatrix.needsUpdate = true;
    }
    const share = Math.min(1, Math.max(0, (fast - 0.22) / 0.4));
    this.spokes.material.opacity = 1 - 0.72 * share;
    this.blur.material.opacity = 0.6 * share;
    // The first picture has it too, unseen. Otherwise the graphics chip would only get it ready while the car drives, and stall.
    this.blur.visible = share > 0 || this.first;
    this.first = false;
  }
}

/** Where the frame of the car takes hold of the wheels: the rails beside the battery, and the tops of the springs. */
const RAIL = { y: 0.24, z: 0.4 };
const SPRING = { y: 0.8, z: 0.5 };
/** What holds one wheel, seen from the middle of the wheel: the hub with its brake, two arms to the rail, and a spring. */
function corner(): BufferGeometry {
  const [low, top] = [RAIL.y - R, SPRING.y - R];
  const [rail, tower] = [RAIL.z - TRACK, SPRING.z - TRACK];
  const [foot, head] = [
    [0, 0.07, -0.145],
    [0, top, tower],
  ] as const;
  const along = (share: number): Point => [
    0,
    foot[1] + (head[1] - foot[1]) * share,
    foot[2] + (head[2] - foot[2]) * share,
  ];
  // The spring is a pipe that winds around the upper half of its damper.
  const turns = Array.from({ length: 41 }, (_, i): Point => {
    const [, y, z] = along(0.4 + 0.56 * (i / 40));
    const turn = (i / 40) * 5 * 2 * Math.PI;
    return [0.043 * Math.cos(turn), y, z + 0.043 * Math.sin(turn)];
  });
  return painted([
    ['#8d989f', [bar([0, 0, -0.075], [0, 0, -0.06], 0.165, 28), bar([0, 0, -0.16], [0, 0, -0.01], 0.045, 14)]],
    [
      '#59646d',
      [
        new RoundedBoxGeometry(0.06, 0.25, 0.05, 1, 0.012).translate(0, -0.01, -0.145),
        new RoundedBoxGeometry(0.07, 0.13, 0.055, 1, 0.012).translate(-0.135, 0.02, -0.07),
        bar([-0.135, 0.02, -0.1], [0, 0.02, -0.15], 0.018),
        ...[-0.19, 0.19].map((x) => bar([x, low, rail], [0, -0.105, -0.145], 0.017)),
        bar(foot, along(0.62), 0.026, 10),
        bar(along(0.96), head, 0.055, 14),
      ],
    ],
    [
      '#c3ccd1',
      [
        bar(along(0.4), head, 0.014),
        new TubeGeometry(new CatmullRomCurve3(turns.map((at) => new Vector3(...at))), 60, 0.0075, 5),
      ],
    ],
  ]);
}
/** The frame that carries it all: rails in front of the battery and behind it, and bows over the wheels up to the springs. */
function frame(): BufferGeometry[] {
  const { y, z } = RAIL;
  return [
    ...[1, -1].flatMap((side) => {
      const top: Point = [AXLE, SPRING.y, side * SPRING.z];
      const back: Point = [-AXLE, SPRING.y, side * SPRING.z];
      return [
        bar([0.98, y, side * z], [1.98, y, side * z], 0.024),
        bar([-0.94, y, side * z], [-1.8, y, side * z], 0.024),
        // In front of the motor there is no bow, or it would hide it from close by.
        ...bow([1.08, y, side * z], [1.12, 0.62, side * 0.48], top),
        ...bow([1.62, y, side * z], [1.57, 0.62, side * 0.48], top),
        ...bow([-1.72, y, side * z], [-1.62, 0.62, side * 0.48], back),
        // The steering: a rod to each front wheel.
        bar([1.22, 0.36, side * 0.3], [1.27, 0.345, side * (TRACK - 0.145)], 0.011),
        bar([1.27, 0.345, side * (TRACK - 0.145)], [AXLE, 0.345, side * (TRACK - 0.145)], 0.014),
      ];
    }),
    ...[1.16, 1.54, 1.98, -1.55, -1.8].map((x) => bar([x, y, -z], [x, y, z], 0.02)),
    bar([MOTOR_AT, y - 0.008, -z], [MOTOR_AT, y - 0.008, z], 0.018), // the motor lies on it
    ...[AXLE, -AXLE].map((x) => bar([x, SPRING.y, -SPRING.z], [x, SPRING.y, SPRING.z], 0.018)),
    bar([1.22, 0.36, -0.32], [1.22, 0.36, 0.32], 0.022),
    ...[0.2, -0.2].map((side) => bar([1.22, 0.36, side], [1.16, y, side], 0.014)),
  ];
}
const bow = (...points: Point[]) => points.slice(1).map((to, i) => bar(points[i] as Point, to, 0.018));

/** What stands in the car: the floor with the battery and the frame, and the seats with the dashboard. */
export function inside(model: CarModel | null): { floor: Mesh; seats: Mesh } {
  if (!model) return simple();
  const look = new MeshLambertMaterial({ vertexColors: true });
  const whole = (...halves: BufferGeometry[]) => {
    const mesh = new Mesh(mergeGeometries(halves), look);
    for (const half of halves) half.dispose();
    mesh.castShadow = true;
    return mesh;
  };
  const both = (half: BufferGeometry) => [half.clone(), mirrored(half)];
  const seats = [-0.37, 0.37].flatMap((z) => both(model.seat).map((half) => half.translate(0, 0, z)));
  return { floor: whole(...both(model.floor)), seats: whole(...both(model.inside), ...seats, column()) };
}
/** From the steering wheel down to the front axle, and the screen. */
function column(): BufferGeometry {
  const shape = painted([
    [
      '#2f363c',
      [
        new RoundedBoxGeometry(0.02, 0.17, 0.3, 1, 0.008).rotateZ(-0.24).translate(0.59, 1.0, 0),
        bar([0.29, 0.93, -0.37], [0.76, 0.8, -0.37], 0.02),
        bar([0.76, 0.8, -0.37], [1.2, 0.37, -0.28], 0.014),
      ],
    ],
  ]);
  return shape.setIndex(Array.from({ length: shape.getAttribute('position').count }, (_, i) => i));
}
/** The road is darkest right under the car, where hardly any light of the sky gets in. This lies on the road. */
export function under(): Mesh {
  const [wide, high] = [256, 128];
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const pen = canvas.getContext('2d');
  const [long, across] = [5.4, 2.7];
  if (pen) {
    const spot = (x: number, z: number, halfX: number, halfZ: number, dark: number) => {
      pen.save();
      pen.translate((x / long + 0.5) * wide, (z / across + 0.5) * high);
      pen.scale((halfX / long) * wide, (halfZ / across) * high);
      const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let i = 0; i <= 8; i++) {
        const far = i / 8;
        soft.addColorStop(far, `rgba(8,10,14,${dark * (1 - far * far) ** 1.6})`);
      }
      pen.fillStyle = soft;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    };
    for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) spot(x, 0, 1.15, 1.18, 0.36);
    for (const [x, z] of WHEELS) spot(x, z, 0.36, 0.24, 0.85);
  }
  const map = new CanvasTexture(canvas);
  const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  const shade = new Mesh(new PlaneGeometry(long, across).rotateX(-Math.PI / 2).translate(0, 0.012, 0), material);
  shade.renderOrder = 0.5; // after the road, and before the see-through body
  return shade;
}
/** The same without the file from Blender. */
function simple(): { floor: Mesh; seats: Mesh } {
  const seat = (z: number) => [
    new RoundedBoxGeometry(0.52, 0.15, 0.5, 2, 0.06).rotateZ(0.14).translate(0, 0.46, z),
    new RoundedBoxGeometry(0.15, 0.64, 0.48, 2, 0.06).rotateZ(0.32).translate(-0.33, 0.78, z),
    new RoundedBoxGeometry(0.09, 0.17, 0.26, 2, 0.04).rotateZ(0.26).translate(-0.46, 1.18, z),
    ...[-0.17, 0.17].map((aside) => new BoxGeometry(0.42, 0.09, 0.03).translate(0, 0.37, z + aside)),
    ...[-0.07, 0.07].map((aside) => bar([-0.41, 1.02, z + aside], [-0.45, 1.16, z + aside], 0.009)),
  ];
  const modules = Array.from({ length: 14 }, (_, i) =>
    new BoxGeometry(0.235, 0.05, 0.56).translate(-0.8 + Math.floor(i / 2) * 0.27, 0.315, i % 2 ? 0.31 : -0.31),
  );
  const floor = new Mesh(
    painted([
      ['#4d5963', [new BoxGeometry(2, 0.12, 1.3).translate(0.02, 0.24, 0)]],
      ['#6b7780', frame()],
      ['#8b98a1', modules],
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  const seats = new Mesh(
    painted([
      [
        '#59646d',
        [
          ...seat(-0.37),
          ...seat(0.37),
          new RoundedBoxGeometry(0.48, 0.14, 1.2, 2, 0.05).rotateZ(0.12).translate(-0.86, 0.72, 0),
          new RoundedBoxGeometry(0.14, 0.46, 1.2, 2, 0.05).rotateZ(0.42).translate(-1.17, 0.94, 0),
          // Behind, the bench rests on the box with the electronics.
          ...[-0.54, 0.54].map((z) => bar([-0.64, 0.3, z], [-0.64, 0.68, z], 0.018)),
        ],
      ],
      [
        '#434d56',
        [
          plate(
            [
              [0.6, 0.82],
              [0.63, 0.89],
              [0.72, 0.925],
              [1.04, 0.925],
              [1, 0.82],
              [0.72, 0.76],
            ],
            1.68,
          ),
          new RoundedBoxGeometry(0.02, 0.17, 0.3, 1, 0.008).rotateZ(-0.24).translate(0.61, 0.97, 0),
          // From the steering wheel down to the front axle.
          bar([0.29, 0.93, -0.37], [0.76, 0.8, -0.37], 0.02),
          bar([0.76, 0.8, -0.37], [1.2, 0.37, -0.28], 0.014),
        ],
      ],
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  floor.castShadow = seats.castShadow = true;
  return { floor, seats };
}
