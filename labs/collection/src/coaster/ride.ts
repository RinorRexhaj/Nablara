import { PAINT } from '@nablara/scene/pieces';
import { onTrack, type Track } from '@nablara/sim/loop';
import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plate } from '../shared/shapes.ts';

/** Everything here is in metres. Cars and rails are drawn this much bigger than they are. */
export const BIGGER = 1.35;
/** The ground lies this far under the lowest point of the loop. */
export const GROUND = -3;
const RAIL = new Color('#5f4a86');
const STEEL = new Color('#e9edef');
const UP = new Vector3(0, 1, 0);

type Point = [number, number, number];
/** A thin rod between two points. There are hundreds of them, so it has few sides and open ends. */
function rod(from: Point, to: Point, radius: number, sides = 5): BufferGeometry {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const way = b.clone().sub(a);
  return new CylinderGeometry(radius, radius, way.length(), sides, 1, true)
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** The lines of the track at a place: along it, square to it, and to its right. */
export function frame(track: Track, along: number, out = new Matrix4()): Matrix4 {
  const { at, way, up } = onTrack(track, along);
  const [a, u, p] = [way, up, at].map((v) => new Vector3().fromArray(v)) as [Vector3, Vector3, Vector3];
  return out.makeBasis(a, u, a.clone().cross(u)).setPosition(p);
}

/** Two rails on a thick pipe, ties, and legs that stand on feet. `lay` builds them anew for another track. */
export class Steel extends Group {
  private readonly pipes = new Mesh(new BufferGeometry(), new MeshLambertMaterial({ color: RAIL }));
  private readonly ties: InstancedMesh;
  private readonly legs: InstancedMesh;
  private readonly feet: InstancedMesh;

  constructor() {
    super();
    const steel = new MeshLambertMaterial({ color: STEEL });
    const tie = [
      rod([0, -0.05, -0.62], [0, -0.62, 0], 0.085, 4),
      rod([0, -0.05, 0.62], [0, -0.62, 0], 0.085, 4),
      rod([0, -0.05, -0.62], [0, -0.05, 0.62], 0.07, 4),
    ];
    this.ties = new InstancedMesh(mergeGeometries(tie), new MeshLambertMaterial({ color: RAIL }), 420);
    this.legs = new InstancedMesh(new CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0), steel, 220);
    this.feet = new InstancedMesh(new BoxGeometry(1.6, 0.6, 1.6), new MeshLambertMaterial({ color: 0xb9bdbf }), 220);
    for (const shape of tie) shape.dispose();
    for (const part of [this.pipes, this.ties, this.legs, this.feet]) {
      part.castShadow = part.receiveShadow = true;
      part.frustumCulled = false;
      if (part instanceof InstancedMesh) part.instanceMatrix.setUsage(DynamicDrawUsage);
    }
    this.add(this.pipes, this.ties, this.legs, this.feet);
  }

  lay(track: Track): void {
    const n = Math.round(track.long / 1.5);
    const frames = Array.from({ length: n }, (_, i) => frame(track, (i / n) * track.long));
    this.pipes.geometry.dispose();
    this.pipes.geometry = pipes(frames);
    for (const [i, place] of frames.entries()) this.ties.setMatrixAt(i, place);
    this.ties.count = n;

    let legs = 0;
    const [from, to, way] = [new Vector3(), new Vector3(), new Vector3()];
    const place = new Matrix4();
    const leg = (a: Vector3, b: Vector3, radius: number, foot = true) => {
      if (legs >= 219) return;
      way.subVectors(b, a);
      const turn = new Quaternion().setFromUnitVectors(UP, way.clone().normalize());
      this.legs.setMatrixAt(legs, place.compose(a, turn, new Vector3(radius, way.length(), radius)));
      const size = foot ? 1 : 0.001;
      this.feet.setMatrixAt(legs, place.compose(b, new Quaternion(), new Vector3(size, size, size)));
      legs++;
    };
    /** Whether the track itself runs through a leg here. */
    const blocked = (a: Vector3, b: Vector3) =>
      frames.some((other) => {
        to.setFromMatrixPosition(other);
        const down = (a.y - to.y) / (a.y - b.y);
        if (down < 0.12 || down > 1) return false;
        way.lerpVectors(a, b, down);
        return Math.hypot(way.x - to.x, way.z - to.z) < 2.6;
      });
    const every = Math.max(9, track.long / 60);
    for (let along = every / 2; along < track.long; along += every) {
      if (along > track.from - 2 && along < track.to + 2) continue;
      const here = frame(track, along);
      const e = here.elements;
      const [x, y, z] = [e[12], e[13], e[14]] as [number, number, number];
      if (y - GROUND < 0.9) continue;
      from.set(x - (e[4] as number) * 0.75, y - (e[5] as number) * 0.75, z - (e[6] as number) * 0.75);
      const down = new Vector3(from.x, GROUND, from.z);
      const tall = y - GROUND;
      if (tall < 11) {
        if (!blocked(from, down)) leg(from.clone(), down, 0.24);
        continue;
      }
      // High up, two legs that spread to the sides.
      for (const s of [-1, 1]) {
        const foot = down
          .clone()
          .add(new Vector3((e[8] as number) * s, 0, (e[10] as number) * s).multiplyScalar(0.13 * tall));
        if (!blocked(from, foot)) leg(from.clone(), foot, 0.27);
      }
    }
    // Four legs hold the loop: two at its top, and one at each side.
    const top = topOf(track);
    for (const [at, lean] of [
      [top - (track.to - track.from) * 0.17, -1],
      [top + (track.to - track.from) * 0.17, 1],
    ] as const) {
      const here = frame(track, at);
      from.setFromMatrixPosition(here).addScaledVector(new Vector3().setFromMatrixColumn(here, 1), -0.7);
      for (const side of [-1, 1]) leg(from.clone(), new Vector3(from.x + lean * 5.5, GROUND, from.z + side * 6.5), 0.3);
    }
    this.legs.count = this.feet.count = legs;
    for (const part of [this.ties, this.legs, this.feet]) part.instanceMatrix.needsUpdate = true;
  }
}

