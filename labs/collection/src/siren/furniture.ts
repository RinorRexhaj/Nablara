import { type Point, scatter, solid } from '@nablara/scene/pieces';
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * What stands in a town street: benches, bins, bicycles, a bus shelter, tables of a café, tubs with plants and a fountain. All of it is
 * drawn here in metres, as large as it really is. None of it has words, signs or makes on it.
 */

const IRON = '#2c323b';
const STEEL = '#7c848f';
const WOOD = '#86603f';
const STONE = '#6d6f76';

/** A thin bar from one place to another. Its ends are open, as nobody sees them. */
function rod(from: Point, to: Point, radius: number): BufferGeometry {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const along = b.clone().sub(a);
  const shape = new CylinderGeometry(radius, radius, along.length(), radius > 0.01 ? 6 : 3, 1, true);
  const middle = a.add(b).divideScalar(2);
  return shape
    .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize()))
    .translate(middle.x, middle.y, middle.z);
}

/** Where something stands, and how it is turned. */
export type Spot = readonly [x: number, z: number, turn?: number];

export class Furniture {
  private readonly painted = new Map<string, BufferGeometry[]>();
  private readonly shining = new Map<string, BufferGeometry[]>();
  private readonly glass: BufferGeometry[] = [];
  /** Where a tree or a bush stands: x, z, its foot and its height. */
  readonly greens: [x: number, z: number, foot: number, tall: number][] = [];

  private at([x, z, turn = 0]: Spot, shapes: readonly (readonly [string, BufferGeometry])[], to = this.painted): void {
    for (const [color, shape] of shapes) {
      shape.rotateY(turn).translate(x, 0, z);
      const list = to.get(color);
      if (list) list.push(shape);
      else to.set(color, [shape]);
    }
  }

  bench(spot: Spot): void {
    const parts: [string, BufferGeometry][] = [];
    for (let i = 0; i < 4; i++)
      parts.push([WOOD, new BoxGeometry(1.8, 0.035, 0.09).translate(0, 0.45, 0.19 - i * 0.115)]);
    for (let i = 0; i < 3; i++)
      parts.push([
        WOOD,
        new BoxGeometry(1.8, 0.09, 0.03).rotateX(-0.2).translate(0, 0.58 + i * 0.125, -0.24 - i * 0.026),
      ]);
    for (const x of [-0.72, 0.72]) {
      const way: Point[] = [
        [x, 0, 0.24],
        [x, 0.42, 0.2],
        [x, 0.42, -0.2],
        [x, 0.86, -0.32],
      ];
      for (let i = 1; i < way.length; i++) parts.push([IRON, rod(way[i - 1] as Point, way[i] as Point, 0.022)]);
      parts.push([IRON, rod([x, 0, -0.3], [x, 0.42, -0.2], 0.022)]);
      // An arm to lean on.
      parts.push(
        [IRON, rod([x, 0.64, 0.2], [x, 0.66, -0.27], 0.02)],
        [IRON, rod([x, 0.42, 0.2], [x, 0.64, 0.2], 0.016)],
      );
    }
    this.at(spot, parts);
  }

  bin(spot: Spot): void {
    const parts: [string, BufferGeometry][] = [
      ['#35503f', new CylinderGeometry(0.24, 0.2, 0.72, 14).translate(0, 0.46, 0)],
      [IRON, new CylinderGeometry(0.17, 0.2, 0.1, 12).translate(0, 0.05, 0)],
      [STEEL, new TorusGeometry(0.235, 0.018, 5, 14).rotateX(Math.PI / 2).translate(0, 0.83, 0)],
      [IRON, new SphereGeometry(0.27, 14, 4, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, 1, 0)],
    ];
    for (let i = 0; i < 4; i++) {
      const [c, s] = [Math.cos((i * Math.PI) / 2), Math.sin((i * Math.PI) / 2)];
      parts.push([IRON, rod([0.22 * c, 0.8, 0.22 * s], [0.25 * c, 1, 0.25 * s], 0.012)]);
    }
    this.at(spot, parts);
  }

