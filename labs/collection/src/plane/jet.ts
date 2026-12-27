import type { Point } from '@nablara/scene/pieces';
import { BufferAttribute, BufferGeometry, CylinderGeometry, LatheGeometry, Vector2 } from 'three';

/*
 * An airliner of our own, 1.6 units long, that looks toward +x. The solver has the same body and wings in pieces, so their outline
 * has to stay as it is there. The wings and the tail are one skin each, from a soft hollow at the body out to the tip.
 */

/** Half as thick as the body is, from the tail to the nose, and how high its middle lies there. */
const BODY = [
  [-0.845, 0],
  [-0.84, 0.012],
  [-0.8, 0.035],
  [-0.68, 0.066],
  [-0.52, 0.096],
  [-0.36, 0.114],
  [-0.2, 0.12],
  [0.15, 0.12],
  [0.5, 0.12],
  [0.6, 0.116],
  [0.68, 0.104],
  [0.745, 0.083],
  [0.785, 0.055],
  [0.805, 0.026],
  [0.81, 0],
] as const;
export function thick(x: number): number {
  let i = 1;
  while (i < BODY.length - 2 && x > (BODY[i + 1]?.[0] ?? 0)) i++;
  if (x < BODY[1][0]) i = 0;
  const [[x0, r0], [x1, r1]] = [BODY[i], BODY[i + 1]] as [readonly [number, number], readonly [number, number]];
  const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  // The tip of the nose is round, and everything between is smooth.
  if (i === BODY.length - 2) return r0 * Math.sqrt(1 - t * t);
  const slope = (k: number) => {
    const [a, b] = [BODY[Math.max(1, k - 1)], BODY[Math.min(BODY.length - 2, k + 1)]];
    return a && b && b !== a ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
  };
  const [s, u] = [t * t * (3 - 2 * t), t * (1 - t) * (x1 - x0)];
  return i ? r0 + (r1 - r0) * s + u * ((1 - t) * slope(i) - t * slope(i + 1)) : r1 * Math.sqrt(t);
}
/** The tail points up a little, so that the belly doesn't touch the runway. */
export const middle = (x: number): number => 0.26 * Math.max(0, -0.3 - x) ** 2;
/** A place on the body, or so much outside it. `turn` is counted from straight up. */
const onBody = (x: number, turn: number, out = 0): Point => [
  x,
  middle(x) + (thick(x) + out) * Math.cos(turn),
  (thick(x) + out) * Math.sin(turn),
];

/** Whether a point and the next one in its row lie in the same place. */
const same = (row: readonly Point[] | undefined, i: number) => {
  const [a, b] = [row?.[i], row?.[i + 1]];
  return a !== undefined && b !== undefined && a.every((v, k) => Math.abs(v - (b[k] ?? 0)) < 1e-9);
};
/** A smooth skin over rows of points, all with the same number. `over` turns it inside out. */
function skin(rows: readonly (readonly Point[])[], over = false): BufferGeometry {
  const wide = rows[0]?.length ?? 0;
  const index: number[] = [];
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i + 1 < wide; i++) {
      const [a, b, c, d] = [j * wide + i, j * wide + i + 1, (j + 1) * wide + i + 1, (j + 1) * wide + i];
      // Where a row has shrunk to one point, half of the triangles have no size.
      if (!same(rows[j], i)) index.push(a, ...(over ? [c, b] : [b, c]));
      if (!same(rows[j + 1], i)) index.push(a, ...(over ? [d, c] : [c, d]));
    }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(rows.flat(2)), 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** One cut through a wing: how far out along it, how high there, where its front and back edges are, and how thick it is. */
interface Cut {
  out: number;
  high: number;
  front: number;
  back: number;
  thick: number;
  /** How far it leans over: 0 for flat, a quarter turn for upright. */
  lean?: number;
}
const AROUND = 20;
/** From the back edge over the top to the front and back along the underside: how far forward, and how thick there. */
const PROFILE = Array.from({ length: AROUND + 1 }, (_, i) => {
  const turn = (i / AROUND) * 2 * Math.PI;
  const q = (1 + Math.cos(turn)) / 2;
  // The usual shape: a round front edge, and a back edge that ends thin.
  const half = 5 * (0.2969 * Math.sqrt(q) - 0.126 * q - 0.3516 * q ** 2 + 0.2843 * q ** 3 - 0.1036 * q ** 4);
  const [fore, up] = [-0.4 * Math.cos(turn), Math.sin(turn)];
  const long = Math.hypot(fore, up);
  // Toward the thin back edge the soft hollow gets smaller and ends in a point.
  const less = Math.min(1, (1 - q) / 0.2) / long;
  return { q, half: Math.sign(up) * Math.max(0, half), fore: fore * less, up: up * less };
});

