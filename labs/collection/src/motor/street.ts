import {
  bumps,
  clouds,
  GRASS,
  GRASS_DARK,
  GroundMesh,
  Houses,
  PAINT,
  ridges,
  scatter,
  trees,
} from '@nablara/scene/pieces';
import {
  BoxGeometry,
  type Camera,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
} from 'three';
import { painted } from '../shared/shapes.ts';

/** The street repeats after this many metres. */
const ROUND = 72;
/** Across the road, m: the car drives on the near lane. */
export const [NEAR, MIDDLE, FAR] = [1.95, -1.65, -5.25];
/** Clouds on all sides. */
export const SKY = [
  [-34, 19, -50, 26],
  [8, 24, -56, 30],
  [44, 17, -40, 22],
  [-60, 20, 4, 26],
  [58, 22, 10, 26],
] as const;
const ROAD = new Color('#7b8084');
const KERB = new Color('#c9c8c2');
const WALK = new Color('#b9b5aa');

/** A simple street by code alone: two lanes, kerbs, trees and houses. All of it passes by while the car drives. */
export class Street extends Group {
  private readonly near = new Group();

  constructor() {
    super();
    for (const part of [ground(), things(), ...green().flatMap((some) => some.children), ...homes().children])
      this.near.add(thrice(part as Mesh, ROUND));
    const hills = ridges(
      [
        { out: 66, high: 12, color: new Color('#a4bfcb') },
        { out: 60, high: 8, color: new Color('#86a68c') },
      ],
      -1,
    );
    this.add(this.near, hills, clouds(SKY));
  }

  /** Moves the street back by so many metres. */
  pass(metres: number): void {
    this.near.position.x = -((((metres + ROUND / 2) % ROUND) + ROUND) % ROUND) + ROUND / 2;
  }

  /** Nothing here is worth leaving out. */
  look(_: Camera): void {}
}

/** The same thing three times along the road, each time a round farther, in one draw. */
export function thrice(one: Mesh | InstancedMesh, far: number): InstancedMesh {
  const many = (one as InstancedMesh).isInstancedMesh ? (one as InstancedMesh) : null;
  const each = many?.count ?? 1;
  const all = new InstancedMesh(one.geometry, one.material, each * 3);
  const [at, color] = [new Matrix4(), new Color()];
  for (const [k, round] of [-1, 0, 1].entries())
    for (let i = 0; i < each; i++) {
      if (many) many.getMatrixAt(i, at);
      else at.identity();
      all.setMatrixAt(k * each + i, at.premultiply(new Matrix4().makeTranslation(round * far, 0, 0)));
      if (!many?.instanceColor) continue;
      many.getColorAt(i, color);
      all.setColorAt(k * each + i, color);
    }
  all.receiveShadow = one.receiveShadow;
  all.frustumCulled = false;
  many?.dispose();
  return all;
}

