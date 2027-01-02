import { bumps, scatter } from '@nablara/scene/pieces';
import { type BayState, CELLS, RATES } from '@nablara/sim/tides';

/** Heights: one scene unit is 9 m. Along the bay it is 100 km. */
export const [TALL, ALONG] = [1 / 9, 1e-5];
/** Where the solver's bay ends. The water goes on to the cliff, one unit further. */
export const END = 1.05;
export const LAST = END + 1;
/** Here the bay is cut open. Its cliff stands at the back, and behind the narrow land the open sea goes on. */
export const [FRONT, BACK, OUTER] = [0.75, -1.3, -2.45];
/** The ground of the sea, and the mud at the end of the bay, which big tides leave dry. */
export const [BED, MUD] = [-1.38, -0.62];
/** How low the ground is cut open. */
export const BASE = BED - 0.36;
/** How wide a cliff is from its foot to its top. */
const STEEP = 0.2;

export const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export const mouthOf = (long: number): number => END - long * ALONG;

/** How high the water stands in the bay, in the scene. Outside, it is as high as the sea. */
export function levelAt(s: Pick<BayState, 'high' | 'sea'>, long: number, x: number): number {
  const mouth = mouthOf(long);
  if (x <= mouth) return s.sea * TALL;
  // The numbers belong to the middles of the pieces.
  const at = ((x - mouth) / (END - mouth)) * CELLS - 0.5;
  const high = (i: number) => (i < 0 ? s.sea : (s.high[Math.min(CELLS - 1, i)] ?? 0));
  if (at < 0) return (s.sea + (high(0) - s.sea) * 2 * (at + 0.5)) * TALL;
  const i = Math.floor(at);
  return (high(i) + (high(i + 1) - high(i)) * (at - i)) * TALL;
}

/** How far inside the land a place is, in scene units. Below zero it is in the bay or in the sea. */
export function inland(x: number, z: number, long: number): number {
  const uneven = (p: number, salt: number) =>
    0.3 * (bumps(p * 1.7, 0, salt) - 0.5) + 0.12 * (bumps(p * 6, 0, salt + 1) - 0.5);
  const narrow = Math.min(BACK - z + uneven(x, 21), z - OUTER + uneven(x, 25), 0.7 * (x - mouthOf(long) - 0.04));
  return Math.max(narrow, x - LAST + 0.35 * uneven(z, 29));
}

/** In front of the cut lies a green valley, lower than the sea. It rises to wooded hills far behind the viewer. */
export function valley(x: number, z: number): number {
  const off = z - FRONT;
  const far = Math.hypot(0.55 * x, off);
  const rolls = bumps(x * 0.11, z * 0.11, 81) - 0.35;
  return (
    BASE +
    0.1 * smooth(0, 4, off) * (bumps(x * 0.5, z * 0.5, 83) - 0.5) +
    smooth(13, 30, far) * smooth(1, 9, off) * (1.9 + 3.6 * rolls) +
    smooth(28, 60, far) * smooth(1, 9, off) * 2.6
  );
}

/** How high the ground is at a place, in the scene. */
export function ground(x: number, z: number, long: number): number {
  const deep = inland(x, z, long);
  const mouth = mouthOf(long);
  const rise = smooth(Math.max(mouth + 0.1, END - 1.15), END - 0.25, x) * smooth(OUTER, BACK, z);
  // Water that runs off leaves little channels in the mud.
  const channels = 0.07 * Math.abs(2 * bumps(x * 1.1 + 0.3 * bumps(z * 3, x, 7), z * 3.1, 5) - 1);
  const floor = BED + (MUD - BED) * rise + rise * (channels - 0.05) + 0.14 * smooth(-0.45, 0, deep);
  if (deep <= 0) return floor;
  const top =
    1.6 +
    0.22 * (bumps(x * 1.2, z * 1.2, 11) - 0.5) -
    0.8 * (1 - smooth(mouth, mouth + 0.9, x)) +
    0.25 * smooth(0.4, 4, x - LAST) * bumps(x * 0.4, z * 0.4, 13);
  // A cliff with ledges.
  const share = deep / (STEEP * (0.8 + 0.5 * bumps(x * 4, z * 4, 15)));
  if (share >= 1) return top;
  const step = share + 0.06 * Math.sin(share * 15);
  return floor + (top - floor) * Math.min(1, step) ** 0.8;
}

/** The camera stays above this: over the land it stands high enough to look down into the bay. It rises there gently. */
export const hill = (x: number, z: number, long: number): number =>
  (2.85 * smooth(-1.3, 0, inland(x, z, long)) + 1.6 * smooth(0.6, 3.5, x - LAST)) *
    (1 - smooth(FRONT, FRONT + 1.3, z)) +
  Math.max(0, z > FRONT ? valley(x, z) + 0.5 : 0);

