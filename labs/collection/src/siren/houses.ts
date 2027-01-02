import { scatter } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import { cell, DARK, DOORS, LIT, rooms, SHOPS, stuff, TELEVISION } from './rooms.ts';

/** The houses of the town: bricks or plaster, with real roofs, and a picture of a room behind every window. One unit is 7 m. */

/** One floor of a house, and a window in it. */
const FLOOR = 0.42;
const [PANE, TALL] = [0.15, 0.23];
/** One picture of bricks, plaster or tiles is this wide. */
const STUFF = 0.24;
/** One picture of the slabs of the pavement is this wide. */
export const SLABS = 0.36;

/** Where a wall stands: its left lower corner as one looks at it, the way along it, and the way it looks. */
interface Wall {
  from: Vector3;
  along: Vector3;
  out: Vector3;
}
type Corner = readonly [u: number, v: number, o?: number];
type Picture = readonly [left: number, low: number, right: number, high: number];
/** How much lamplight falls on a place. */
export type Lamps = (x: number, y: number, z: number) => number;

const UP = new Vector3(0, 1, 0);
const WARM = new Color('#ffc27a');

/** Flat pieces with a colour, a picture and a way to look, which become one mesh. */
class Skin {
  readonly at: number[] = [];
  readonly lean: number[] = [];
  readonly paint: number[] = [];
  readonly uv: number[] = [];
  readonly faces: number[] = [];

  /** Four corners against the clock, as seen from where `out` points to. */
  quad(
    corners: readonly Vector3[],
    out: Vector3,
    color: Color | ((p: Vector3) => Color),
    uv: readonly number[],
  ): number {
    const first = this.at.length / 3;
    for (const p of corners) {
      this.at.push(p.x, p.y, p.z);
      this.lean.push(out.x, out.y, out.z);
      (color instanceof Color ? color : color(p)).toArray(this.paint, this.paint.length);
    }
    this.uv.push(...uv);
    this.faces.push(first, first + 1, first + 2, first, first + 2, first + 3);
    return first;
  }

  shape(): BufferGeometry {
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.at, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.lean, 3))
      .setAttribute('color', new Float32BufferAttribute(this.paint, 3))
      .setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
      .setIndex(this.faces);
  }
}

/** The pictures that all houses share. */
export interface Stuffs {
  bricks: Material;
  plaster: Material;
  tiles: Material;
  paving: Material;
  rooms: Material;
  /** The rooms as the wet road shows them: darker. */
  wet: Material;
  trim: Material;
}
export function stuffs(): Stuffs {
  const keeping = <M extends Material>(material: M, ...maps: { dispose(): void }[]): M => {
    material.addEventListener('dispose', () => {
      for (const map of maps) map.dispose();
    });
    return material;
  };
  const wall = (kind: Parameters<typeof stuff>[0]) => {
    const map = stuff(kind);
    return keeping(new MeshLambertMaterial({ map, vertexColors: true }), map);
  };
  const floor = () => {
    const map = stuff('paving');
    return keeping(new MeshLambertMaterial({ map, color: '#565a64' }), map);
  };
  const inside = rooms();
  return {
    bricks: wall('bricks'),
    plaster: wall('plaster'),
    tiles: wall('tiles'),
    paving: floor(),
    rooms: keeping(new MeshBasicMaterial({ map: inside, vertexColors: true }), inside),
    wet: new MeshBasicMaterial({ map: inside, vertexColors: true, color: '#c4c4c4' }),
    trim: new MeshLambertMaterial({ vertexColors: true }),
  };
}

/** A window that changes while one looks: a light that somebody switches, or a television. */
interface Living {
  first: number;
  kind: 'switch' | 'television';
  lit: Picture;
  dark: Picture;
  /** When it changes, as a share of its own round, and how long a round is, s. */
  seed: number;
  on: boolean;
}

const WALLS = ['#a5604a', '#93513f', '#b0735a', '#c8b89e', '#b9a78c', '#d0c6b4', '#a3aab0', '#c49f84', '#9fae9f'];
const BRICKS = 3;
const ROOFS = ['#6a4438', '#54565f', '#7a4a3a', '#4a4d57'];
const CLOTHS = ['#7c3b32', '#2f5548', '#35466b', '#8a6a3a'];
const WHITE = new Color(1, 1, 1);

