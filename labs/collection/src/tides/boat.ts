import type { Point } from '@nablara/scene/pieces';
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, TorusGeometry } from 'three';
import { bar, painted } from '../shared/shapes.ts';

/** From the stern to the bow, in scene units. The water line is at 0. */
const [STERN, BOW] = [-0.44, 0.52];
const share = (x: number) => (x - STERN) / (BOW - STERN);
/** Half its width, how high its side is, and how deep its keel lies, along its length. */
const half = (x: number) =>
  0.155 * (1 - Math.max(0, (share(x) - 0.42) / 0.58) ** 2.3) * (0.86 + 0.14 * Math.min(1, 4 * share(x)));
const side = (x: number) => 0.085 + 0.1 * Math.max(0, share(x) - 0.25) ** 1.8;
const keel = (x: number) => -0.085 + 0.2 * Math.max(0, (share(x) - 0.72) / 0.28) ** 2.2;

const [ALONG, ROUND] = [18, 6];
/** The skin of the hull between two heights: 0 at the keel and 1 at its edge. */
function skin(from: number, to: number): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i <= ALONG; i++)
      for (let j = 0; j <= ROUND; j++) {
        const x = STERN + ((BOW - STERN) * i) / ALONG;
        const up = from + ((to - from) * j) / ROUND;
        // The stem leans forward, and the frames are full below and upright above.
        const wide = half(x - 0.05 * (1 - up) * share(x) ** 3) * Math.min(1, up * 2.2) ** 0.55;
        at.push(x - 0.07 * (1 - up) * share(x) ** 4, keel(x) + (side(x) - keel(x)) * up, s * wide);
        if (i === ALONG || j === ROUND) continue;
        const a = (s > 0 ? (ALONG + 1) * (ROUND + 1) : 0) + i * (ROUND + 1) + j;
        const [b, c, d] = [a + ROUND + 1, a + 1, a + ROUND + 2];
        index.push(...(s > 0 ? [a, b, c, c, b, d] : [a, c, b, c, d, b]));
      }
  return finish(at, index);
}
/** A level between both sides, this much lower than their edge. */
function deck(less: number): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= ALONG; i++) {
    const x = STERN + ((BOW - STERN) * i) / ALONG;
    const wide = Math.max(0, half(x) - 0.004);
    at.push(x, side(x) - less, -wide, x, side(x) - less, wide);
    if (i < ALONG) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  return finish(at, index);
}
function stern(): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= ROUND; j++) {
    const up = j / ROUND;
    const [y, wide] = [keel(STERN) + (side(STERN) - keel(STERN)) * up, half(STERN) * Math.min(1, up * 2.2) ** 0.55];
    at.push(STERN, y, -wide, STERN, y, wide);
    if (j < ROUND) index.push(2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 1, 2 * j + 3, 2 * j + 2);
  }
  return finish(at, index);
}
function finish(at: number[], index: number[]): BufferGeometry {
  const made = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
  made.computeVertexNormals();
  return made;
}
const box = (wide: number, high: number, long: number, x: number, y: number, z = 0) =>
  new BoxGeometry(wide, high, long).translate(x, y + high / 2, z);

/** A small fishing boat, made of its frames: a hull with a raised bow, a wheelhouse, a mast with a boom, and crates on deck. */
export function fishingBoat(): BufferGeometry {
  const edge = (s: number): Point[] =>
    Array.from({ length: 10 }, (_, i) => {
      const x = STERN + ((BOW - 0.01 - STERN) * i) / 9;
      return [x, side(x), s * half(x)] as Point;
    });
  const rails = [-1, 1].flatMap((s) =>
    edge(s)
      .slice(1)
      .map((to, i) => bar(edge(s)[i] as Point, to, 0.008, 5)),
  );
  const fore = [0.28, 0.36, 0.44, 0.5];
  const fence = [-1, 1].flatMap((s) =>
    fore.flatMap((x, i) => {
      const top = (v: number): Point => [v, side(v) + 0.07, s * half(v)];
      const posts = [bar([x, side(x), s * half(x)], top(x), 0.003, 4)];
      const next = fore[i + 1];
      if (next) posts.push(bar(top(x), top(next), 0.003, 4));
      return posts;
    }),
  );
  const floor = side(0) - 0.035;
  const roof = floor + 0.2;
  return painted([
    ['#7d2f28', [skin(0, 0.5)]],
    ['#2f5d78', [skin(0.5, 0.92), stern()]],
    ['#e9ece6', [skin(0.92, 1), ...rails]],
    ['#8b7458', [deck(0.035)]],
    [
      '#eef0ea',
      [
        box(0.2, 0.2, 0.17, 0.06, floor),
        box(0.13, 0.085, 0.13, 0.205, floor + 0.01),
        new CylinderGeometry(0.014, 0.016, 0.34, 8).translate(-0.07, floor + 0.17, 0),
      ],
    ],
    ['#a33b2c', [box(0.24, 0.014, 0.2, 0.065, roof)]],
    [
      '#1f2c35',
      [
        box(0.006, 0.07, 0.135, 0.162, floor + 0.105),
        box(0.15, 0.065, 0.006, 0.065, floor + 0.108, 0.086),
        box(0.15, 0.065, 0.006, 0.065, floor + 0.108, -0.086),
        ...[-0.3, -0.12, 0.22].flatMap((x) =>
          [-1, 1].map((s) =>
            new TorusGeometry(0.022, 0.009, 5, 10).translate(x, side(x) - 0.045, s * (half(x) + 0.008)),
          ),
        ),
      ],
    ],
    [
      '#c9b48c',
      [
        bar([-0.07, floor + 0.07, 0], [-0.38, floor + 0.27, 0], 0.008, 6),
        bar([0.06, roof, 0], [0.06, roof + 0.16, 0], 0.005, 5),
        bar([-0.07, floor + 0.33, 0], [-0.38, floor + 0.27, 0], 0.002, 3),
        bar([-0.07, floor + 0.33, 0], [0.49, side(0.49), 0], 0.002, 3),
      ],
    ],
    ['#d98a2b', [box(0.075, 0.04, 0.06, -0.2, floor, 0.06), box(0.075, 0.04, 0.06, -0.21, floor + 0.04, 0.06)]],
    ['#4f7f8c', [box(0.075, 0.04, 0.06, -0.3, floor, 0.05), box(0.08, 0.03, 0.08, -0.34, floor, -0.06)]],
    ['#9aa3a3', fence],
  ]);
}