/** Rocks that stand alone in the bay, as the sea leaves them: x, z, how high their top is, and how wide. */
export const ROCKS = [
  [END - 0.52, -0.42, 1.42, 0.3],
  [END + 0.16, -0.5, 1.18, 0.23],
  [END + 0.56, -0.72, 0.42, 0.15],
] as const;
/** How far a rock reaches from its middle, at a share of its height and in a direction. */
export const reach = (n: number, share: number, turn: number): number =>
  (ROCKS[n]?.[3] ?? 0) *
  waist(share) *
  (0.6 + 0.6 * bumps(1.3 * Math.cos(turn) + 9 * n, 1.3 * Math.sin(turn) + 1.9 * share, 61)) *
  // Harder layers stand out a little further than the soft ones between them.
  (0.95 + 0.1 * bumps(18 * share, 5 * n + 0.6 * Math.cos(turn), 62));
/** How wide such a rock is at a height, as a share: narrow where the sea eats it, and overhanging above the highest water. */
export const waist = (share: number): number =>
  0.62 + 0.16 * (1 - smooth(0, 0.2, share)) + 0.5 * smooth(0.34, 0.6, share) - 0.2 * smooth(0.9, 1, share);

/** One tree: x, z and how tall. */
export type Tree = readonly [x: number, z: number, tall: number];
/** All trees on the land behind the bay. Where the land begins depends on the bay, so some of them stand there only in a long one. */
export const WOODS: readonly Tree[] = (() => {
  const long = 450e3;
  const mouth = mouthOf(long);
  const all: Tree[] = ROCKS.slice(0, 2).map(([x, z], n) => [x + 0.02, z - 0.02, 0.3 - 0.06 * n]);
  for (let i = 0; i < 700 && all.length < 64; i++) {
    const x = mouth + 0.45 + (LAST + 4 - mouth) * scatter(i, 51) ** 0.8;
    const z = x > LAST + 0.3 ? 0.5 - 4 * scatter(i, 52) : BACK - 0.3 - (BACK - OUTER - 0.6) * scatter(i, 52);
    if (inland(x, z, long) < 0.27 || Math.abs(z - 0.05) < 0.4) continue;
    if (all.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.27)) continue;
    // Every third is a bush between the trees.
    all.push([x, z, i % 3 === 0 ? 0.16 + 0.1 * scatter(i, 53) : 0.4 + 0.38 * scatter(i, 53) ** 1.4]);
  }
  return all;
})();
/** What is lower than this is a bush. */
export const BUSH = 0.27;
/** Where a tree has its foot, or nothing where it would stand in the sea. */
export function footOf([x, z]: Tree, n: number, long: number): number | null {
  const rock = n < 2 ? ROCKS[n] : undefined;
  if (rock) return rock[2] - 0.03;
  return inland(x, z, long) < 0.27 ? null : ground(x, z, long) - 0.02;
}

/** The boat, and the pole with the marks. */
export const BOAT = [END + 0.02, 0.32] as const;
export const POLE = [END - 0.82, FRONT + 0.05] as const;

/** Whether land or a rock stands between the eye and a place. */
export function behindLand(
  eye: readonly [number, number, number],
  at: readonly [number, number, number],
  long: number,
  water: (x: number) => number,
): boolean {
  const steps = 90;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const [x, y, z] = [0, 1, 2].map((n) => (eye[n] as number) + ((at[n] as number) - (eye[n] as number)) * t) as [
      number,
      number,
      number,
    ];
    if (z > FRONT || y > 2.7) continue;
    // A crown hides as much as a round thing above its stem.
    for (const [n, tree] of WOODS.entries()) {
      const [tx, tz, tall] = tree;
      if (Math.hypot(x - tx, z - tz) > 0.3 * tall) continue;
      const foot = footOf(tree, n, long);
      if (foot !== null && y < foot + tall && y > foot + 0.25 * tall) return true;
    }
    if (y > 2.1) continue;
    // Nobody sees through land, and not through water that lies in between.
    if (y < ground(x, z, long) || y < water(x)) return true;
    for (const [rx, rz, top, wide] of ROCKS)
      if (y < top && Math.hypot(x - rx, z - rz) < wide * waist((y - MUD) / (top - MUD))) return true;
  }
  return false;
}

/**
 * The angle from the Sun to the Moon after so many seconds, for a year that begins with a full moon. The tides of Moon and Sun come at their own
 * rates, two in a day each. So the Moon falls behind the Sun by half of the difference.
 */
export const moonAngle = (time: number): number => Math.PI + ((RATES.sun - RATES.moon) * time) / 2;

/** So fast the Moon's shape may change, rad for each second of the tide. */
const TURNS = Math.PI / (9 * 3600);
/**
 * The angle that is shown `since` seconds after `angle` was. Without the Sun it stays. Switched on again, the Sun brings the Moon to its right shape
 * within some hours, and not at once.
 */
export function angleAfter(angle: number, time: number, since: number, sun: boolean): number {
  if (!sun) return angle;
  const off = moonAngle(time) - angle;
  const most = Math.max(0, since) * TURNS;
  return angle + Math.min(most, Math.max(-most, Math.atan2(Math.sin(off), Math.cos(off))));
}