/** Where the loop is highest. */
function topOf(track: Track): number {
  let best = track.from;
  for (let along = track.from; along < track.to; along += track.gap * 4)
    if ((onTrack(track, along).at[1] ?? 0) > (onTrack(track, best).at[1] ?? 0)) best = along;
  return best;
}

/** Two rails and the pipe under them, as rings of points from one frame to the next. */
function pipes(frames: readonly Matrix4[]): BufferGeometry {
  const at: number[] = [];
  const out: number[] = [];
  const faces: number[] = [];
  const [point, way] = [new Vector3(), new Vector3()];
  const n = frames.length;
  for (const [y, z, radius, sides] of [
    [0, -0.62, 0.12, 5],
    [0, 0.62, 0.12, 5],
    [-0.62, 0, 0.26, 6],
  ] as const) {
    const first = at.length / 3;
    for (const [i, frame] of frames.entries())
      for (let k = 0; k < sides; k++) {
        const turn = (k / sides) * 2 * Math.PI;
        way.set(0, Math.cos(turn), Math.sin(turn));
        point.set(0, y, z).addScaledVector(way, radius).applyMatrix4(frame);
        at.push(...point.toArray());
        out.push(...way.transformDirection(frame).toArray());
        const [a, b] = [first + i * sides, first + ((i + 1) % n) * sides];
        const next = (k + 1) % sides;
        faces.push(a + k, a + next, b + k, b + k, a + next, b + next);
      }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(out, 3));
  geometry.setIndex(faces);
  return geometry;
}

const painted = (all: readonly (readonly [string, readonly BufferGeometry[]])[]): BufferGeometry => {
  const shapes = all.flatMap(([hex, shapes]) => {
    const { r, g, b } = new Color(hex);
    return shapes.map((shape) => {
      const plain = shape.index ? shape.toNonIndexed() : shape;
      const count = plain.getAttribute('position').count;
      const paint = Array.from({ length: count }, () => [r, g, b]).flat();
      plain.deleteAttribute('uv');
      return plain.setAttribute('color', new Float32BufferAttribute(paint, 3));
    });
  });
  const joined = mergeGeometries(shapes);
  for (const shape of shapes) shape.dispose();
  return joined;
};