function ground(): Mesh {
  const ground = new GroundMesh();
  const half = ROUND / 2;
  const strip = (from: number, to: number, y: number, color: (x: number, z: number) => Color, across = 37, deep = 2) =>
    ground.sheet(
      across,
      deep,
      (i, j) => [(i / (across - 1) - 0.5) * ROUND, y, from + ((to - from) * j) / (deep - 1)],
      (i, j) => color((i % (across - 1)) * 1.7, from + ((to - from) * j) / (deep - 1)),
    );
  const plain = (color: Color) => (x: number, z: number) => color.clone().multiplyScalar(0.97 + 0.06 * bumps(x, z, 3));
  const lawn = (x: number, z: number) => GRASS_DARK.clone().lerp(GRASS, 1.3 * bumps(x / 1.4, z / 2.1, 8));
  strip(FAR, NEAR, 0, plain(ROAD), 37, 7);
  for (const [z, side] of [
    [NEAR, 1],
    [FAR, -1],
  ] as const) {
    const at = (a: number, b: number) => [z + side * a, z + side * b].sort((p, q) => p - q) as [number, number];
    strip(...at(0, 0.16), 0.11, plain(KERB));
    // The upright side of the kerb.
    ground.sheet(
      2,
      2,
      (i, j) => [(0.5 - i) * ROUND * side, j ? 0 : 0.11, z],
      () => KERB.clone().multiplyScalar(0.8),
    );
    strip(...at(0.16, 1.9), 0.11, plain(WALK));
    strip(...at(1.9, side > 0 ? 16 : 30), 0.1, lawn, 61, side > 0 ? 8 : 14);
    // Joints between the slabs.
    for (let x = -half + 0.75; x < half; x += 1.5) {
      const [a, b] = at(0.16, 1.9);
      ground.box(x - 0.012, a, x + 0.012, b, WALK.clone().multiplyScalar(0.82), 0.114);
    }
  }
  // Lines on the road: dashes in the middle, and one line along each edge.
  for (let x = -half; x < half; x += 6) ground.box(x + 1.5, MIDDLE - 0.06, x + 4.5, MIDDLE + 0.06, PAINT, 0.006);
  for (const z of [NEAR - 0.3, FAR + 0.3]) ground.box(-half, z - 0.05, half, z + 0.05, PAINT, 0.006);
  // A path and a drive for each house.
  for (const { x, z } of HOMES) {
    ground.box(x - 1.1, z + 4, x + 0.3, FAR - 1.9, WALK, 0.112);
    ground.box(x + 5.2, z + 2, x + 8, FAR - 1.9, KERB, 0.112);
  }
  return ground.mesh();
}

const HOMES = Array.from({ length: 4 }, (_, i) => ({
  x: -28 + i * 18,
  z: -17.5 - 2 * scatter(i, 4),
  floors: i % 3 === 1 ? 1 : 2,
})) as {
  x: number;
  z: number;
  floors: 1 | 2;
}[];
function homes(): Houses {
  return new Houses(
    HOMES.map(({ x, z, floors }, i) => ({ x, z, floors, y: 0.1, turn: 0, size: 1.05 + 0.08 * (i % 2) })),
  );
}

/** Trees along the street, and in the gardens behind the houses. */
function green(): Group[] {
  const street = Array.from({ length: 6 }, (_, i) => [-30 + i * 12, FAR - 2.7, 5 + 1.4 * scatter(i, 5)] as const);
  const gardens = Array.from(
    { length: 16 },
    (_, i) => [(i / 16 - 0.5) * ROUND + 3 * scatter(i, 6), -26 - 9 * scatter(i, 7), 7 + 5 * scatter(i, 8)] as const,
  );
  return [trees(street, 0.1, undefined, true), trees(gardens, 0.1)];
}

/** Hedges, bushes, and lamps along the street. */
function things(): Mesh {
  const hedges = HOMES.flatMap(({ x }) => [
    new BoxGeometry(6.4, 0.9, 0.7).translate(x - 5, 0.55, FAR - 4.2),
    new BoxGeometry(4.6, 0.9, 0.7).translate(x + 2.8, 0.55, FAR - 4.2),
  ]);
  const bushes = HOMES.flatMap(({ x, z }, i) =>
    [-3.4, 2.3, 3.6].map((off, k) =>
      new SphereGeometry(0.6 + 0.3 * scatter(i * 3 + k, 9), 9, 7).scale(1.2, 0.9, 1).translate(x + off, 0.5, z + 5),
    ),
  );
  const lamps = [-24, 0, 24].flatMap((x) => [
    new CylinderGeometry(0.045, 0.07, 5.2, 8).translate(x, 2.6, FAR - 0.5),
    new CylinderGeometry(0.035, 0.035, 1.2, 6).rotateX(Math.PI / 2).translate(x, 5.15, FAR + 0.1),
    new BoxGeometry(0.18, 0.07, 0.5).translate(x, 5.13, FAR + 0.75),
  ]);
  const mesh = new Mesh(
    painted([
      ['#4d7233', hedges],
      ['#5b8340', bushes],
      ['#8b959b', lamps],
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  return mesh;
}