/** Everything that is built with the same pictures and moves as one: a side of the street, or the town behind it. */
export class Houses {
  private readonly skins = {
    bricks: new Skin(),
    plaster: new Skin(),
    tiles: new Skin(),
    trim: new Skin(),
    lit: new Skin(),
    dark: new Skin(),
  };
  private readonly living: Living[] = [];
  private rooms: BufferGeometry | null = null;
  private readonly lamps: Lamps;

  constructor(lamps: Lamps = () => 0) {
    this.lamps = lamps;
  }

  /** The colour of something in the light of the street lamps. */
  private readonly lamplit = (color: Color, out: Vector3) => (p: Vector3) => {
    const light = this.lamps(p.x + out.x * 0.02, p.y, p.z + out.z * 0.02);
    return new Color(
      color.r * (1 + 3.4 * light * WARM.r),
      color.g * (1 + 3.4 * light * WARM.g),
      color.b * (1 + 3.4 * light * WARM.b),
    );
  };

  private readonly point = ({ from, along, out }: Wall, [u, v, o = 0]: Corner) =>
    from.clone().addScaledVector(along, u).addScaledVector(UP, v).addScaledVector(out, o);

  /** A piece of a wall from `u0`, `v0` to `u1`, `v1`, cut so finely that the light of the lamps shows on it. */
  private face(skin: Skin, wall: Wall, u0: number, v0: number, u1: number, v1: number, color: Color, fine: boolean) {
    const [across, high] = fine ? [Math.ceil((u1 - u0) / 0.3), Math.ceil(Math.min(5, (v1 - v0) / 0.24))] : [1, 1];
    for (let i = 0; i < across; i++)
      for (let j = 0; j < high; j++) {
        const [a, b] = [u0 + ((u1 - u0) * i) / across, u0 + ((u1 - u0) * (i + 1)) / across];
        // The lamps light only the lower part, so there the pieces are smaller.
        const at = (k: number) => v0 + (v1 - v0) * (k / high) ** 1.5;
        const [c, d] = [at(j), at(j + 1)];
        skin.quad(
          (
            [
              [a, c],
              [b, c],
              [b, d],
              [a, d],
            ] as const
          ).map((one) => this.point(wall, one)),
          wall.out,
          this.lamplit(color, wall.out),
          [a, c, b, c, b, d, a, d].map((v) => v / STUFF),
        );
      }
  }

  /** A bar that stands out from a wall. Its back is left out. */
  bar(wall: Wall, u0: number, v0: number, u1: number, v1: number, far: number, color: Color | string, near = 0) {
    const paint = new Color(color);
    const { trim } = this.skins;
    const no = [0, 0, 0, 0, 0, 0, 0, 0];
    const put = (corners: readonly Corner[], out: Vector3) =>
      trim.quad(
        corners.map((one) => this.point(wall, one)),
        out,
        this.lamplit(paint, out),
        no,
      );
    put(
      [
        [u0, v0, far],
        [u1, v0, far],
        [u1, v1, far],
        [u0, v1, far],
      ],
      wall.out,
    );
    put(
      [
        [u0, v1, far],
        [u1, v1, far],
        [u1, v1, near],
        [u0, v1, near],
      ],
      UP,
    );
    put(
      [
        [u0, v0, near],
        [u1, v0, near],
        [u1, v0, far],
        [u0, v0, far],
      ],
      UP.clone().negate(),
    );
    const left = wall.along.clone().negate();
    put(
      [
        [u0, v0, near],
        [u0, v0, far],
        [u0, v1, far],
        [u0, v1, near],
      ],
      left,
    );
    put(
      [
        [u1, v0, far],
        [u1, v0, near],
        [u1, v1, near],
        [u1, v1, far],
      ],
      wall.along,
    );
  }

  private pane(
    wall: Wall,
    [u, v, w, h]: readonly [u: number, v: number, w: number, h: number],
    picture: Picture,
    lit: boolean,
    color = WHITE,
    lift = 0.006,
  ): number {
    const [l, b, r, t] = picture;
    return this.skins[lit ? 'lit' : 'dark'].quad(
      (
        [
          [u, v, lift],
          [u + w, v, lift],
          [u + w, v + h, lift],
          [u, v + h, lift],
        ] as const
      ).map((one) => this.point(wall, one)),
      wall.out,
      color,
      [l, b, r, b, r, t, l, t],
    );
  }