  bollard(spot: Spot): void {
    this.at(spot, [
      [IRON, new CylinderGeometry(0.055, 0.07, 0.86, 8).translate(0, 0.43, 0)],
      [STEEL, new CylinderGeometry(0.062, 0.062, 0.05, 8).translate(0, 0.72, 0)],
      [IRON, new SphereGeometry(0.066, 8, 4).translate(0, 0.88, 0)],
    ]);
  }

  /** A stand of bent steel, and a bicycle that leans on it. */
  bicycle(spot: Spot, paint: string): void {
    const parts: [string, BufferGeometry][] = [
      [STEEL, rod([-0.35, 0, 0.1], [-0.35, 0.72, 0.1], 0.024)],
      [STEEL, rod([0.35, 0, 0.1], [0.35, 0.72, 0.1], 0.024)],
      [STEEL, rod([-0.36, 0.74, 0.1], [0.36, 0.74, 0.1], 0.024)],
    ];
    const lean = (shape: BufferGeometry) => shape.rotateX(0.07);
    const bar = (color: string, a: Point, b: Point, r = 0.016) => parts.push([color, lean(rod(a, b, r))]);
    for (const x of [-0.52, 0.52]) {
      parts.push(['#15171b', lean(new TorusGeometry(0.33, 0.02, 5, 20).translate(x, 0.35, 0))]);
      parts.push([STEEL, lean(new TorusGeometry(0.305, 0.009, 4, 20).translate(x, 0.35, 0))]);
      for (let k = 0; k < 4; k++) {
        const [c, s] = [0.3 * Math.cos((k * Math.PI) / 4 + 0.2), 0.3 * Math.sin((k * Math.PI) / 4 + 0.2)];
        bar(STEEL, [x - c, 0.35 - s, 0], [x + c, 0.35 + s, 0], 0.004);
      }
      // Mudguards.
      parts.push([paint, lean(new TorusGeometry(0.375, 0.016, 4, 9, 1.9).rotateZ(0.6).translate(x, 0.35, 0))]);
    }
    const [crank, seat, head]: Point[] = [
      [-0.06, 0.32, 0],
      [-0.2, 0.82, 0],
      [0.36, 0.84, 0],
    ];
    for (const [a, b] of [
      [crank, seat],
      [crank, head],
      [seat, head],
      [[-0.52, 0.35, 0], crank],
      [[-0.52, 0.35, 0], seat],
      [[0.52, 0.35, 0], head],
    ] as [Point, Point][])
      bar(paint, a, b);
    bar(STEEL, seat as Point, [-0.23, 0.93, 0]);
    parts.push(['#15171b', lean(new SphereGeometry(0.11, 8, 5).scale(1.25, 0.35, 0.75).translate(-0.24, 0.95, 0))]);
    bar(STEEL, head as Point, [0.33, 1, 0]);
    bar(STEEL, [0.33, 1, -0.24], [0.33, 1, 0.24], 0.012);
    for (const z of [-0.26, 0.26]) bar('#15171b', [0.33, 1, z], [0.24, 1, z * 1.1], 0.018);
    parts.push([
      STEEL,
      lean(new CylinderGeometry(0.09, 0.09, 0.012, 12).rotateX(Math.PI / 2).translate(-0.06, 0.32, 0.03)),
    ]);
    this.at(spot, parts);
  }

