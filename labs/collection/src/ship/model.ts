import { scatter } from '@nablara/scene/pieces';
import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, painted } from '../shared/shapes.ts';
import {
  ACROSS,
  BAYS,
  BOW,
  BOX,
  BRIDGE,
  CLEAR_FROM,
  CLEAR_TO,
  CUT,
  DECK,
  FLOOR,
  FUNNEL,
  filled,
  GAP,
  GAPS,
  HALF,
  half,
  PITCH,
  SLOTS,
  STERN,
  stem,
  TIER,
  TIERS,
} from './shape.ts';

/** Below this height the hull wears the red paint that keeps sea animals off. The full ship lies this deep, m. */
const PAINT_LINE = 14.6;
const PAINT = {
  hull: '#24506f',
  below: '#8e3a30',
  deck: '#7c5a50',
  frame: '#7a4038',
  floor: '#6b7278',
  white: '#eef0ec',
  glass: '#1c2a34',
  steel: '#aab2b6',
  funnel: '#24506f',
  boat: '#e8702a',
};
/** Heavy boxes are dark and light ones pale, so that they also differ without colour. */
export const HEAVY = ['#46586a', '#6d3f38', '#3f5f55', '#4a4f57'] as const;
export const LIGHT = ['#e6ddc6', '#cfd9dc', '#e9e6dc', '#d9d3b0'] as const;

type At = readonly [x: number, y: number, z: number];

/** A piece of the hull's side between two heights, smooth, seen from outside. */
function side(from: number, to: number, low: number, high: number, long: number, rows: number, left: boolean) {
  const at: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const s = left ? -1 : 1;
  const place = (u: number, v: number): At => {
    const y = low + (high - low) * v;
    // At the bow the points crowd together, and follow the stem.
    const end = to >= BOW ? stem(y) : to;
    const z = from + (end - from) * (to >= BOW ? 1 - (1 - u) ** 1.8 : u);
    return [s * half(z, y), y, z];
  };
  const e = 1e-3;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= long; i++) {
      const [u, v] = [i / long, j / rows];
      const [x, y, z] = place(u, v);
      at.push(x, y, z);
      const zz = Math.min(z, stem(y) - 0.5);
      const slopeZ = (half(zz + 0.2, y) - half(zz - 0.2, y)) / 0.4;
      const yy = Math.max(0.35, y);
      const slopeY = (half(zz, Math.min(DECK, yy + e)) - half(zz, yy - e)) / (Math.min(DECK, yy + e) - yy + e);
      const size = Math.hypot(1, slopeY, slopeZ);
      normal.push(s / size, -slopeY / size, -slopeZ / size);
      if (i === long || j === rows) continue;
      const a = j * (long + 1) + i;
      const quad = [a, a + long + 1, a + 1, a + 1, a + long + 1, a + long + 2];
      index.push(...(left ? quad.toReversed() : quad));
    }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(at, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setIndex(index);
}
/** Both sides and the flat bottom, from one place to another. */
function shell(from: number, to: number, long: number): BufferGeometry {
  const both = (low: number, high: number, rows: number) =>
    [true, false].map((left) => side(from, to, low, high, long, rows, left));
  const bottom = level(from, Math.min(to, stem(0)), 0, long);
  bottom.scale(1, -1, 1);
  const { index } = bottom;
  if (index) bottom.setIndex([...index.array].toReversed());
  return painted([
    [PAINT.below, [...both(0, 4, 4), ...both(4, PAINT_LINE, 4), bottom]],
    [PAINT.hull, both(PAINT_LINE, DECK, 5)],
  ]);
}
/** A flat floor that fills the hull at a height, seen from above. */
function level(from: number, to: number, y: number, long: number, less = 0): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= long; i++) {
    const z = from + (to - from) * (to >= stem(y) - 1 ? 1 - (1 - i / long) ** 1.8 : i / long);
    const x = Math.max(0, half(z, y) - less);
    at.push(-x, y, z, x, y, z);
    if (i < long) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  }
  const made = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
  made.computeVertexNormals();
  return made;
}
/** The hull's outline at a place, from the deck down and up again. */
function ring(z: number, less = 0, top = DECK): [number, number][] {
  const heights = [top, 20, 12, 7, 4.5, 2.5, 1.2, 0.4, 0].map((y) => Math.max(y, less));
  const right = heights.map((y): [number, number] => [Math.max(0, half(z, y) - less), y]);
  return [...right, ...right.toReversed().map(([x, y]): [number, number] => [-x, y])];
}
/** A plate across the ship. */
function across(z: number, less = 0, top = DECK): BufferGeometry {
  const shape = new Shape();
  for (const [i, [x, y]] of ring(z, less, top).entries()) i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  return new ShapeGeometry(shape).translate(0, 0, z);
}

