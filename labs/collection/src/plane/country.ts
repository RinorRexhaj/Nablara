import { Land, type LandModel, lawn, plants } from '@nablara/scene/land';
import { bumps, clouds, GroundMesh, Houses, LEAVES, scatter } from '@nablara/scene/pieces';
import {
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';

/** The land repeats after this many scene units. One unit is 300 m. */
const ROUND = 26;
const [COLUMNS, ROWS, BACK, DEEP] = [22, 40, -26, 41];
/** Houses and trees are drawn this many times too big, or nobody could see them from up here. */
const BIGGER = 2.6;
const CROPS = ['#7f9c55', '#93aa5f', '#bba963', '#a48d61', '#6d8a4a', '#8a9f59', '#c5b776', '#75914f'].map(
  (hex) => new Color(hex),
);
const HEDGE = new Color('#4c6538');
/** The light inside the cloud: in calm air, and during a stroke. */
const [DARK, FLASH] = [new Color('#3d454c'), new Color('#d5dcff')];

/** The same at both ends of a round, so that the pieces of land fit together. */
const again = (x: number, make: (x: number) => number) => {
  const at = (((x + ROUND / 2) % ROUND) + ROUND) % ROUND;
  return make(at) * (1 - at / ROUND) + make(at - ROUND) * (at / ROUND);
};
/** Flat under the plane, where the lightning is worked out, and hills behind. */
const height = (x: number, z: number) =>
  Math.max(0, Math.min(1, (-z - 7) / 12)) ** 1.4 * 1.7 * again(x, (at) => bumps(at / 4.3, z / 4, 7));
const river = (x: number) =>
  -4.7 + 1.1 * Math.sin((2 * Math.PI * x) / ROUND) + 0.5 * Math.sin((6 * Math.PI * x) / ROUND + 1);
const road = (x: number) => -1.7 + 0.45 * Math.sin((2 * Math.PI * x) / ROUND + 2);

/** With the land from Blender, the fields drawn here end at this row, just behind where that land comes out of the ground. */
const LAST = 18;
/** Trees and hills are this bright under the storm. */
const DAY = 0.62;
const JOINT = BACK + (LAST / ROWS) * DEEP;

/**
 * Fields, a river, villages, woods and the cloud above. All of it passes by while the plane flies. With `model`, hills and lakes
 * from Blender lie behind. Without it they are simple ones by code.
 */
export class Country extends Group {
  private readonly land: Land | null = null;
  private readonly puffs = new MeshLambertMaterial({ color: 0x8f989e });
  private readonly heaps: Group[] = [];

  constructor(base: number, model: LandModel | null) {
    super();
    // Next to the land from Blender, plain colours would look too smooth.
    const near = model ? [lawn(fields(LAST), 20 / ROUND), greens(model)] : [fields(0), woods()];
    const one = new Group().add(...near, villages());
    if (model) {
      // Its round is as long as that of the fields.
      this.land = new Land(model, { unit: 300, day: DAY });
      this.add(this.land);
    }
    const cloud = this.cloud(base);
    for (const k of [-1, 0, 1]) {
      const [land, storm] = k ? [one.clone(), cloud.clone()] : [one, cloud];
      land.position.x = storm.position.x = k * ROUND;
      this.heaps.push(storm);
      this.add(land, storm);
    }
    // What needs no copies: soft clouds on the way, and the grey ceiling.
    const drift = [-1, 0, 1].flatMap((k) =>
      Array.from({ length: 9 }, (_, i) => {
        const x = (i / 9 - 0.5 + k) * ROUND + scatter(i, 21);
        return [x, 2.6 + 1.3 * scatter(i, 23), -7 - 12 * scatter(i, 22), 2.6 + 2.2 * scatter(i, 24)] as const;
      }),
    );
    const ceiling = new Mesh(new PlaneGeometry(3 * ROUND, DEEP), this.puffs).rotateX(Math.PI / 2);
    ceiling.position.set(0, base + 0.62, BACK + DEEP / 2 - 10);
    this.add(clouds(drift, { top: '#c3cbd0', base: '#98a3ab', opacity: 0.8 }), ceiling);
  }

  /** Lights the cloud up from inside, 0 to 1. `under` is whether the viewer is below it: from above it would hide the plane. */
  glow(share: number, under: boolean): void {
    this.puffs.emissive.copy(DARK).lerp(FLASH, share);
    for (const heap of this.heaps) heap.visible = under;
  }

  /** For the view from the side, which has no perspective. */
  lie(flat: boolean): void {
    this.land?.lie(flat);
  }

  /** Moves it all back by so many units. */
  pass(units: number): void {
    this.position.x = -((((units + ROUND / 2) % ROUND) + ROUND) % ROUND) + ROUND / 2;
  }

  /** The dark underside of the storm: heaps that hang from a grey ceiling. */
  private cloud(base: number): Group {
    const [near, far] = [34, 70];
    const place = new Matrix4();
    const heaps = [near, far].map((count, part) => {
      const heap = new InstancedMesh(new IcosahedronGeometry(1, part ? 1 : 2), this.puffs, count);
      for (let i = 0; i < count; i++) {
        const [a, b, c] = [scatter(i, 31 + part), scatter(i, 33 + part), scatter(i, 35 + part)];
        const r = part ? 1.1 + 1.5 * a : 0.55 + 0.65 * a;
        const z = part ? -3.5 - 21 * b : 1.6 - 5 * b;
        const x = ((i + 0.7 * c) / count - 0.5) * ROUND * (part ? 5 : 2);
        const at = ((((x + ROUND / 2) % ROUND) + ROUND) % ROUND) - ROUND / 2;
        place.compose(
          new Vector3(at, base + 0.22 + 0.36 * r * scatter(i, 37 + part) + 0.18 * r, z),
          new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 6.3 * c),
          new Vector3(1.35 * r, 0.42 * r, r),
        );
        heap.setMatrixAt(i, place);
      }
      return heap;
    });
    return new Group().add(...heaps);
  }
}