  /** A bus shelter of glass, open to the street at +z, with a bench, a lit picture at one end and a pole with an empty sign. */
  shelter(spot: Spot): void {
    const parts: [string, BufferGeometry][] = [
      [IRON, new BoxGeometry(4.3, 0.09, 1.7).translate(0, 2.42, 0)],
      [STEEL, new BoxGeometry(4.34, 0.05, 1.74).translate(0, 2.48, 0)],
      [WOOD, new BoxGeometry(2.6, 0.04, 0.36).translate(-0.3, 0.46, -0.4)],
      [IRON, new BoxGeometry(1.36, 2.1, 0.16).rotateY(Math.PI / 2).translate(2.02, 1.2, -0.05)],
      [IRON, new CylinderGeometry(0.035, 0.035, 2.9, 8).translate(-2.9, 1.45, 0.5)],
      [
        '#d9b24a',
        new CylinderGeometry(0.27, 0.27, 0.035, 18)
          .rotateX(Math.PI / 2)
          .rotateY(0.5)
          .translate(-2.9, 2.7, 0.5),
      ],
      [
        '#4d7a55',
        new CylinderGeometry(0.2, 0.2, 0.04, 18)
          .rotateX(Math.PI / 2)
          .rotateY(0.5)
          .translate(-2.9, 2.7, 0.5),
      ],
    ];
    for (const x of [-2.05, -0.7, 0.7, 2.05])
      parts.push([IRON, new BoxGeometry(0.06, 2.4, 0.06).translate(x, 1.2, -0.72)]);
    for (const x of [-2.05]) parts.push([IRON, new BoxGeometry(0.06, 2.4, 0.06).translate(x, 1.2, 0.5)]);
    for (const x of [-1.4, 0.8]) parts.push([IRON, new BoxGeometry(0.05, 0.45, 0.3).translate(x, 0.22, -0.4)]);
    this.at(spot, parts);
    // The lit end shows a sunset over hills, on both of its sides, and a lamp shines under the roof.
    const lit: [string, BufferGeometry][] = [['#fff0cf', new BoxGeometry(3.4, 0.03, 0.12).translate(-0.3, 2.35, -0.1)]];
    for (const side of [-1, 1]) {
      const sheet = (color: string, w: number, h: number, y: number, far: number) =>
        lit.push([
          color,
          new PlaneGeometry(w, h)
            .rotateY((side * Math.PI) / 2)
            .translate(2.02 + side * (0.083 + far * 0.002), y, -0.05),
        ]);
      sheet('#f0b878', 1.2, 1.9, 1.2, 0);
      sheet('#e88f5e', 1.2, 0.75, 0.63, 1);
      sheet('#8a5468', 1.2, 0.5, 0.5, 2);
      sheet('#46486b', 1.2, 0.28, 0.39, 3);
      lit.push([
        '#fff2c8',
        new CylinderGeometry(0.17, 0.17, 0.004, 18).rotateZ(Math.PI / 2).translate(2.02 + side * 0.09, 1.35, 0.1),
      ]);
    }
    this.at(spot, lit, this.shining);
    const [x, z, turn = 0] = spot;
    for (const pane of [
      new BoxGeometry(4.1, 1.9, 0.02).translate(0, 1.3, -0.72),
      new BoxGeometry(0.02, 1.9, 1.15).translate(-2.05, 1.3, -0.12),
    ])
      this.glass.push(pane.rotateY(turn).translate(x, 0, z));
  }

  /** A round table with two chairs. */
  table(spot: Spot): void {
    const parts: [string, BufferGeometry][] = [
      [STEEL, new CylinderGeometry(0.36, 0.36, 0.03, 18).translate(0, 0.73, 0)],
      [IRON, new CylinderGeometry(0.03, 0.03, 0.72, 8).translate(0, 0.36, 0)],
      [IRON, new CylinderGeometry(0.05, 0.25, 0.05, 12).translate(0, 0.025, 0)],
    ];
    for (const side of [-1, 1]) {
      const x = side * 0.72;
      parts.push([WOOD, new BoxGeometry(0.4, 0.03, 0.4).translate(x, 0.45, 0)]);
      for (const [dx, dz] of [
        [-0.17, -0.17],
        [-0.17, 0.17],
        [0.17, -0.17],
        [0.17, 0.17],
      ] as const) {
        const back = Math.sign(dx) === side;
        parts.push([
          IRON,
          rod([x + dx * 1.1, 0, dz * 1.1], [x + dx * (back ? 1.15 : 1), back ? 0.86 : 0.45, dz], 0.012),
        ]);
      }
      for (const y of [0.66, 0.8])
        parts.push([WOOD, new BoxGeometry(0.025, 0.07, 0.38).translate(x + side * 0.195, y, 0)]);
    }
    this.at(spot, parts);
  }