  /** A window with a room behind it. Toward the street it has a sill, and some of them change. */
  private window(wall: Wall, u: number, v: number, seed: number, { fine = false, lit = 0.42, size = 1 } = {}) {
    const chance = scatter(seed, 71);
    const shown = chance < lit;
    const [w, h] = [PANE * size, TALL * size];
    const room = cell(LIT[Math.floor(scatter(seed, 72) * LIT.length)] as number);
    const dark = cell(DARK[Math.floor(scatter(seed, 73) * DARK.length)] as number);
    const own = fine && scatter(seed, 74) < 0.16;
    const television = shown && scatter(seed, 75) < 0.1;
    const color = new Color().setScalar(shown ? 0.78 + 0.3 * scatter(seed, 76) : 0.8);
    const picture = television ? cell(TELEVISION) : shown ? room : dark;
    const first = this.pane(wall, [u - w / 2, v, w, h], picture, shown || own, color);
    if (television && fine)
      this.living.push({ first, kind: 'television', lit: picture, dark, seed: scatter(seed, 77), on: true });
    else if (own) this.living.push({ first, kind: 'switch', lit: room, dark, seed: scatter(seed, 77), on: shown });
    if (fine) this.bar(wall, u - w / 2 - 0.015, v - 0.02, u + w / 2 + 0.015, v, 0.026, '#b9b3a6');
  }

  /**
   * A house. `x` and `z` are the middle of its front, and `turn` the way it looks: 0 is toward +z. `fine` ones stand at the street,
   * with everything. The others are seen from far away or between roofs.
   */
  house(
    x: number,
    z: number,
    turn: number,
    wide: number,
    seed: number,
    { fine = false, floors = 0, deep = 0, dim = 1, behind = true } = {},
  ) {
    const { skins } = this;
    const thick = deep || 0.8 + 0.3 * scatter(seed, 11);
    const many = floors || 2 + Math.floor(scatter(seed, 12) * 3.4);
    const high = many * FLOOR + 0.07;
    const kind = Math.floor(scatter(seed, 13) * WALLS.length);
    const color = new Color(WALLS[kind]).multiplyScalar(dim * (0.85 + 0.25 * scatter(seed, 9)));
    const stone = color.clone().lerp(new Color('#d8d0c0').multiplyScalar(dim), 0.55);
    const skin = kind < BRICKS ? skins.bricks : skins.plaster;
    const out = new Vector3(Math.sin(turn), 0, Math.cos(turn));
    const along = new Vector3(Math.cos(turn), 0, -Math.sin(turn));
    const corner = (u: number, o: number) => new Vector3(x, 0, z).addScaledVector(along, u).addScaledVector(out, o);
    const front: Wall = { from: corner(-wide / 2, 0), along, out };
    const back: Wall = { from: corner(wide / 2, -thick), along: along.clone().negate(), out: out.clone().negate() };
    const right: Wall = { from: corner(wide / 2, 0), along: out.clone().negate(), out: along };
    const left: Wall = { from: corner(-wide / 2, -thick), along: out, out: along.clone().negate() };
    for (const [wall, long] of [
      [front, wide],
      [back, wide],
      [right, thick],
      [left, thick],
    ] as const)
      this.face(skin, wall, 0, 0, long, high, color, fine && wall === front);

    const across = Math.max(2, Math.round(wide / 0.29));
    const middle = (i: number) => ((i + 0.5) * wide) / across;
    const shop = fine && wide > 0.8 && scatter(seed, 17) > 0.45;
    const balconies = fine && many > 3 && kind >= BRICKS && scatter(seed, 18) > 0.35;
    for (let f = 0; f < many; f++) {
      const v = 0.15 + f * FLOOR;
      for (let i = 0; i < across; i++) {
        const n = seed * 61 + f * 11 + i;
        if (!(f === 0 && fine && (shop || i === 0))) this.window(front, middle(i), v, n, { fine });
        if (behind && (f || !fine)) this.window(back, middle(i), v, n + 7000, { lit: 0.3 });
      }
      if (!fine) for (const wall of [left, right]) this.window(wall, thick / 2, v, seed * 67 + f, { lit: 0.25 });
      // A balcony: a slab, and a railing with bars that one can look through.
      if (balconies && f > 0) {
        const at = middle(across > 2 ? 1 : 0);
        const half = 0.16;
        this.bar(front, at - half, v - 0.045, at + half, v - 0.025, 0.13, stone);
        this.bar(front, at - half, v + 0.1, at + half, v + 0.108, 0.13, '#23262d', 0.122);
        for (let b = 0; b <= 10; b++) {
          const u = at - half + 0.004 + (b * (2 * half - 0.008)) / 10;
          skins.trim.quad(
            (
              [
                [u - 0.003, v - 0.03, 0.126],
                [u + 0.003, v - 0.03, 0.126],
                [u + 0.003, v + 0.1, 0.126],
                [u - 0.003, v + 0.1, 0.126],
              ] as const
            ).map((one) => this.point(front, one)),
            out,
            new Color('#23262d'),
            [0, 0, 0, 0, 0, 0, 0, 0],
          );
        }
        for (const side of [-1, 1])
          this.bar(front, at + side * half - 0.004, v + 0.1, at + side * half + 0.004, v + 0.108, 0.13, '#23262d');
      }
    }
    if (fine) this.ground(front, wide, middle(0), stone, shop, seed);

    // Under the roof and over the ground floor the wall stands out a little.
    if (fine) this.bar(front, 0, FLOOR - 0.015, wide, FLOOR + 0.008, 0.016, stone);
    this.bar(front, -0.012, high - 0.05, wide + 0.012, high, 0.045, stone);
    this.roof(corner, along, out, { wide, thick, high, color, skin, stone, seed, fine, dim });
  }