/** How thick the double wall of the hull is, m. */
const WALL = 1.6;
/** The two walls and the floor of the hull where it is cut open, between two heights. */
function ringPlate(low: number, high: number): BufferGeometry {
  const steps = 14;
  const at = Array.from({ length: steps + 1 }, (_, i) => low + ((high - low) * i) / steps);
  const outer = at.map((y): [number, number] => [half(CUT, y), y]);
  const mirrored = (points: [number, number][]) => points.map(([x, y]): [number, number] => [-x, y]);
  const strip = (points: [number, number][]) => new ShapeGeometry(new Shape(points.map((p) => new Vector2(...p))));
  const flat = (parts: BufferGeometry[]) => mergeGeometries(parts).translate(0, 0, CUT - 0.03);
  if (low > 0) {
    const wall = [...outer, ...outer.toReversed().map(([x, y]): [number, number] => [x - WALL, y])];
    return flat([strip(wall), strip(mirrored(wall))]);
  }
  const inner = outer.map(([x, y]): [number, number] => [x - WALL, Math.max(WALL, y)]);
  return flat([strip([...outer, ...mirrored(outer).toReversed(), ...mirrored(inner), ...inner.toReversed()])]);
}

const box = (wide: number, high: number, long: number, x: number, y: number, z: number) =>
  new BoxGeometry(wide, high, long).translate(x, y + high / 2, z);

/** Bridge, funnel, masts, winches and boats. */
function above(): BufferGeometry {
  const [b, f] = [BRIDGE, FUNNEL];
  const windows = [36.5, 40, 43.5, 47, 50.5, 54].flatMap((y) => [
    box(38, 1, 0.3, 0, y, b + 6.1),
    box(38, 1, 0.3, 0, y, b - 6.1),
  ]);
  const winches = [-1, 1].flatMap((s) => [
    box(5, 3, 7, s * 9, DECK, 163),
    box(4, 2.4, 5, s * 6, DECK, 176),
    box(5, 3, 7, s * 15, DECK, -183),
    box(5, 3, 6, s * 5, DECK, -190),
  ]);
  return painted([
    [
      PAINT.white,
      [
        box(42, 24.5, 12, 0, DECK, b),
        box(61, 1, 9, 0, 57.2, b + 1),
        box(34, 4.6, 9.5, 0, 58.2, b),
        box(36, 0.8, 11, 0, 62.8, b),
        ...[-1, 1].flatMap((s) => [
          box(4, 3.4, 5, s * 28.4, 58.2, b + 1.5),
          bar([s * 21, 47, b], [s * 28.5, 57.2, b], 0.7, 6),
        ]),
        bar([0, 63, b], [0, 77, b], 0.6, 8),
        bar([-5, 71, b], [5, 71, b], 0.35, 6),
        box(7, 0.9, 1, 0, 67.5, b + 1.4),
        // Behind the bow stands a mast with a light.
        bar([0, DECK, 184], [0, DECK + 19, 184], 0.55, 8),
        bar([-3, DECK + 13, 184], [3, DECK + 13, 184], 0.3, 6),
        box(30, 13, 12, 0, DECK, f),
      ],
    ],
    [
      PAINT.glass,
      [
        box(34.3, 1.9, 9.8, 0, 60, b),
        ...windows,
        ...[-1, 1].map((s) => box(4.2, 1.5, 5.2, s * 28.4, 59.4, b + 1.5)),
        ...[-1, 1].map((s) => box(7.2, 1.2, 8.2, s * 8, DECK + 28, f)),
      ],
    ],
    [PAINT.funnel, [-1, 1].map((s) => box(7, 15.5, 8, s * 8, DECK + 13, f))],
    [
      PAINT.steel,
      [
        ...winches,
        ...[-1, 1].flatMap((s) => [
          bar([s * 6.5, 60, f], [s * 6.5, 65, f], 1, 8),
          bar([s * 9.5, 60, f], [s * 9.5, 64, f], 0.8, 8),
        ]),
      ],
    ],
    [
      PAINT.boat,
      [-1, 1].map((s) => new CylinderGeometry(1.7, 1.7, 9, 8).rotateX(Math.PI / 2).translate(s * 23.6, DECK + 7, b)),
    ],
  ]);
}
/** The frames that hold the boxes on deck, three boxes high. */
function frames(): BufferGeometry {
  const high = 9;
  const parts = GAPS.flatMap((z) => {
    const wide = Math.min(HALF - 0.6, half(z, DECK) - 0.6);
    const posts = Math.round(wide / 5.5);
    return [
      ...Array.from({ length: 2 * posts + 1 }, (_, i) => box(0.6, high, 0.7, ((i - posts) / posts) * wide, DECK, z)),
      ...[2.9, 5.9, 8.8].map((y) => box(2 * wide, 0.35, 0.9, 0, DECK + y, z)),
    ];
  });
  return painted([[PAINT.frame, parts]]);
}