/** One car with four riders, on the track at 0, 0 and looking along x. The first one has a nose. */
function car(first: boolean): BufferGeometry {
  const side: [number, number][] = [
    [-1.2, 0.12],
    [1.12, 0.12],
    [1.24, 0.3],
    [1.16, 0.72],
    [0.55, 0.62],
    [-0.5, 0.62],
    [-1.05, 0.78],
    [-1.26, 0.7],
  ];
  const nose: [number, number][] = [
    [1.05, 0.12],
    [1.55, 0.14],
    [1.86, 0.3],
    [1.55, 0.6],
    [1.05, 0.86],
  ];
  const seat = (x: number, z: number) => [
    new BoxGeometry(0.14, 0.86, 0.46).rotateZ(0.12).translate(x - 0.27, 1, z),
    new BoxGeometry(0.42, 0.14, 0.46).translate(x, 0.6, z),
  ];
  const seats = [-0.45, 0.55].flatMap((x) => [-0.3, 0.3].map((z) => [x, z] as const));
  const bar = (x: number, z: number) =>
    [-0.13, 0.13].map((s) => rod([x + 0.2, 0.78, z + s], [x - 0.2, 1.42, z + s * 0.95], 0.045));
  const shirts = ['#c9b25a', '#dfe5e8', '#7f93a6', '#8f7a68'];
  const skins = ['#8d5a3c', '#e0ac85', '#c58a62', '#d79b73'];
  return painted([
    ['#f4f6f4', [plate(side, 1.28), ...(first ? [plate(nose, 1.12)] : [])]],
    ['#5f4a86', [new BoxGeometry(2.36, 0.13, 1.32).translate(0, 0.4, 0)]],
    [
      '#2f3843',
      [
        ...seats.flatMap(([x, z]) => seat(x, z)),
        ...[-0.8, 0.8].flatMap((x) =>
          [-0.62, 0.62].flatMap((z) => [
            new CylinderGeometry(0.17, 0.17, 0.16, 9).rotateX(Math.PI / 2).translate(x, 0.13, z),
            new CylinderGeometry(0.13, 0.13, 0.16, 7).rotateX(Math.PI / 2).translate(x, -0.24, z),
          ]),
        ),
      ],
    ],
    ['#e0b33a', seats.flatMap(([x, z]) => bar(x, z))],
    ...seats.flatMap(([x, z], i) => [
      [
        shirts[i] as string,
        [
          new CapsuleGeometry(0.15, 0.34, 2, 8).scale(0.85, 1, 1.1).translate(x - 0.07, 0.98, z),
          rod([x - 0.06, 1.2, z - 0.17], [x + 0.22, 1.02, z - 0.13], 0.05),
          rod([x - 0.06, 1.2, z + 0.17], [x + 0.22, 1.02, z + 0.13], 0.05),
        ],
      ] as const,
      [
        skins[i] as string,
        [new SphereGeometry(0.115, 8, 6).scale(1, 1.15, 0.95).translate(x - 0.06, 1.46, z)],
      ] as const,
      [
        ['#1b1512', '#8a6236', '#3a281c', '#17120f'][i] as string,
        [new SphereGeometry(0.125, 8, 4, 0, 7, 0, 1.75).rotateZ(0.45).translate(x - 0.075, 1.49, z)],
      ] as const,
    ]),
  ]);
}

