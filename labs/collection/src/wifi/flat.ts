import { FLAT, ROOMS, WALLS } from '@nablara/sim/radio';
import {
  BoxGeometry,
  type BufferGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  type Texture,
  Vector3,
} from 'three';
import { flooring } from '../shared/home.ts';
import { painted } from '../shared/shapes.ts';

/** Everything here is in metres. The walls are cut off at waist height, so that one can look in. */
export const HIGH = 0.77;
const { x: X, z: Z } = FLAT;
/** How thick the outer walls are, and how high the floor lies over the one below. */
export const THICK = 0.3;
const SLAB = 0.34;
type Box = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
const box = ([x0, y0, z0, x1, y1, z1]: Box): BufferGeometry =>
  new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** Windows down to the floor, as from and to along each outer wall: behind, in front, left and right. The last one is the door to the stairs. */
export const OPEN = {
  behind: [
    [-5.5, -3.9],
    [-1.6, 0.0],
    [2.95, 3.95],
  ],
  front: [
    [-5.2, -1],
    [1.3, 4.9],
  ],
  left: [[-3.9, -2.3]],
  right: [
    [-3.1, -0.1],
    [1.0, 3.6],
  ],
} as const;
export const DOOR = [0.72, 1.62] as const;
/** Where the balcony lies, from corner to corner. */
const BALCONY = [-5.6, Z + THICK, -0.7, Z + THICK + 1.35] as const;

/** What is cut through is dark, so the plan of the flat can be read from far away. */
const CUT = '#23262b';
/** What the inner walls are made of: thin plaster, brick, and thick concrete. */
const KINDS = [
  { thick: 0.08, side: '#e7e3da' },
  { thick: 0.14, side: '#b5a08c' },
  { thick: 0.2, side: '#9b9d9e' },
] as const;

const lambert = (map?: Texture, color = '#ffffff') =>
  new MeshLambertMaterial(map ? { map, color } : { vertexColors: true });

/** A wall with its dark cut on top. */
const wall = (side: string, all: readonly Box[], high = HIGH): BufferGeometry =>
  painted([
    [side, all.map(([x0, , z0, x1, , z1]) => box([x0, 0, z0, x1, high - 0.006, z1]))],
    [CUT, all.map(([x0, , z0, x1, , z1]) => box([x0, high - 0.006, z0, x1, high, z1]))],
  ]);

/** The flat without its furniture: floors, walls for each choice, windows and the balcony. */
export class Flat extends Group {
  private readonly kinds: Mesh[];

  constructor() {
    super();
    this.floors();
    this.outside();
    this.kinds = KINDS.map(({ thick, side }) => {
      const t = thick / 2;
      // The ones along the flat go all the way, and the others end at their sides.
      const all = WALLS.map(
        ([ax, az, bx, bz]): Box =>
          ax === bx
            ? [ax - t, 0, az + (az === 0.5 ? t : 0), bx + t, 0, bz - (bz === 0.5 ? t : 0)]
            : [ax, 0, az - t, bx, 0, bz + t],
      );
      const mesh = new Mesh(wall(side, all), lambert());
      mesh.castShadow = mesh.receiveShadow = true;
      this.add(mesh);
      return mesh;
    });
  }

  /** Shows the walls of one kind. */
  show(walls: number): void {
    for (const [i, mesh] of this.kinds.entries()) mesh.visible = i === walls;
  }