/** Rails and the lines that mark the outside of the clear part. */
function lines(): { rails: BufferGeometry; marks: BufferGeometry } {
  const of = (ends: readonly At[]) =>
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute(ends.flat(), 3));
  const along = (from: number, to: number, y: number, up: number, many: number, out = 0): At[] =>
    [-1, 1].flatMap((s) =>
      Array.from({ length: many }, (_, i) =>
        [i, i + 1].map((k): At => {
          const z = from + ((to - from) * k) / many;
          return [s * (half(Math.min(z, stem(y) - 0.05), y) + out), y + up, z];
        }),
      ).flat(),
    );
  const posts = (from: number, to: number, many: number): At[] =>
    [-1, 1].flatMap((s) =>
      Array.from({ length: many + 1 }, (_, i): At[] => {
        const z = from + ((to - from) * i) / many;
        const x = s * half(Math.min(z, stem(DECK) - 0.05), DECK);
        return [
          [x, DECK, z],
          [x, DECK + 1.3, z],
        ];
      }).flat(),
    );
  const back = half(STERN, DECK);
  const rails: At[] = [
    ...[0.7, 1.3].flatMap((up) => [
      ...along(STERN, BOW - 0.5, DECK, up, 90),
      [-back, DECK + up, STERN] as At,
      [back, DECK + up, STERN] as At,
    ]),
    ...posts(STERN, BOW - 1, 80),
  ];
  const cross = (z: number): At[] => {
    const all = ring(z);
    return all.slice(1).flatMap(([x, y], i): At[] => {
      const [a, b] = all[i] ?? [0, 0];
      return [
        [a, b, z],
        [x, y, z],
      ];
    });
  };
  const marks: At[] = [
    ...along(CLEAR_FROM, CLEAR_TO, DECK, 0, 60, 0.05),
    ...along(CLEAR_FROM, CLEAR_TO, PAINT_LINE, 0, 60, 0.05),
    ...along(CLEAR_FROM, CLEAR_TO, 0, 0, 40),
    ...[CLEAR_FROM, -105, -45, 5, 62, 80, CLEAR_TO].flatMap(cross),
  ];
  return { rails: of(rails), marks: of(marks) };
}

/** The ribbed steel of a container, in grey, so that each can have its own colour. */
function ribbed(): DataTexture {
  const [w, h] = [128, 32];
  const pixels = new Uint8Array(w * h * 4).fill(255);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const edge = i < 3 || i > w - 4 || j < 2 || j > h - 3;
      const rib = i % 6 < 3 ? 255 : 212;
      pixels.fill(edge ? 188 : rib, (j * w + i) * 4, (j * w + i) * 4 + 3);
    }
  const map = new DataTexture(pixels, w, h);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