  /** A round tub of stone with a bush and flowers in it. */
  tub(spot: Spot, size = 1): void {
    const [x, z] = spot;
    const parts: [string, BufferGeometry][] = [
      [
        STONE,
        new LatheGeometry(
          [
            [0.5, 0],
            [0.68, 0.06],
            [0.74, 0.46],
            [0.79, 0.48],
            [0.79, 0.56],
            [0.68, 0.56],
            [0.66, 0.48],
          ].map(([r, y]) => new Vector2((r as number) * size, y as number)),
          18,
        ),
      ],
      ['#1f3320', new CylinderGeometry(0.68 * size, 0.68 * size, 0.02, 16).translate(0, 0.49, 0)],
    ];
    for (let i = 0; i < 9; i++) {
      const turn = (i / 9) * 2 * Math.PI;
      const r = 0.52 * size;
      parts.push([
        ['#8e4a5c', '#a98a3e', '#6f5a8c'][i % 3] as string,
        new SphereGeometry(0.075, 5, 2).translate(r * Math.cos(turn), 0.58 + 0.04 * scatter(i, 81), r * Math.sin(turn)),
      ]);
    }
    this.at(spot, parts);
    this.greens.push([x, z, 0.5, 0.95 * size]);
  }

  /** A long bed with a low edge of stone, full of bushes and flowers. */
  bed(spot: Spot, long: number): void {
    const [x, z, turn = 0] = spot;
    const parts: [string, BufferGeometry][] = [
      [STONE, new BoxGeometry(long, 0.34, 0.16).translate(0, 0.17, 0.72)],
      [STONE, new BoxGeometry(long, 0.34, 0.16).translate(0, 0.17, -0.72)],
      [STONE, new BoxGeometry(0.16, 0.34, 1.6).translate(long / 2, 0.17, 0)],
      [STONE, new BoxGeometry(0.16, 0.34, 1.6).translate(-long / 2, 0.17, 0)],
      ['#1f3320', new BoxGeometry(long - 0.1, 0.24, 1.3).translate(0, 0.16, 0)],
    ];
    const many = Math.round(long / 0.28);
    for (let i = 0; i < many; i++)
      parts.push([
        ['#8e4a5c', '#a98a3e', '#6f5a8c'][Math.floor(i / 4) % 3] as string,
        new SphereGeometry(0.085, 5, 2).translate(
          (i / (many - 1) - 0.5) * (long - 0.5),
          0.34 + 0.05 * scatter(i, 82),
          0.5 + 0.09 * scatter(i, 83),
        ),
      ]);
    this.at(spot, parts);
    for (let i = 0; i < Math.round(long / 1.1); i++) {
      const at = (i + 0.5) * 1.1 - long / 2;
      this.greens.push([x + at * Math.cos(turn), z - at * Math.sin(turn), 0.26, 0.85 + 0.5 * scatter(i + long, 84)]);
    }
  }

  /** A tree in the pavement: an iron grid round its foot, and a guard round its stem. */
  tree(spot: Spot, tall: number): void {
    const [x, z] = spot;
    const parts: [string, BufferGeometry][] = [
      ['#191b1f', new BoxGeometry(1.3, 0.012, 1.3).translate(0, 0.004, 0)],
      [STEEL, new TorusGeometry(0.3, 0.012, 4, 14).rotateX(Math.PI / 2).translate(0, 1.5, 0)],
    ];
    for (let i = -3; i <= 3; i++)
      if (i) parts.push([IRON, new BoxGeometry(1.26, 0.02, 0.06).translate(0, 0.008, i * 0.18)]);
    for (let i = 0; i < 8; i++) {
      const [c, s] = [0.3 * Math.cos((i * Math.PI) / 4), 0.3 * Math.sin((i * Math.PI) / 4)];
      parts.push([IRON, rod([c, 0, s], [c, 1.5, s], 0.012)]);
    }
    // A dark heart in the crown. Without it one looks through the leaves, and from above there are only thin stars.
    const heart = new IcosahedronGeometry(0.25 * tall, 1);
    const at = heart.getAttribute('position');
    for (let k = 0; k < at.count; k++) {
      const n = Math.round(at.getX(k) * 9) + 7 * Math.round(at.getY(k) * 9) + 31 * Math.round(at.getZ(k) * 9);
      const out = 0.75 + 0.45 * scatter(n + 500, 86);
      at.setXYZ(k, at.getX(k) * out, at.getY(k) * out * 0.42, at.getZ(k) * out);
    }
    heart.computeVertexNormals();
    parts.push(['#3c6a38', heart.translate(0, 0.66 * tall, 0)]);
    this.at(spot, parts);
    this.greens.push([x, z, 0, tall]);
  }