function fields(first: number): ReturnType<GroundMesh['mesh']> {
  const ground = new GroundMesh();
  // Corners of the fields, a little out of line. The first column is the last one again.
  const corner = (i: number, j: number): [number, number, number] => {
    const n = ((i % COLUMNS) + COLUMNS) % COLUMNS;
    const x = (i / COLUMNS - 0.5) * ROUND + 0.55 * (scatter(n * 61 + j, 1) - 0.5);
    const z = BACK + (j / ROWS) * DEEP + 0.5 * (scatter(n * 61 + j, 2) - 0.5);
    return [x, height(x, z), z];
  };
  const between = (a: readonly number[], b: readonly number[], t: number) =>
    [0, 1, 2].map((k) => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t) as [number, number, number];
  for (let j = first; j < ROWS; j++)
    for (let i = 0; i < COLUMNS; i++) {
      // Some neighbours belong together, so that not all fields have one size.
      const joined = scatter(i * 7 + j * 131, 3) > 0.62 && i % COLUMNS ? i - 1 : i;
      const kind = Math.floor(scatter(joined * 7 + j * 131, 4) * CROPS.length);
      const color = CROPS[kind] as Color;
      const [a, b, c, d] = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
      const rows = 4;
      const across = scatter(joined + j * 17, 5) > 0.5;
      ground.sheet(
        rows + 1,
        2,
        (n, side) =>
          across
            ? between(between(a, b, n / rows), between(d, c, n / rows), side)
            : between(between(b, c, n / rows), between(a, d, n / rows), side),
        (n) => color.clone().multiplyScalar(0.94 + 0.12 * (n % 2) + 0.06 * scatter(joined + j * 9, 6)),
      );
    }
  /** A strip that follows the land from one end of the round to the other. */
  const strip = (middle: (x: number) => number, wide: number, color: Color, lift: number) =>
    ground.sheet(
      131,
      2,
      (i, side) => {
        const x = (i / 130 - 0.5) * ROUND;
        const z = middle(x) + (side ? wide : -wide) / 2;
        return [x, height(x, z) + lift, z];
      },
      () => color,
    );
  strip(river, 0.62, HEDGE, 0.006);
  strip(river, 0.46, new Color('#8ea3b0'), 0.012);
  strip(road, 0.085, new Color('#d3cfc4'), 0.014);
  // A road across, from the front to the hills.
  const cross = -6.4;
  const start = first ? JOINT : -12.2;
  ground.sheet(
    2,
    60,
    (i, j) => {
      const z = start + ((9.04 - start) * j) / 59;
      const x = cross + 0.5 * Math.sin(z * 0.55) + (i ? 0.045 : -0.045);
      return [x, height(x, z) + 0.016, z];
    },
    () => new Color('#d3cfc4'),
  );
  return ground.mesh();
}