/** How the six faces of a box stand: which way they look, and then two ways along the face. */
const FACES = {
  right: [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  left: [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  top: [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  front: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  back: [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
} as const;

/**
 * The containers. Only faces that can be seen are drawn, all in one piece. Between two bays there is little room, so there it is the ends of
 * the outer boxes and of the upper ones, and a dark sheet behind them.
 */
export class Load extends Mesh<BufferGeometry, MeshLambertMaterial> {
  /** Places that hold a box now, and how many of them are heavy. */
  filled = 0;
  heavy = 0;
  private shown = '';

  constructor(material: MeshLambertMaterial) {
    super(new BufferGeometry(), material);
    this.frustumCulled = false;
    this.castShadow = this.receiveShadow = true;
  }
  /** `top` is 1 with the heavy ones on top, 0 with them at the bottom, and between that when they are mixed. */
  show(boxes: number, top: number): void {
    const wanted = `${boxes} ${top}`;
    if (wanted === this.shown) return;
    this.shown = wanted;
    const count = filled(boxes);
    const key = (bay: number, column: number, tier: number) => (tier * BAYS.length + bay) * ACROSS + column;
    const there = new Uint8Array(BAYS.length * ACROSS * (TIERS + 1));
    const now = SLOTS.slice(0, count);
    for (const { bay, column, tier } of now) there[key(bay, column, tier)] = 1;
    const has = (bay: number, column: number, tier: number) =>
      bay >= 0 && bay < BAYS.length && column >= 0 && column < ACROSS && there[key(bay, column, tier)] === 1;
    /** Whether the bay next to it, in front or behind, is so far away that one can look between them. */
    const apart = (bay: number, way: number) => Math.abs((BAYS[bay + way] ?? 1e3) - (BAYS[bay] as number)) > 14;

    const [at, normal, uv, paint, index]: number[][] = [[], [], [], [], []];
    const face = (which: keyof typeof FACES, [x, y, z]: At, size: At, color: Color, ribs = 1) => {
      const [out, u, v] = FACES[which];
      const first = (at as number[]).length / 3;
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const place = [x, y, z].map(
          (middle, n) =>
            middle + ((size[n] as number) / 2) * ((out[n] as number) + a * (u[n] as number) + b * (v[n] as number)),
        );
        at?.push(...place);
        normal?.push(...out);
        uv?.push(((a + 1) / 2) * ribs, (b + 1) / 2);
        paint?.push(color.r, color.g, color.b);
      }
      index?.push(first, first + 1, first + 2, first, first + 2, first + 3);
    };
    const size: At = [BOX.wide, BOX.high, BOX.long];
    const [dark, pale] = [HEAVY, LIGHT].map((all) => all.map((one) => new Color(one))) as [Color[], Color[]];
    const color = new Color();
    const cut = BAYS.findIndex((z) => z > CUT) - 1;
    let heavy = 0;
    for (const [n, { bay, column, tier, x, y, z }] of now.entries()) {
      const share = count > 1 ? n / (count - 1) : 0;
      const rank = top === 0.5 ? scatter(n, 3) : top > 0.5 ? 1 - share : share;
      const isHeavy = rank < 0.4;
      if (isHeavy) heavy++;
      color
        .copy((isHeavy ? dark : pale)[Math.floor(4 * scatter(n, 9))] as Color)
        .multiplyScalar(0.92 + 0.16 * scatter(n, 8));
      if (!has(bay, column + 1, tier)) face('right', [x, y, z], size, color);
      if (!has(bay, column - 1, tier)) face('left', [x, y, z], size, color);
      if (!has(bay, column, tier + 1)) face('top', [x, y, z], size, color);
      const edge = column < 2 || column > ACROSS - 3 || !has(bay, column, tier + 2);
      const onDeck = y > DECK - 3;
      for (const [which, way] of [
        ['front', 1],
        ['back', -1],
      ] as const)
        if (apart(bay, way) || (onDeck && (edge || !has(bay + way, column, tier))) || (bay === cut && way === 1))
          face(which, [x, y, z], size, color);
    }
    // The dark between two bays on deck.
    const shade = new Color('#1b2126');
    for (const [bay, z] of BAYS.entries()) {
      if (apart(bay, 1)) continue;
      let tier = 0;
      while (has(bay, 5, tier) && has(bay + 1, 5, tier)) tier++;
      const high = FLOOR + tier * TIER - 0.6 - DECK;
      if (high > 0) {
        const wide = PITCH * ACROSS - 2.4 * PITCH;
        for (const which of ['front', 'back'] as const)
          face(
            which,
            [0, DECK + high / 2, z + GAP / 2],
            [Math.min(wide, 2 * half(z + 10, DECK) - 12), high, 0],
            shade,
            0,
          );
      }
    }
    [this.filled, this.heavy] = [count, heavy];
    this.visible = count > 0;
    this.geometry.dispose();
    this.geometry = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(at as number[], 3))
      .setAttribute('normal', new Float32BufferAttribute(normal as number[], 3))
      .setAttribute('uv', new Float32BufferAttribute(uv as number[], 2))
      .setAttribute('color', new Float32BufferAttribute(paint as number[], 3))
      .setIndex(index as number[]);
  }
}

export interface Vessel {
  /** In metres, with its bottom at y = 0. */
  whole: Group;
  load: Load;
  /** The steel where it is cut open. A real hull has two walls too. */
  section: Mesh;
}

/** A container ship of our own, like the largest there are. No name, no flag and no company is on it. */
export function vessel(): Vessel {
  const whole = new Group();
  const paint = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  // The side away from you is solid, and you see its inner face. The side near you is clear. Each piece of the hull decides that by itself,
  // from whether its front or its back is seen, so nothing jumps while the ship turns.
  const far = new MeshLambertMaterial({ vertexColors: true, side: BackSide });
  const near = new MeshLambertMaterial({
    vertexColors: true,
    side: FrontSide,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const clear = shell(CLEAR_FROM, CLEAR_TO, 40);
  const inner = new Mesh(clear, far);
  inner.castShadow = true;
  const glass = new Mesh(clear, near);
  glass.renderOrder = 4;

  const bulb = new SphereGeometry(1, 20, 14).scale(4.6, 4.9, 15).translate(0, 5.4, 179);
  const ends = new Mesh(
    painted([
      [PAINT.deck, [level(CLEAR_TO, BOW, DECK, 24), level(STERN, CLEAR_FROM, DECK, 6)]],
      [PAINT.hull, [across(STERN)]],
      [PAINT.floor, [across(CLEAR_TO), across(CLEAR_FROM), level(CLEAR_FROM, CLEAR_TO, FLOOR - 0.4, 40, 0.3)]],
      [PAINT.floor, GAPS.map((z) => across(z, 0.4))],
      [PAINT.below, [bulb]],
    ]),
    paint,
  );
  const [bow, stern] = [shell(CLEAR_TO, BOW, 26), shell(STERN, CLEAR_FROM, 12)].map((shape) => new Mesh(shape, paint));
  const [top, holds] = [new Mesh(above(), paint), new Mesh(frames(), paint)];
  for (const mesh of [ends, bow, stern, top, holds] as Mesh[]) {
    mesh.castShadow = mesh.receiveShadow = true;
    whole.add(mesh);
  }
  const { rails, marks } = lines();
  const thin = new LineBasicMaterial({ color: 0xe6ebec, transparent: true, opacity: 0.8 });
  const edge = new LineBasicMaterial({ color: 0x14303f, transparent: true, opacity: 0.75 });
  const outside = new LineSegments(marks, edge);
  outside.renderOrder = 5;
  const ribs = new MeshLambertMaterial({ map: ribbed(), vertexColors: true, shadowSide: DoubleSide });
  const load = new Load(ribs);
  whole.add(inner, glass, new LineSegments(rails, thin), outside, load);
  const section = new Mesh(
    painted([
      [PAINT.below, [ringPlate(0, PAINT_LINE)]],
      [PAINT.hull, [ringPlate(PAINT_LINE, DECK)]],
    ]),
    new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
  );
  whole.add(section);
  return { whole, load, section };
}