  /** The ground floor toward the street: a plinth, the door with its step, and a shop with its goods, its sign board and a cloth. */
  private ground(front: Wall, wide: number, door: number, stone: Color, shop: boolean, seed: number) {
    const entry = [0.17, 0.3] as const;
    this.bar(front, 0, 0, door - entry[0] / 2 - 0.01, 0.07, 0.012, stone);
    if (!shop) this.bar(front, door + entry[0] / 2 + 0.01, 0, wide, 0.07, 0.012, stone);
    this.pane(
      front,
      [door - entry[0] / 2, 0.012, entry[0], entry[1]],
      cell(DOORS[seed % 2] as number),
      true,
      WHITE.clone().multiplyScalar(0.72),
    );
    this.bar(front, door - 0.11, 0, door + 0.11, 0.014, 0.05, stone);
    if (!shop) return;
    const [from, to] = [door + entry[0] / 2 + 0.05, wide - 0.05];
    const wares = SHOPS[Math.floor(scatter(seed, 19) * SHOPS.length)] as number;
    // The picture is as wide as it is for its height, as often as it fits.
    const often = Math.max(1, Math.round((to - from) / 0.4));
    const each = (to - from) / often;
    this.bar(front, from - 0.02, 0, to + 0.02, 0.05, 0.02, '#2b2622');
    for (let i = 0; i < often; i++)
      this.pane(
        front,
        [from + i * each, 0.05, each, 0.26],
        cell(wares, 2),
        true,
        WHITE.clone().multiplyScalar(1.05),
        0.014,
      );
    const cloth = new Color(CLOTHS[Math.floor(scatter(seed, 20) * CLOTHS.length)]);
    this.bar(front, from - 0.02, 0.315, to + 0.02, 0.385, 0.024, cloth.clone().multiplyScalar(0.6));
    if (scatter(seed, 21) < 0.35) return;
    // The cloth has stripes, and hangs down a little in front.
    const stripes = Math.max(4, Math.round((to - from) / 0.07));
    const pale = new Color('#cfc6b2');
    const lean = new Vector3().copy(front.out).multiplyScalar(0.45).add(UP).normalize();
    for (let i = 0; i < stripes; i++) {
      const [a, b] = [from + ((to - from) * i) / stripes, from + ((to - from) * (i + 1)) / stripes];
      const color = this.lamplit(i % 2 ? pale : cloth, front.out);
      const no = [0, 0, 0, 0, 0, 0, 0, 0];
      const corners = (list: readonly Corner[]) => list.map((one) => this.point(front, one));
      this.skins.trim.quad(
        corners([
          [a, 0.3, 0.2],
          [b, 0.3, 0.2],
          [b, 0.385, 0.03],
          [a, 0.385, 0.03],
        ]),
        lean,
        color,
        no,
      );
      this.skins.trim.quad(
        corners([
          [a, 0.275, 0.2],
          [b, 0.275, 0.2],
          [b, 0.3, 0.2],
          [a, 0.3, 0.2],
        ]),
        front.out,
        color,
        no,
      );
      // From below it is seen too.
      this.skins.trim.quad(
        corners([
          [a, 0.384, 0.03],
          [b, 0.384, 0.03],
          [b, 0.299, 0.2],
          [a, 0.299, 0.2],
        ]),
        lean.clone().negate(),
        (i % 2 ? pale : cloth).clone().multiplyScalar(0.8),
        no,
      );
    }
  }