  private floors(): void {
    const [boards, tiles] = [flooring('boards'), flooring('tiles')];
    const kinds = {
      Bedroom: [boards, '#bdb3a4'],
      Study: [boards, '#bdb3a4'],
      'Living room': [boards, '#bdb3a4'],
      Bathroom: [tiles, '#b9bab6'],
      Kitchen: [tiles, '#bbb9b2'],
    } as const;
    for (const { name, from, to } of ROOMS) {
      const [map, color] = kinds[name as keyof typeof kinds];
      const [wide, deep] = [to[0] - from[0], to[1] - from[1]];
      const shape = new PlaneGeometry(wide, deep).rotateX(-Math.PI / 2);
      const uv = shape.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * wide) / 1.9, (uv.getY(i) * deep) / 1.9);
      const mesh = new Mesh(shape, lambert(map, color));
      mesh.position.set((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2);
      mesh.receiveShadow = true;
      this.add(mesh);
    }
  }

  private outside(): void {
    const [solid, frames, panes]: [Box[], Box[], BufferGeometry[]] = [[], [], []];
    const side = (
      long: number,
      gaps: readonly (readonly [number, number])[],
      at: (a: number, b: number, out0: number, out1: number, y0: number, y1: number) => Box,
    ) => {
      let from = -long;
      for (const [a, b] of [...gaps, [long, long] as const]) {
        if (a - from > 0.01) solid.push(at(from, a, 0, THICK, 0, HIGH));
        if (b > a) {
          frames.push(at(a, b, 0.1, 0.2, 0, 0.05), at(a, b, 0.1, 0.2, HIGH - 0.04, HIGH));
          const many = Math.max(2, Math.round((b - a) / 1.1));
          for (let i = 0; i <= many; i++) {
            const m = a + ((b - a) * i) / many;
            const [l, r] = [Math.max(a, m - 0.035), Math.min(b, m + 0.035)];
            frames.push(at(l, r, 0.1, 0.2, 0, HIGH));
          }
          panes.push(box(at(a, b, 0.145, 0.155, 0.05, HIGH - 0.04)));
        }
        from = b;
      }
    };
    const end = X + THICK;
    side(end, OPEN.behind, (a, b, o, p, y, h) => [a, y, -Z - p, b, h, -Z - o]);
    side(end, OPEN.front, (a, b, o, p, y, h) => [a, y, Z + o, b, h, Z + p]);
    side(Z, [...OPEN.left], (a, b, o, p, y, h) => [-X - p, y, a, -X - o, h, b]);
    side(Z, OPEN.right, (a, b, o, p, y, h) => [X + o, y, a, X + p, h, b]);
    const walls = new Mesh(wall('#d8d3c8', solid), lambert());
    const rest = new Mesh(
      painted([
        ['#33373c', frames.map(box)],
        // The door to the stairs, a little deeper than the wall.
        ['#6d4f3a', [box([-X - 0.03, 0, DOOR[0], -X + 0.012, HIGH - 0.01, DOOR[1]])]],
        ['#a5a9ac', [box([-X + 0.012, 0.68, DOOR[1] - 0.16, -X + 0.05, 0.7, DOOR[1] - 0.06])]],
        // What lies under the floor, and the balcony with its rail.
        ['#8e8b85', [box([-X - THICK, -SLAB, -Z - THICK, X + THICK, -0.004, Z + THICK])]],
        ['#9a968e', [box([BALCONY[0], -0.2, BALCONY[1], BALCONY[2], -0.03, BALCONY[3]])]],
        ['#33373c', this.rail()],
        ...this.stairs(),
      ]),
      lambert(),
    );
    for (const mesh of [walls, rest]) {
      mesh.castShadow = mesh.receiveShadow = true;
      this.add(mesh);
    }
    const glass = new MeshLambertMaterial({ color: '#c9d4d2', transparent: true, opacity: 0.16, depthWrite: false });
    this.add(new Mesh(painted([['#ffffff', panes]]), glass));
  }

  /** The stairs outside the door, with their own walls cut off at the same height. */
  private stairs(): [string, BufferGeometry[]][] {
    const [x0, x1, z0, z1, t] = [-X - THICK - 3, -X - THICK, -0.9, 3.9, 0.2];
    const steps = Array.from({ length: 8 }, (_, i): Box => {
      const z = z0 + t + 0.28 * i;
      return [x0 + t, -0.5 - 1.3, z, x0 + t + 1.25, -0.16 * (8 - i), z + 0.28];
    });
    const side = (x: number) => box([x - 0.02, HIGH - 0.12, z0 + t, x + 0.02, HIGH - 0.07, z0 + t + 2.3]);
    return [
      [
        '#8f8c86',
        [
          // The floors of the neighbours, on both sides of the stairs.
          box([x0, -SLAB, -Z - THICK, x1, -0.004, z0]),
          box([x0, -SLAB, z1, x1, -0.004, Z + THICK]),
          box([x0 + t, -0.3, z0 + t + 2.24, x1, 0, z1 - t]),
          box([x0 + t + 1.3, -0.3, z0 + t, x1, 0, z1 - t]),
        ],
      ],
      ['#a29e96', steps.map(box)],
      [
        '#33373c',
        [
          side(x0 + t + 1.28),
          ...Array.from({ length: 9 }, (_, i) =>
            box([x0 + t + 1.27, 0, z0 + t + 0.28 * i, x0 + t + 1.29, HIGH - 0.1, z0 + t + 0.28 * i + 0.02]),
          ),
        ],
      ],
      [
        '#b9b4a9',
        [
          box([x0, -2, z0, x1, HIGH - 0.006, z0 + t]),
          box([x0, -2, z1 - t, x1, HIGH - 0.006, z1]),
          box([x0, -2, z0 + t, x0 + t, HIGH - 0.006, z1 - t]),
        ],
      ],
      [
        CUT,
        [
          box([x0, HIGH - 0.006, z0, x1, HIGH, z0 + t]),
          box([x0, HIGH - 0.006, z1 - t, x1, HIGH, z1]),
          box([x0, HIGH - 0.006, z0 + t, x0 + t, HIGH, z1 - t]),
        ],
      ],
      // A mat in front of the door, and a plant in the corner.
      ['#5f6b46', [box([x1 - 0.62, 0, DOOR[0] + 0.05, x1 - 0.12, 0.015, DOOR[1] - 0.05])]],
    ];
  }

  private rail(): BufferGeometry[] {
    const [x0, z0, x1, z1] = BALCONY;
    const [top, low] = [0.74, 0.06];
    const all: BufferGeometry[] = [
      box([x0, top, z1 - 0.05, x1, top + 0.04, z1]),
      box([x0, low, z1 - 0.04, x1, low + 0.025, z1 - 0.01]),
    ];
    for (const x of [x0, x1 - 0.05]) all.push(box([x, top, z0, x + 0.05, top + 0.04, z1]));
    const post = (x: number, z: number) => box([x - 0.008, -0.1, z - 0.008, x + 0.008, top, z + 0.008]);
    const [many, deep] = [38, 10];
    for (let i = 0; i <= many; i++) all.push(post(x0 + 0.02 + ((x1 - x0 - 0.04) * i) / many, z1 - 0.025));
    for (let i = 1; i < deep; i++)
      for (const x of [x0 + 0.025, x1 - 0.025]) all.push(post(x, z0 + ((z1 - z0) * i) / deep));
    return all;
  }
}

