import { type Plants, plants } from '@nablara/scene/land';
import { scatter } from '@nablara/scene/pieces';
import { FLAT } from '@nablara/sim/radio';
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { painted } from '../shared/shapes.ts';
import { stuff } from '../siren/rooms.ts';

/** Everything here is in metres. The flat is on the fourth floor. */
const STREET = -12.4;
const FLOOR = 3;
/** Cells of the picture of walls, across and up. Each shows one window. */
const CELLS = 8;

/** Walls by night, with windows. Behind some of them somebody is at home. */
function facades(): CanvasTexture {
  const size = 64;
  const made = document.createElement('canvas');
  made.width = made.height = size * CELLS;
  const pen = made.getContext('2d');
  if (pen) {
    const box = (color: string, x: number, y: number, w: number, h: number) => {
      pen.fillStyle = color;
      pen.fillRect(x, y, w, h);
    };
    box('#8c9099', 0, 0, made.width, made.height);
    for (let n = 0; n < CELLS * CELLS; n++) {
      const [x, y] = [(n % CELLS) * size, Math.floor(n / CELLS) * size];
      box('#9ba0a9', x, y + size - 4, size, 4);
      box('#5b5f69', x + 17, y + 13, 30, 38);
      box('#aeb2ba', x + 14, y + 51, 36, 3);
      const on = scatter(n, 11) < 0.36;
      if (on) {
        const lamp = ['#e9c98e', '#f2dcae', '#d9b074'][n % 3] as string;
        box(lamp, x + 19, y + 15, 26, 34);
        // Curtains, somebody's lamp, a plant.
        box('rgba(70, 52, 34, 0.45)', x + 19, y + 15, 5 + 5 * scatter(n, 12), 34);
        box('rgba(70, 52, 34, 0.45)', x + 45 - 6 * scatter(n, 13), y + 15, 6, 34);
        box('rgba(60, 44, 30, 0.35)', x + 19, y + 40, 26, 9);
        if (n % 4 === 0) box('rgba(40, 54, 30, 0.7)', x + 34, y + 33, 7, 16);
      } else box('#2b313d', x + 19, y + 15, 26, 34);
      box('#33363d', x + 31, y + 15, 2, 34);
      box('#33363d', x + 19, y + 26, 26, 2);
    }
  }
  const map = new CanvasTexture(made);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

type Spot3 = [number, number, number];
interface Faces {
  at: number[];
  uv: number[];
  paint: number[];
}

/** How dark the evening is outside. */
const DUSK = 0.72;

/** Collects walls with windows, and roofs. Its light is drawn into the colours: the evening sky from one side. */
class Blocks {
  private readonly walls: Faces = { at: [], uv: [], paint: [] };
  private readonly roofs: Faces = { at: [], uv: [], paint: [] };

  private face(
    corners: readonly (readonly [number, number, number])[],
    uvs: readonly (readonly [number, number])[] | null,
    color: Color,
    light: number,
  ): void {
    // Without places in the picture of walls, it is a roof. Its tiles run along its lower edge, from the first corner to the second.
    const { at, uv, paint } = uvs ? this.walls : this.roofs;
    const [a, b] = [new Vector3(...(corners[0] as Spot3)), new Vector3(...(corners[1] as Spot3))];
    const along = b.sub(a).normalize();
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const corner = corners[k] as Spot3;
      at.push(...corner);
      if (uvs) uv.push(...(uvs[k] as [number, number]));
      else {
        const off = new Vector3(...corner).sub(a);
        const u = off.dot(along);
        uv.push(u / 3.2, Math.sqrt(Math.max(0, off.lengthSq() - u * u)) / 3.2);
      }
      paint.push(color.r * light * DUSK, color.g * light * DUSK, color.b * light * DUSK);
    }
  }

  /** A house from corner to corner. `roof` is how high its ridge is over the top, 0 for a flat one. */
  house(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    low: number,
    high: number,
    n: number,
    roof: number,
    paint: string,
  ): void {
    const [color, tiles] = [new Color(paint), new Color(n % 2 ? '#9a8379' : '#868c97')];
    const up = Math.max(1, Math.round((high - low) / FLOOR));
    const [u, v] = [Math.floor(scatter(n, 21) * CELLS), Math.floor(scatter(n, 22) * CELLS)];
    const sides = [
      [x0, z1, x1, z1, 1],
      [x1, z1, x1, z0, 0.8],
      [x1, z0, x0, z0, 0.62],
      [x0, z0, x0, z1, 0.92],
    ] as const;
    for (const [k, [ax, az, bx, bz, light]] of sides.entries()) {
      const wide = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.9));
      const [s, t] = [(u + 3 * k) / CELLS, v / CELLS];
      this.face(
        [
          [ax, low, az],
          [bx, low, bz],
          [bx, high, bz],
          [ax, high, az],
        ],
        [
          [s, t],
          [s + wide / CELLS, t],
          [s + wide / CELLS, t + up / CELLS],
          [s, t + up / CELLS],
        ],
        color,
        light,
      );
    }
    // A plain spot of the picture, for roofs.
    const plain = [
      [0.004, 0.96],
      [0.006, 0.96],
      [0.006, 0.965],
      [0.004, 0.965],
    ] as const;
    if (!roof) {
      this.face(
        [
          [x0, high, z1],
          [x1, high, z1],
          [x1, high, z0],
          [x0, high, z0],
        ],
        null,
        tiles,
        1.25,
      );
      return;
    }
    const along = x1 - x0 > z1 - z0;
    const o = 0.35;
    if (along) {
      const m = (z0 + z1) / 2;
      this.face(
        [
          [x0 - o, high - 0.2, z1 + o],
          [x1 + o, high - 0.2, z1 + o],
          [x1 + o, high + roof, m],
          [x0 - o, high + roof, m],
        ],
        null,
        tiles,
        1.5,
      );
      this.face(
        [
          [x1 + o, high - 0.2, z0 - o],
          [x0 - o, high - 0.2, z0 - o],
          [x0 - o, high + roof, m],
          [x1 + o, high + roof, m],
        ],
        null,
        tiles,
        0.95,
      );
      for (const [x, a, b, l] of [
        [x0, z0, z1, 0.92],
        [x1, z1, z0, 0.8],
      ] as const)
        this.face(
          [
            [x, high, a],
            [x, high, b],
            [x, high + roof, m],
            [x, high + roof, m],
          ],
          plain,
          color,
          l,
        );
    } else {
      const m = (x0 + x1) / 2;
      this.face(
        [
          [x1 + o, high - 0.2, z1 + o],
          [x1 + o, high - 0.2, z0 - o],
          [m, high + roof, z0 - o],
          [m, high + roof, z1 + o],
        ],
        null,
        tiles,
        1.15,
      );
      this.face(
        [
          [x0 - o, high - 0.2, z0 - o],
          [x0 - o, high - 0.2, z1 + o],
          [m, high + roof, z1 + o],
          [m, high + roof, z0 - o],
        ],
        null,
        tiles,
        1.4,
      );
      for (const [z, a, b, l] of [
        [z1, x0, x1, 1],
        [z0, x1, x0, 0.62],
      ] as const)
        this.face(
          [
            [a, high, z],
            [b, high, z],
            [m, high + roof, z],
            [m, high + roof, z],
          ],
          plain,
          color,
          l,
        );
    }
  }

  meshes(): Mesh[] {
    return (
      [
        [this.walls, facades()],
        [this.roofs, stuff('tiles')],
      ] as const
    ).map(([{ at, uv, paint }, map]) => {
      const shape = new BufferGeometry()
        .setAttribute('position', new Float32BufferAttribute(at, 3))
        .setAttribute('uv', new Float32BufferAttribute(uv, 2))
        .setAttribute('color', new Float32BufferAttribute(paint, 3));
      return new Mesh(shape, new MeshBasicMaterial({ vertexColors: true, map }));
    });
  }
}