/**
 * A wing that grows out of the body. `cuts` begin at the body's middle. Within `soft` of the body the skin of the wing bends into that
 * of the body, so there is no edge between them. `side` is 1 or −1 for the wings, and 0 for the fin, which stands on top.
 */
function wing(cuts: readonly Cut[], side: -1 | 0 | 1, soft: number): BufferGeometry {
  const last = cuts.at(-1) as Cut;
  const cut = (out: number): Cut => {
    const i = Math.max(
      1,
      cuts.findIndex((c) => c.out >= out),
    );
    const [a, b] = [cuts[i - 1] as Cut, cuts[i] as Cut];
    const t = (out - a.out) / (b.out - a.out);
    const mix = (key: 'high' | 'front' | 'back' | 'thick') => a[key] + (b[key] - a[key]) * t;
    return { out, high: mix('high'), front: mix('front'), back: mix('back'), thick: mix('thick') };
  };
  const place = (x: number, out: number, up: number): Point => (side ? [x, up, side * out] : [x, out, up]);
  /** How far out the skin of the body is, at a place along it and so high. */
  const body = (x: number, up: number) => {
    const [r, mid] = [thick(x), middle(x)];
    return side ? Math.sqrt(Math.max(0, r * r - (up - mid) ** 2)) : mid + Math.sqrt(Math.max(0, r * r - up * up));
  };
  const at = (c: Cut, { q, half }: (typeof PROFILE)[number]) =>
    [c.front - (c.front - c.back) * q, half * c.thick * (c.front - c.back)] as const;
  const bend = [0, 0.12, 0.35, 0.65, 1];
  const starts = PROFILE.map((p) => {
    // Where this line of the wing meets the body.
    let out = side ? 0.1 : thick(-0.6);
    let c = cut(out);
    for (let i = 0; i < 12; i++) {
      const [x, up] = at(c, p);
      out = body(x, c.high + up);
      c = cut(out);
    }
    return out;
  });
  const near = bend.map((t) =>
    PROFILE.map((p, i): Point => {
      const out = starts[i] as number;
      const [meet, beyond] = [cut(out), cut(out + soft)];
      const [mx, mu] = at(meet, p);
      const [bx, bu] = at(beyond, p);
      const [sx, su] = [mx + soft * p.fore, meet.high + mu + soft * p.up];
      const mix = (a: number, b: number, c: number) => a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t * t;
      // It starts a hair inside the body, so that no light comes through between them.
      const down = 0.0005 * (1 - t) ** 2;
      return place(
        mix(sx, mx, bx),
        mix(body(sx, su), out, out + soft) - down,
        mix(su, meet.high + mu, beyond.high + bu),
      );
    }),
  );
  const farthest = Math.max(...starts) + soft;
  const outer = cuts
    .filter(({ out }, i) => out > farthest + 0.01 || i === cuts.length - 1)
    .map((c) =>
      PROFILE.map((p): Point => {
        const [x, up] = at(c, p);
        const lean = c.lean ?? 0;
        return place(x, c.out - up * Math.sin(lean), c.high + up * Math.cos(lean));
      }),
    );
  // The tip is closed: all points of the last row lie on the line through its middle.
  const lean = last.lean ?? 0;
  const end = PROFILE.map((p): Point => {
    const x = last.front - (last.front - last.back) * (0.08 + 0.88 * p.q);
    const more = 0.3 * last.thick * (last.front - last.back);
    return place(x, last.out + more * Math.cos(lean), last.high + more * Math.sin(lean));
  });
  const shape = skin([...near, ...outer, end], side > 0);
  // At the body it has the body's own light and shade.
  const normal = shape.getAttribute('normal');
  for (const [i, [x, y, z]] of (near[0] as Point[]).entries()) {
    const [a, b] = [y - middle(x), z];
    const long = Math.hypot(a, b) || 1;
    normal.setXYZ(i, 0, a / long, b / long);
  }
  return shape;
}