  private roof(
    corner: (u: number, o: number) => Vector3,
    along: Vector3,
    out: Vector3,
    o: {
      wide: number;
      thick: number;
      high: number;
      color: Color;
      skin: Skin;
      stone: Color;
      seed: number;
      fine: boolean;
      dim: number;
    },
  ) {
    const { wide, thick, high, color, skin, stone, seed, fine, dim } = o;
    const { tiles, trim } = this.skins;
    const at = (u: number, back: number, v: number) => corner(u, -back).setY(v);
    const shape = scatter(seed, 14);
    const chimney = (u: number, back: number, v: number) => {
      const foot: Wall = { from: at(u - 0.05, back, v - 0.16), along, out };
      this.bar(foot, 0, 0, 0.1, 0.3, 0.04, '#7c5044', -0.04);
      const rear: Wall = {
        from: at(u + 0.05, back, v - 0.16),
        along: along.clone().negate(),
        out: out.clone().negate(),
      };
      this.bar(rear, 0, 0, 0.1, 0.3, 0.04, '#7c5044', -0.04);
      for (const du of [0.025, 0.075]) this.bar(foot, du - 0.014, 0.3, du + 0.014, 0.35, 0.014, '#a5644a', -0.014);
    };
    if (shape < 0.28) {
      // A flat roof behind a low wall, with a hut for the stairs and an aerial.
      trim.quad(
        [
          at(-wide / 2, 0, high - 0.01),
          at(wide / 2, 0, high - 0.01),
          at(wide / 2, thick, high - 0.01),
          at(-wide / 2, thick, high - 0.01),
        ],
        UP,
        new Color('#4f525b').multiplyScalar(dim),
        [0, 0, 0, 0, 0, 0, 0, 0],
      );
      const edges: [Wall, number][] = [
        [{ from: at(-wide / 2, 0, high), along, out }, wide],
        [{ from: at(wide / 2, thick, high), along: along.clone().negate(), out: out.clone().negate() }, wide],
        [{ from: at(wide / 2, 0, high), along: out.clone().negate(), out: along }, thick],
        [{ from: at(-wide / 2, thick, high), along: out, out: along.clone().negate() }, thick],
      ];
      for (const [wall, long] of edges) this.bar(wall, 0, 0, long, 0.06, 0.006, stone, -0.03);
      const hut: Wall = { from: at(-wide * 0.2, thick * 0.55, high), along, out };
      this.bar(hut, 0, 0, 0.26, 0.15, 0.1, color, -0.1);
      if (fine) this.bar(hut, 0.4, 0, 0.404, 0.34, 0.002, '#9aa0a8', -0.002);
      return;
    }
    const rise = 0.24 + 0.16 * scatter(seed, 15);
    const paint = new Color(ROOFS[Math.floor(scatter(seed, 16) * ROOFS.length)]).multiplyScalar(dim * 1.5);
    if (fine && shape > 0.8) {
      // A gable toward the street.
      for (const back of [0, thick]) {
        const first = skin.at.length / 3;
        const way = back ? out.clone().negate() : out;
        for (const [u, v] of [
          [-wide / 2, 0],
          [wide / 2, 0],
          [0, rise * 1.35],
        ] as const) {
          const p = at(u, back, high + v);
          skin.at.push(p.x, p.y, p.z);
          skin.lean.push(way.x, way.y, way.z);
          skin.uv.push(u / STUFF, v / STUFF);
          color.toArray(skin.paint, skin.paint.length);
        }
        if (back) skin.faces.push(first, first + 2, first + 1);
        else skin.faces.push(first, first + 1, first + 2);
      }
      const top = high + rise * 1.35;
      for (const side of [-1, 1]) {
        const lean = along
          .clone()
          .multiplyScalar((side * rise * 1.35) / (wide / 2))
          .add(UP)
          .normalize();
        const [low, peak] = [(side * (wide + 0.06)) / 2, 0];
        const corners = [
          at(low, -0.04, high - 0.03),
          at(low, thick + 0.04, high - 0.03),
          at(peak, thick + 0.04, top + 0.012),
          at(peak, -0.04, top + 0.012),
        ];
        const [l, s] = [thick / STUFF, Math.hypot(wide / 2, rise) / STUFF];
        tiles.quad(
          side > 0 ? corners : corners.reverse(),
          lean,
          paint,
          side > 0 ? [0, 0, l, 0, l, s, 0, s] : [0, s, l, s, l, 0, 0, 0],
        );
      }
      this.window({ from: at(-wide / 2, 0, high), along, out }, wide / 2, 0.06, seed * 71, { fine: true, size: 0.85 });
      chimney(wide * 0.22, thick * 0.6, high + rise * 0.8);
      return;
    }
    // Two slopes, with the ridge along the street.
    const over = 0.05;
    for (const side of [1, -1]) {
      const lean = out
        .clone()
        .multiplyScalar((side * rise) / (thick / 2))
        .add(UP)
        .normalize();
      const low = side > 0 ? -over : thick + over;
      const corners = [
        at(-wide / 2, low, high - 0.02),
        at(wide / 2, low, high - 0.02),
        at(wide / 2, thick / 2, high + rise),
        at(-wide / 2, thick / 2, high + rise),
      ];
      const [l, s] = [wide / STUFF, Math.hypot(thick / 2 + over, rise) / STUFF];
      tiles.quad(
        side > 0 ? corners : [corners[1], corners[0], corners[3], corners[2]].map((p) => p as Vector3),
        lean,
        paint,
        [0, 0, l, 0, l, s, 0, s],
      );
    }
    for (const side of [-1, 1]) {
      const first = skin.at.length / 3;
      for (const [back, v] of [
        [0, 0],
        [thick, 0],
        [thick / 2, rise],
      ] as const) {
        const p = at((side * wide) / 2, back, high + v);
        skin.at.push(p.x, p.y, p.z);
        skin.lean.push(side * along.x, 0, side * along.z);
        skin.uv.push(back / STUFF, v / STUFF);
        color.toArray(skin.paint, skin.paint.length);
      }
      if (side > 0) skin.faces.push(first, first + 1, first + 2);
      else skin.faces.push(first, first + 2, first + 1);
    }
    chimney(wide * (scatter(seed, 22) - 0.5) * 0.7, thick * 0.55, high + rise * 0.95);
    if (!fine) return;
    // Small windows in the roof, each in a little house of its own.
    const dormers = wide > 1 ? [-0.24, 0.24] : [0];
    for (const [i, share] of dormers.entries()) {
      const wall: Wall = { from: at(share * wide - 0.1, thick * 0.14, high + rise * 0.16), along, out };
      this.bar(wall, 0, 0, 0.2, 0.24, 0, stone, -0.26);
      this.bar(wall, -0.015, 0.24, 0.215, 0.258, 0.02, paint, -0.28);
      this.window(wall, 0.1, 0.035, seed * 73 + i, { size: 0.78, lit: 0.55 });
    }
  }