/** Woods on the hills, hedges between fields and trees along the river: x, z and how large. */
function places(): [number, number, number][] {
  const places: [number, number, number][] = [];
  for (let w = 0; w < 12; w++) {
    const [x, z] = [(scatter(w, 11) - 0.5) * (ROUND - 3), -1 - 19 * scatter(w, 12)];
    if (Math.abs(z - river(x)) < 1 || Math.abs(z - road(x)) < 0.8) continue;
    for (let i = 0; i < 22; i++) {
      const [turn, out] = [6.3 * scatter(i + w * 40, 13), Math.sqrt(scatter(i + w * 40, 14))];
      places.push([x + 0.9 * out * Math.cos(turn), z + 0.45 * out * Math.sin(turn), 0.1 + 0.05 * scatter(i, 15)]);
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = (i / 70 - 0.5) * ROUND;
    places.push([x, river(x) + (i % 2 ? 0.4 : -0.4) + 0.1 * scatter(i, 16), 0.07 + 0.05 * scatter(i, 17)]);
    if (i % 3) places.push([x + 0.1, road(x) - 0.14, 0.05 + 0.03 * scatter(i, 18)]);
  }
  return places;
}

/** The same trees with leaves, as far as the fields reach. Nobody sees their stems from up here. */
function greens(model: LandModel): Group {
  const near = places().filter(([, z], i) => z > JOINT + 0.2 && scatter(i, 61) > 0.4);
  return plants(
    model,
    near.map(([x, z, r]) => [x, z, 2 * r]),
    () => 0,
    Number.POSITIVE_INFINITY,
    DAY,
  );
}

/** The same trees by code alone. */
function woods(): InstancedMesh {
  const all = places();
  const trees = new InstancedMesh(
    new OctahedronGeometry(1, 1),
    new MeshLambertMaterial({ flatShading: true }),
    all.length,
  );
  const [place, turn] = [new Matrix4(), new Quaternion()];
  for (const [i, [x, z, r]] of all.entries()) {
    trees.setMatrixAt(i, place.compose(new Vector3(x, height(x, z) + r * 0.7, z), turn, new Vector3(r, r * 0.95, r)));
    trees.setColorAt(i, LEAVES.clone().multiplyScalar(0.75 + 0.45 * scatter(i, 19)));
  }
  return trees;
}

function villages(): Group {
  const metres = 300 / BIGGER;
  const houses = [
    [-4.2, 30, 1],
    [7.4, 18, 2],
  ].flatMap(([middle = 0, count = 0, salt = 0]) =>
    Array.from({ length: count }, (_, i) => {
      const x = middle + (scatter(i, 41 + salt) - 0.5) * 2.3;
      const side = i % 2 ? 1 : -1;
      const z = road(x) + side * (0.17 + 0.2 * Math.floor(scatter(i, 43 + salt) * 3.4));
      return { x: x * metres, z: z * metres, turn: (side > 0 ? Math.PI : 0) + 0.5 * (scatter(i, 45 + salt) - 0.5) };
    }),
  );
  // From up here nobody sees their windows. The walls alone are one draw.
  const [walls] = new Houses(houses).children;
  const group = walls ? new Group().add(walls) : new Group();
  group.scale.setScalar(1 / metres);
  return group;
}