/** Half a wing seen from above. Its last part bends up. */
const span = (out: number) => {
  const share = out / 0.323;
  if (share < 1) return { front: 0.2 - 0.143 * share, back: -0.2 - 0.008 * share };
  const rest = (out - 0.323) / 0.627;
  return { front: 0.057 - 0.277 * rest, back: -0.208 - 0.142 * rest };
};
const RISE = 0.085;
const LOW = -0.045;
const WING: readonly Cut[] = [
  ...[0, 0.16, 0.24, 0.323, 0.6, 0.88].map((out) => ({
    out,
    high: LOW + RISE * out,
    ...span(out),
    thick: 0.125 - 0.025 * Math.min(1, out / 0.6),
  })),
  // The upright tip: a bend, and then a small wing of its own.
  ...Array.from({ length: 5 }, (_, i) => {
    const t = (i + 1) / 5;
    const lean = RISE + t * 1.3;
    const r = 0.055;
    const out = 0.895 + r * (Math.sin(lean) - Math.sin(RISE));
    const high = LOW + RISE * 0.895 + r * (Math.cos(RISE) - Math.cos(lean));
    return { out, high, front: -0.197 - 0.036 * t, back: -0.338 - 0.012 * t, thick: 0.1, lean };
  }),
  { out: 0.957, high: 0.105, front: -0.262, back: -0.361, thick: 0.095, lean: 1.4 },
  { out: 0.966, high: 0.165, front: -0.315, back: -0.375, thick: 0.09, lean: 1.4 },
];
const FLAT_TAIL: readonly Cut[] = [
  { out: 0, high: 0.05, front: -0.58, back: -0.78, thick: 0.1 },
  { out: 0.18, high: 0.061, front: -0.665, back: -0.805, thick: 0.1 },
  { out: 0.35, high: 0.071, front: -0.745, back: -0.829, thick: 0.1 },
  { out: 0.36, high: 0.0716, front: -0.757, back: -0.83, thick: 0.08 },
];
const FIN: readonly Cut[] = [
  { out: 0, high: 0, front: -0.43, back: -0.76, thick: 0.1 },
  { out: 0.13, high: 0, front: -0.52, back: -0.779, thick: 0.1 },
  { out: 0.28, high: 0, front: -0.61, back: -0.804, thick: 0.1 },
  { out: 0.42, high: 0, front: -0.694, back: -0.828, thick: 0.095 },
  { out: 0.432, high: 0, front: -0.71, back: -0.83, thick: 0.08 },
];

/** Where the engines hang, under the wings and in front of them. */
const ENGINE = { x: 0.13, y: -0.112, z: 0.34 };
const pipe = (points: readonly (readonly [number, number])[], side: number, round = 24) =>
  new LatheGeometry(
    points.map(([r, x]) => new Vector2(r, x)),
    round,
  )
    .rotateZ(-Math.PI / 2)
    .translate(ENGINE.x, ENGINE.y, side * ENGINE.z);
/** An engine with a round lip that one can look into, and the mount that holds it under the wing. */
function engine(side: 1 | -1): BufferGeometry[] {
  const hull = pipe(
    [
      [0.034, -0.1],
      [0.04, -0.13],
      [0.059, -0.045],
      [0.066, 0.05],
      [0.064, 0.1],
      [0.059, 0.121],
      [0.054, 0.126],
      [0.05, 0.12],
      [0.049, 0.08],
    ],
    side,
  );
  const nose = pipe(
    [
      [0.016, 0.082],
      [0.012, 0.098],
      [0, 0.108],
    ],
    side,
    10,
  );
  const cone = pipe(
    [
      [0, -0.165],
      [0.018, -0.12],
      [0.02, -0.1],
    ],
    side,
    10,
  );
  // The mount: thin, from inside the engine up into the wing.
  const rows = [
    { y: -0.07, front: 0.2, back: 0.02, wide: 0.008 },
    { y: -0.05, front: 0.185, back: -0.03, wide: 0.007 },
    { y: -0.03, front: 0.12, back: -0.1, wide: 0.007 },
    { y: -0.014, front: 0.035, back: -0.13, wide: 0.007 },
  ].map(({ y, front, back, wide }) =>
    PROFILE.map(({ q, half }): Point => [front - (front - back) * q, y, side * ENGINE.z + 2 * half * wide]),
  );
  return [hull, nose, cone, skin(rows)];
}