/** How high things stand on the floor, m: 0 where there is nothing. Made once from the furniture, so dots and the router's stand can rest on it. */
export function tops(shape: BufferGeometry | null, cell = 0.1): (x: number, z: number) => number {
  const [across, deep] = [Math.ceil((2 * X) / cell), Math.ceil((2 * Z) / cell)];
  const high = new Float32Array(across * deep);
  const index = shape?.index;
  if (shape && index) {
    const at = shape.getAttribute('position');
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let k = 0; k < index.count; k += 3) {
      for (const [n, corner] of [a, b, c].entries()) corner.fromBufferAttribute(at, index.getX(k + n));
      const y = Math.max(a.y, b.y, c.y);
      const [i0, i1] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)].map((x) => Math.floor((x + X) / cell)) as [
        number,
        number,
      ];
      const [j0, j1] = [Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)].map((z) => Math.floor((z + Z) / cell)) as [
        number,
        number,
      ];
      for (let j = Math.max(0, j0); j <= Math.min(deep - 1, j1); j++)
        for (let i = Math.max(0, i0); i <= Math.min(across - 1, i1); i++) {
          const [x, z] = [(i + 0.5) * cell - X, (j + 0.5) * cell - Z];
          const side = (p: Vector3, q: Vector3) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
          const [u, v, w] = [side(a, b), side(b, c), side(c, a)];
          if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0))
            high[j * across + i] = Math.max(high[j * across + i] as number, y);
        }
    }
  }
  return (x, z) => {
    const i = Math.min(across - 1, Math.max(0, Math.floor((x + X) / cell)));
    const j = Math.min(deep - 1, Math.max(0, Math.floor((z + Z) / cell)));
    return high[j * across + i] as number;
  };
}
