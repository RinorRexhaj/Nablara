import { CARGO, SHIP, stackOf } from '@nablara/sim/float';

/** The ship in metres: x to its left and right, y up from its bottom, z along it. Its bow is at +200. */
export const [BOW, STERN, DECK, HALF] = [SHIP.long / 2, -SHIP.long / 2, SHIP.high, SHIP.wide / 2];
/** Between these the hull can be looked into. Its two ends are closed. */
export const [CLEAR_FROM, CLEAR_TO] = [-171, 148];
/** The bilge is round, m. */
const ROUND = 7;

const mix = (a: number, b: number, share: number) => a + (b - a) * Math.min(1, Math.max(0, share));
const smooth = (v: number) => {
  const share = Math.min(1, Math.max(0, v));
  return share * share * (3 - 2 * share);
};

/** Where the stem is at a height: it leans forward above the water. */
export const stem = (y: number): number => (y < 9 ? 181 + 0.2 * y : mix(182.8, BOW, ((y - 9) / (DECK - 9)) ** 1.4));

/**
 * Half as wide as the hull is at a place and a height. In the middle it is a box with round lower edges, as wide as in the solver. Forward
 * it gets sharp at the water and stays wide on deck. Aft it gets narrow low down, where the screws are, and ends in a flat plate.
 */
export function half(z: number, y: number): number {
  const v = Math.min(y, DECK) / DECK;
  const bilge = y < ROUND ? HALF - ROUND + Math.sqrt(ROUND ** 2 - (ROUND - Math.max(0, y)) ** 2) : HALF;
  const from = mix(66, 138, v ** 1.5);
  const s = Math.min(1, Math.max(0, (z - from) / (stem(y) - from)));
  const fore = (1 - s ** mix(1.75, 2.5, v ** 2)) ** mix(1, 0.62, v ** 2);
  const a = Math.min(1, Math.max(0, (-95 - z) / 105));
  const end = 0.93 * smooth((y - 6) / 13);
  return bilge * fore * (1 - (1 - end) * a ** 2.1);
}

/**
 * Where the water meets the hull at its two sides, m to the left and right of the middle of the ship, when it leans to the right and its
 * bottom lies `deep` under the middle of the water. `water` says how high the water stands at a place, seen from there.
 */
export function waterline(z: number, lean: number, deep: number, water: (x: number) => number): [number, number] {
  const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
  return [-1, 1].map((side) => {
    let y = deep;
    let x = 0;
    // Half steps, because the hull's side is far from upright at its ends.
    for (let i = 0; i < 14; i++) {
      const out = side * half(z, Math.min(DECK, Math.max(0, y)));
      // The ship turns about the place where the middle of its width meets the water.
      x = out * cos + (y - deep) * sin;
      y += 0.5 * (deep + (water(x) + out * sin) / cos - y);
    }
    return x;
  }) as [number, number];
}

/** The size of a drawn box, m. It stands for two containers side by side, 40 feet long, so for four of the 20-foot ones that people count. */
export const BOX = { wide: 4.86, high: 2.78, long: 12.2 };
/** From the middle of one box to the next, across, upward and along the ship, m. */
export const [PITCH, TIER, GAP] = [4.96, 2.94, 13.4] as const;
export const [ACROSS, TIERS] = [12, 17] as const;
/** The lowest boxes stand this high. */
export const FLOOR = 2;
/** The middles of the bays, m. The bridge and the funnel stand between the three blocks. */
const block = (from: number, many: number) => Array.from({ length: many }, (_, i) => from + (i + 0.5) * GAP);
const BLOCKS = [block(-166, 3), block(-98, 12), block(80, 5)] as const;
export const BAYS: readonly number[] = BLOCKS.flat();
/** The gaps between bays, where frames hold the boxes on deck. */
export const GAPS: readonly number[] = BLOCKS.flatMap((bays) => bays.slice(1).map((z) => z - GAP / 2));
export const BRIDGE = 71.5;
export const FUNNEL = -112;
/** The ship can be cut open here: in a gap between two bays near the middle, just behind the frame, so that one looks at the boxes. */
export const CUT = (GAPS[7] as number) - 0.54;

export interface Slot {
  bay: number;
  column: number;
  tier: number;
  x: number;
  y: number;
  z: number;
}
/** Every place for a drawn box, in the order in which they are filled: from the bottom up, and always whole rows across the ship. */
export const SLOTS: readonly Slot[] = Array.from({ length: TIERS }, (_, tier) => {
  const y = FLOOR + tier * TIER;
  return BAYS.map((z, bay) => ({ z, bay, order: (bay * 7) % BAYS.length }))
    .sort((a, b) => a.order - b.order)
    .flatMap(({ z, bay }) =>
      Array.from({ length: ACROSS }, (_, column) => ({
        bay,
        column,
        tier,
        x: (column - (ACROSS - 1) / 2) * PITCH,
        y: y + BOX.high / 2,
        z,
      })).filter(({ x }) =>
        [-1, 1].every((end) => half(z + (end * BOX.long) / 2, Math.min(DECK, y)) >= Math.abs(x) + BOX.wide / 2 + 0.3),
      ),
    );
}).flat();

/** How many of the places are filled. The solver says how high the containers are stacked, and the drawn ones reach as high. */
export function filled(boxes: number): number {
  if (boxes <= 0) return 0;
  const high = (stackOf(boxes) - 4) / TIER / ((stackOf(CARGO.most) - 4) / TIER / TIERS);
  const whole = Math.floor(high + 1e-9);
  const below = SLOTS.filter(({ tier }) => tier < whole).length;
  const next = SLOTS.filter(({ tier }) => tier === whole);
  // Whole bays, or it would look as if one side were heavier.
  const bays = new Set(next.slice(0, Math.round((high - whole) * next.length)).map(({ bay }) => bay));
  return below + next.filter(({ bay }) => bays.has(bay)).length;
}
/** How many containers one drawn box stands for. */
export const EACH = CARGO.most / SLOTS.length;