  /** The tower of a church with a pointed roof and a clock that is lit. */
  church(x: number, z: number, turn: number, dim: number) {
    this.house(x, z, turn, 1, 903, { floors: 3, deep: 2.4, dim });
    const out = new Vector3(Math.sin(turn), 0, Math.cos(turn));
    const along = new Vector3(Math.cos(turn), 0, -Math.sin(turn));
    const color = new Color('#b7aa94').multiplyScalar(dim);
    const middle = new Vector3(x, 0, z).addScaledVector(along, 1).addScaledVector(out, -0.4);
    const [half, high, tip] = [0.36, 3, 1.5];
    for (let k = 0; k < 4; k++) {
      const a = turn + (k * Math.PI) / 2;
      const way = new Vector3(Math.sin(a), 0, Math.cos(a));
      const side = new Vector3(Math.cos(a), 0, -Math.sin(a));
      const from = middle.clone().addScaledVector(way, half).addScaledVector(side, -half);
      const wall: Wall = { from, along: side, out: way };
      this.face(this.skins.plaster, wall, 0, 0, 2 * half, high, color, false);
      for (const v of [2.1, 1.5]) this.window(wall, half, v, k + v * 10, { lit: 0 });
      // The clock: a pale square patch is enough from so far away.
      this.bar(wall, half - 0.14, 2.5, half + 0.14, 2.78, 0.02, new Color('#fff1c9').multiplyScalar(2.2));
      const first = this.skins.tiles.at.length / 3;
      const lean = way.clone().multiplyScalar(3).add(UP).normalize();
      for (const p of [
        this.point(wall, [-0.05, high]),
        this.point(wall, [2 * half + 0.05, high]),
        middle.clone().setY(high + tip),
      ]) {
        this.skins.tiles.at.push(p.x, p.y, p.z);
        this.skins.tiles.lean.push(lean.x, lean.y, lean.z);
        new Color('#5c6f6a').multiplyScalar(dim * 1.3).toArray(this.skins.tiles.paint, this.skins.tiles.paint.length);
      }
      this.skins.tiles.uv.push(0, 0, 3, 0, 1.5, 6);
      this.skins.tiles.faces.push(first, first + 1, first + 2);
    }
  }