/** The train. Its cars are apart from each other along the track, so each looks its own way. */
export class Train extends Group {
  private readonly cars: Mesh[];
  constructor(count: number) {
    super();
    const paint = new MeshLambertMaterial({ vertexColors: true });
    const [head, other] = [car(true), car(false)];
    this.cars = Array.from({ length: count }, (_, i) => {
      const mesh = new Mesh(i === count - 1 ? head : other, paint);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      return mesh;
    });
    this.add(...this.cars);
  }
  /** Puts the middle car at this place along the track. `fall` moves all of them away from it. */
  put(track: Track, along: number, fall: Vector3 | null): void {
    const size = new Matrix4().makeScale(BIGGER, BIGGER, BIGGER);
    for (const [i, mesh] of this.cars.entries()) {
      const back = ((this.cars.length - 1) / 2 - i) * 2.75 * BIGGER;
      frame(track, along - back, mesh.matrix).multiply(size);
      const e = mesh.matrix.elements;
      if (fall) {
        e[12] = (e[12] as number) + fall.x;
        e[13] = Math.max(GROUND + 0.6, (e[13] as number) + fall.y);
      }
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
}

/** A platform beside the level track at the back, with a roof on posts. Its middle is 0, 0, and the track runs along x. */
export function station(): Mesh {
  const [half, high] = [11, 4.4];
  const posts = [-1, -0.33, 0.33, 1].flatMap((s) =>
    [-5.6, 2.6].map((z) => new BoxGeometry(0.3, high + 3.2, 0.3).translate(s * (half - 1), (high - 3.2) / 2 + 0.3, z)),
  );
  const roof = plate(
    [
      [-6.6, high],
      [-1.5, high + 1.7],
      [3.6, high],
      [3.6, high + 0.3],
      [-1.5, high + 2.05],
      [-6.6, high + 0.3],
    ],
    2 * half + 1.6,
  ).rotateY(-Math.PI / 2);
  const mesh = new Mesh(
    painted([
      ['#c9ccc8', [new BoxGeometry(2 * half, 3.4, 4).translate(0, -1.3, -4)]],
      [`#${PAINT.getHexString()}`, posts],
      ['#5f4a86', [roof]],
      [
        '#8c97a1',
        [
          new BoxGeometry(2 * half, 0.1, 0.1).translate(0, 1.4, -5.9),
          new BoxGeometry(2 * half, 0.1, 0.1).translate(0, 0.9, -5.9),
        ],
      ],
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Another ride, far away: a big wheel with cabins that stay upright. In scene units. */
export class BigWheel extends Group {
  private readonly ring: Mesh;
  private readonly cabins: InstancedMesh;

  constructor() {
    super();
    const [r, n] = [2.5, 14];
    const white = new MeshLambertMaterial({ color: STEEL });
    const spokes = Array.from({ length: n }, (_, i) => {
      const turn = (2 * Math.PI * i) / n;
      return rod([0, 0, 0], [r * Math.cos(turn), r * Math.sin(turn), 0], 0.018);
    });
    const parts = [new TorusGeometry(r, 0.045, 6, 56), ...spokes].map((shape) => shape.toNonIndexed());
    this.ring = new Mesh(mergeGeometries(parts), white);
    const legs = [-1, 1].flatMap((side) => [
      rod([0, 0, side * 0.2], [-1.1, -2.95, side * 0.6], 0.05),
      rod([0, 0, side * 0.2], [1.1, -2.95, side * 0.6], 0.05),
    ]);
    const stand = new Mesh(mergeGeometries(legs), white);
    for (const shape of [...parts, ...spokes, ...legs]) shape.dispose();
    this.cabins = new InstancedMesh(new CapsuleGeometry(0.13, 0.1, 3, 8), new MeshLambertMaterial(), n);
    this.cabins.frustumCulled = false;
    const tones = ['#c9b25a', '#5f4a86', '#dfe5e8', '#7f93a6'].map((hex) => new Color(hex));
    for (let i = 0; i < n; i++) this.cabins.setColorAt(i, tones[i % 4] as Color);
    this.add(this.ring, stand, this.cabins);
  }

  turn(angle: number): void {
    this.ring.rotation.z = angle;
    const place = new Matrix4();
    for (let i = 0; i < this.cabins.count; i++) {
      const turn = angle + (2 * Math.PI * i) / this.cabins.count;
      this.cabins.setMatrixAt(i, place.makeTranslation(2.5 * Math.cos(turn), 2.5 * Math.sin(turn) - 0.16, 0));
    }
    this.cabins.instanceMatrix.needsUpdate = true;
  }
}