/** Light of a street lamp on the ground: a soft round spot. */
function pools(spots: readonly (readonly [number, number])[]): Mesh {
  const made = document.createElement('canvas');
  made.width = made.height = 64;
  const pen = made.getContext('2d');
  if (pen) {
    const glow = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255, 214, 150, 0.75)');
    glow.addColorStop(0.35, 'rgba(255, 204, 136, 0.28)');
    glow.addColorStop(1, 'rgba(255, 200, 130, 0)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 64, 64);
  }
  const map = new CanvasTexture(made);
  map.colorSpace = SRGBColorSpace;
  const [at, uv]: [number[], number[]] = [[], []];
  for (const [x, z] of spots)
    for (const [a, b] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const) {
      at.push(x + 6.5 * a, STREET + 0.06, z + 6.5 * b);
      uv.push((a + 1) / 2, (b + 1) / 2);
    }
  const shape = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(at, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return new Mesh(shape, new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
}

/** The house that the flat is in, its street, and the houses round about, in the evening. All of it is darker than the flat. */
export function town(grown: Plants | null): Group {
  const group = new Group();
  const blocks = new Blocks();
  const WALL = ['#d6c09a', '#b3b9c6', '#c9b690', '#a9bba8', '#b9ada0'];
  // The flat's own house: what is below the flat, the stairs beside it, and a neighbour's flat behind them.
  const [X, Z] = [FLAT.x + 0.3, FLAT.z + 0.3];
  blocks.house(-X, -Z, X, Z, STREET, -0.34, 3, 0, '#f0d9b4');
  blocks.house(-X - 3, -0.9, -X, 3.9, STREET, -2, 7, 0, '#e6d0ac');
  blocks.house(-X - 3, -Z, -X, -0.9, STREET, -0.34, 9, 0, '#e6d0ac');
  blocks.house(-X - 3, 3.9, -X, Z, STREET, -0.34, 9, 0, '#e6d0ac');
  blocks.house(-X - 12.4, -Z, -X - 3, Z, STREET, -3.3, 8, 2.1, '#b3aea5');
  const [streets, lamps]: [number[], [number, number][]] = [[-30.5, 12, 54], []];
  let n = 20;
  for (const [row, front] of streets.entries()) {
    // Houses stand on both sides of each street, back to back with the next row.
    for (const [side, from] of [
      [-1, front - 6],
      [1, front + 6],
    ] as const) {
      for (let x = -76; x < 74; ) {
        n++;
        const wide = 9 + 7 * scatter(n, 1);
        const gap = scatter(n, 2) < 0.22 ? 6 : 0;
        const deep = 9 + 2.5 * scatter(n, 3);
        const own = row === 1 && side === -1 && x + wide > -X - 12.8 && x < X + 0.5;
        if (own) {
          x = X + 1.2;
          continue;
        }
        const [z0, z1] = side < 0 ? [from - deep, from] : [from, from + deep];
        // No roof stands between the eye and the flat.
        const near = Math.hypot(x + wide / 2, (z0 + z1) / 2) < 30;
        const floors = near ? 2 + (n % 2) : 3 + Math.floor(2.4 * scatter(n, 4));
        blocks.house(
          x,
          z0,
          Math.min(x + wide, row === 1 && side === -1 && x < 0 ? -X - 12.5 : 99),
          z1,
          STREET,
          STREET + floors * FLOOR,
          n,
          scatter(n, 5) < 0.78 ? 2 + 1.4 * scatter(n, 6) : 0,
          WALL[n % 5] as string,
        );
        x += wide + gap;
      }
    }
    for (let x = -70; x < 74; x += 15) lamps.push([x + 3 * (row % 2), front - 3.6], [x + 8, front + 3.6]);
  }
  const ground = new Mesh(
    new PlaneGeometry(260, 260).rotateX(-Math.PI / 2).translate(0, STREET, 0),
    new MeshBasicMaterial({ color: '#323a45' }),
  );
  const road = new Mesh(
    painted(
      streets.flatMap((z) => [
        ['#2e3239', [new PlaneGeometry(200, 7).rotateX(-Math.PI / 2).translate(0, STREET + 0.03, z)]] as const,
        [
          '#42464d',
          [-5, 5].map((d) => new PlaneGeometry(200, 2).rotateX(-Math.PI / 2).translate(0, STREET + 0.03, z + d)),
        ] as const,
      ]),
    ),
    new MeshBasicMaterial({ vertexColors: true }),
  );
  if (grown) {
    // Trees in the yards and along the street.
    const places = Array.from({ length: 24 }, (_, i) => {
      const row = i % 3;
      const z =
        row === 0 ? -9.5 - 7 * scatter(i, 41) : row === 1 ? 12 + 4.8 * (i % 2 ? 1 : -1) : 33 + 4 * scatter(i, 41);
      return [-40 + 80 * scatter(i, 42), z, (row === 1 ? 5.4 : 6.5) + 2.5 * scatter(i, 43)] as const;
    });
    group.add(plants(grown, places, () => STREET, 2, 0.3));
  }
  // The lamps along the streets.
  const poles = lamps.map(([x, z]) => new CylinderGeometry(0.05, 0.08, 5, 6).translate(x, STREET + 2.5, z));
  const lights = lamps.map(([x, z]) => new SphereGeometry(0.24, 10, 6).translate(x, STREET + 5.1, z));
  group.add(
    new Mesh(
      painted([
        ['#23262b', poles],
        ['#ffe2ad', lights],
      ]),
      new MeshBasicMaterial({ vertexColors: true }),
    ),
  );
  group.add(ground, road, ...blocks.meshes(), pools(lamps));
  // Drawn after the flat, which hides much of it.
  for (const part of group.children) part.renderOrder = 1;
  return group;
}