  /** All of it, and what the wet road mirrors of it, which is only what shines. */
  build({ bricks, plaster, tiles, rooms, wet, trim }: Stuffs): { all: Group; mirrored: Mesh } {
    const { skins } = this;
    const panes = new Skin();
    const many = skins.lit.at.length / 3;
    for (const key of ['at', 'lean', 'paint', 'uv'] as const)
      for (const list of [skins.lit[key], skins.dark[key]]) for (const v of list) panes[key].push(v);
    panes.faces.push(...skins.lit.faces, ...skins.dark.faces.map((k) => k + many));
    this.rooms = panes.shape();
    const all = new Group();
    for (const [skin, material] of [
      [skins.bricks, bricks],
      [skins.plaster, plaster],
      [skins.tiles, tiles],
      [skins.trim, trim],
    ] as const)
      if (skin.faces.length) all.add(new Mesh(skin.shape(), material));
    all.add(new Mesh(this.rooms, rooms));
    const lit = new BufferGeometry();
    for (const [name, values] of Object.entries(this.rooms.attributes)) lit.setAttribute(name, values);
    lit.setIndex(skins.lit.faces);
    const mirrored = new Mesh(lit, wet);
    mirrored.scale.y = -2;
    return { all, mirrored };
  }

  /** What changes behind the windows after so many seconds: somebody switches a light, or a television flickers softly. */
  live(time: number): void {
    const { rooms } = this;
    if (!rooms) return;
    const [uv, paint] = [rooms.getAttribute('uv'), rooms.getAttribute('color')];
    for (const one of this.living) {
      if (one.kind === 'television') {
        // Slow waves that don't fit each other, never a flash.
        const light = 0.78 + 0.14 * Math.sin(time * 2.1 + one.seed * 50) + 0.1 * Math.sin(time * 3.7 + one.seed * 90);
        for (let k = 0; k < 4; k++) paint.setXYZ(one.first + k, light, light, light);
        paint.needsUpdate = true;
        continue;
      }
      const round = 9 + 16 * one.seed;
      const on = (time / round + one.seed * 7) % 1 < 0.6;
      if (on === one.on) continue;
      one.on = on;
      const [l, b, r, t] = on ? one.lit : one.dark;
      for (const [k, [u, v]] of (
        [
          [l, b],
          [r, b],
          [r, t],
          [l, t],
        ] as const
      ).entries())
        uv.setXY(one.first + k, u, v);
      uv.needsUpdate = true;
    }
  }
}