/** A pane with round corners that lies on the body, a hair outside it. `out` and `turn` say where its middle is. */
function pane(x: number, turn: number, wide: number, high: number, square = 3.2): BufferGeometry {
  const rim = 12;
  const rows = [0, 1].map((far) =>
    Array.from({ length: rim + 1 }, (_, i): Point => {
      const a = (i / rim) * 2 * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const r = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square) * far;
      return onBody(x + (wide / 2) * r * c, turn + ((high / 2) * r * s) / thick(x), 0.0007);
    }),
  );
  return skin(rows);
}
/** One window of the cockpit, between two turns from straight up, with its own front and back at each. */
function screen(
  side: 1 | -1,
  [inner, outer]: readonly [number, number],
  [back0, front0]: readonly [number, number],
  [back1, front1]: readonly [number, number],
): BufferGeometry {
  const rows = Array.from({ length: 4 }, (_, j) => {
    const t = j / 3;
    const [back, front] = [back0 + (back1 - back0) * t, front0 + (front1 - front0) * t];
    return Array.from({ length: 4 }, (_, i) =>
      onBody(back + ((front - back) * i) / 3, side * (inner + (outer - inner) * t), 0.0008),
    );
  });
  return skin(rows, side > 0);
}

/** So many flat faces go around the body. */
const ROUND = 40;
/** `skin` is the part that is metal or plastic. */
export function jet(): { skin: BufferGeometry[]; glass: BufferGeometry[]; dark: BufferGeometry[] } {
  const sides = [1, -1] as const;
  const along = [
    ...[-0.845, -0.844, -0.84, -0.825, -0.8, -0.75, -0.68, -0.6, -0.52, -0.44, -0.36, -0.28, -0.2],
    ...[0.15, 0.5, 0.55, 0.6, 0.64, 0.68, 0.715, 0.745, 0.767, 0.785, 0.797, 0.805, 0.8085, 0.81],
  ];
  const body = skin(
    along.map((x) => Array.from({ length: ROUND + 1 }, (_, i) => onBody(x, (i / ROUND) * 2 * Math.PI))),
  );
  // The two ends of each ring lie on one line, and light falls on both alike.
  const normal = body.getAttribute('normal');
  for (let j = 0; j < along.length; j++) {
    const [a, b] = [(ROUND + 1) * j, (ROUND + 1) * j + ROUND];
    const sum = [0, 1, 2].map((k) => (normal.array[3 * a + k] ?? 0) + (normal.array[3 * b + k] ?? 0));
    const long = Math.hypot(...sum) || 1;
    for (const i of [a, b]) normal.setXYZ(i, ...(sum.map((v) => v / long) as [number, number, number]));
  }
  const turn = Math.acos(0.036 / 0.12);
  return {
    skin: [
      body,
      ...sides.flatMap((side) => [wing(WING, side, 0.035), wing(FLAT_TAIL, side, 0.016), ...engine(side)]),
      wing(FIN, 0, 0.022),
    ],
    glass: sides.flatMap((side) => [
      ...Array.from({ length: 21 }, (_, i) => pane(0.52 - i * 0.045, side * turn, 0.017, 0.027)),
      screen(side, [0.06, 0.52], [0.664, 0.722], [0.66, 0.716]),
      screen(side, [0.58, 0.98], [0.655, 0.715], [0.645, 0.7]),
      screen(side, [1.04, 1.34], [0.628, 0.692], [0.63, 0.672]),
    ]),
    // What closes an engine in front, behind its blades, and at its back.
    dark: sides.flatMap((side) =>
      [
        [0.05, 0.08],
        [0.036, -0.1],
      ].map(([r, x]) =>
        new CylinderGeometry(r, r, 0.004, 24)
          .rotateZ(Math.PI / 2)
          .translate(ENGINE.x + (x ?? 0), ENGINE.y, side * ENGINE.z),
      ),
    ),
  };
}