  /** A grey box for the wires under the street, and a hydrant beside it. */
  boxes(spot: Spot): void {
    this.at(spot, [
      ['#59655f', new BoxGeometry(1.1, 1.2, 0.4).translate(0, 0.64, 0)],
      ['#4a544f', new BoxGeometry(1.16, 0.05, 0.46).translate(0, 1.26, 0)],
      [STONE, new BoxGeometry(1.14, 0.08, 0.44).translate(0, 0.04, 0)],
      ['#39423e', new BoxGeometry(0.015, 1.1, 0.01).translate(0, 0.64, 0.202)],
      ['#8c2f28', new CylinderGeometry(0.1, 0.12, 0.62, 10).translate(1, 0.31, 0)],
      ['#8c2f28', new SphereGeometry(0.11, 10, 5).translate(1, 0.64, 0)],
      [STEEL, new CylinderGeometry(0.05, 0.05, 0.34, 8).rotateX(Math.PI / 2).translate(1, 0.46, 0)],
    ]);
  }

  /** A fountain that is switched off for the night: a wide basin with still water, and a bowl on a foot. */
  fountain(spot: Spot): void {
    const turned = (points: readonly (readonly [number, number])[], around = 28) =>
      new LatheGeometry(
        points.map(([r, y]) => new Vector2(r, y)),
        around,
      );
    this.at(spot, [
      [
        STONE,
        turned([
          [2.1, 0],
          [2.1, 0.12],
          [1.9, 0.14],
          [1.85, 0.44],
          [1.95, 0.48],
          [1.95, 0.55],
          [1.62, 0.55],
          [1.6, 0.3],
        ]),
      ],
      [
        STONE,
        turned(
          [
            [0.42, 0.2],
            [0.42, 0.34],
            [0.2, 0.42],
            [0.15, 0.8],
            [0.24, 0.92],
            [0.78, 1.1],
            [0.82, 1.16],
            [0.74, 1.15],
            [0.2, 1.02],
          ],
          20,
        ),
      ],
      [
        STONE,
        turned(
          [
            [0.1, 1],
            [0.08, 1.25],
            [0.15, 1.32],
            [0.1, 1.42],
            [0, 1.46],
          ],
          12,
        ),
      ],
      ['#0f1b2a', new CylinderGeometry(1.64, 1.64, 0.01, 28).translate(0, 0.4, 0)],
      ['#0f1b2a', new CylinderGeometry(0.72, 0.72, 0.01, 18).translate(0, 1.13, 0)],
    ]);
  }

  /** A cover over a shaft, in the ground. */
  cover(spot: Spot): void {
    this.at(spot, [
      ['#23262c', new CylinderGeometry(0.34, 0.34, 0.01, 18).translate(0, 0.004, 0)],
      ['#3b4049', new TorusGeometry(0.33, 0.012, 3, 18).rotateX(Math.PI / 2).translate(0, 0.008, 0)],
      ['#3b4049', new BoxGeometry(0.5, 0.008, 0.03).translate(0, 0.01, 0.1)],
      ['#3b4049', new BoxGeometry(0.5, 0.008, 0.03).translate(0, 0.01, -0.1)],
    ]);
  }

  /** All of it as a few meshes, `unit` metres to a unit of the scene, on a ground that is so high there. */
  build(unit: number, ground: number): Group {
    const all = new Group();
    all.scale.setScalar(1 / unit);
    all.position.y = ground;
    const shapes = (of: Map<string, BufferGeometry[]>) =>
      [...of].map(([color, list]) => [new Color(color), list] as const);
    if (this.painted.size) all.add(solid(shapes(this.painted), null));
    if (this.shining.size) {
      const lit = solid(shapes(this.shining), null);
      lit.material.dispose();
      (lit as Mesh).material = new MeshBasicMaterial({ vertexColors: true });
      all.add(lit);
    }
    if (this.glass.length)
      all.add(
        new Mesh(
          mergeGeometries(this.glass),
          new MeshPhongMaterial({
            color: '#8fa8c4',
            specular: 0x8899bb,
            shininess: 80,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
          }),
        ),
      );
    return all;
  }
}
