import { STORM, type StormState } from '@nablara/sim/lightning';
import { airlinerSkin, fieldAround, skinCharges } from '@nablara/sim/skin';

type Way = readonly [x: number, y: number, z: number];
/** Twelve squares of the solver are one scene unit, which is 300 m. */
export const CELL = 1 / 12;
export const UNIT = STORM.cell / CELL;
const { wide: W, high: H } = STORM;

/** The arrows of a row are this far apart. In the slice with the lightning the rows are half as far apart. */
export const STEP = 0.75;
/** The rows reach this far to both sides, and near their ends the arrows are shorter. So none comes or goes all at once. */
export const REACH = 3.75;
const SHORTER = 0.5;
/** Other rows of arrows stand in front of the slice, and behind it. */
const LAYERS = [-1.8, 0.9];

/** Arrows at one height, one behind the other along the flight. */
export interface Row {
  y: number;
  z: number;
  /** Every other row stands half a step aside, so that the arrows don't hide one another. */
  aside: number;
}

/**
 * The rows, for a plane that flies `up` high. One in the slice goes right through its cabin. Those beside the slice stand higher and
 * lower, or it would look as if their arrows were in the cabin.
 */
export function rows(up: number): Row[] {
  const all: Row[] = [];
  const add = (z: number, apart: number, from: number, first: number) => {
    for (let k = Math.ceil((0.35 - from) / apart); from + k * apart < (H - 1) * CELL - 0.6; k++)
      all.push({ y: from + k * apart, z, aside: (Math.abs(k) + first) % 2 ? STEP / 2 : 0 });
  };
  add(0, STEP / 2, up, 0);
  for (const [n, z] of LAYERS.entries()) add(z, STEP, up + STEP / 2, n);
  return all;
}

/**
 * Where the arrows of a row stand, after the plane has flown so many units over the land. They stand still above the land, so to a
 * viewer who flies along they move back. A new one comes in front whenever one has gone at the back.
 */
export function along(flown: number, aside: number, put: (x: number, full: number) => void): void {
  const first = -REACH + ((((aside - flown + REACH) % STEP) + STEP) % STEP);
  for (let x = first; x < REACH; x += STEP) put(x, Math.min(1, (REACH - Math.abs(x)) / SHORTER));
}

/** How far around the plane its metal bends the field, and how close together that is worked out. */
const [AROUND, FINE] = [2, 0.05];

/**
 * The calm field along each row, by how far in front of the plane a place is. The field is 1 where there is no plane. It never changes
 * while the plane flies, so it is worked out only once.
 */
export function calm(rows: readonly Row[], up: number): (row: number, ahead: number) => Way {
  const skin = airlinerSkin();
  const charges = skinCharges(skin);
  const many = Math.round((2 * AROUND) / FINE);
  const lines = rows.map(({ y, z }) =>
    // Further to the side than this, the plane changes the field by less than a hundredth.
    Math.abs(z) > 1
      ? null
      : Array.from({ length: many + 1 }, (_, i) => fieldAround([i * FINE - AROUND, y - up, z], skin, charges)),
  );
  return (row, ahead) => {
    const at = (ahead + AROUND) / FINE;
    const i = Math.floor(at);
    const [a, b] = [lines[row]?.[i], lines[row]?.[i + 1]];
    if (!a || !b) return EVEN;
    const t = at - i;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
}
export const EVEN: Way = [0, 1, 0];

/** The voltage anywhere in the slice, between the middles of the solver's squares too. */
function voltage(volts: StormState['volts'], column: number, row: number): number {
  const x = Math.min(W - 1.001, Math.max(0, column));
  const y = Math.min(H - 1.001, Math.max(0, row));
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b, k] = [x - i, y - j, j * W + i];
  const [low, up] = [k, k + W].map((n) => (volts[n] as number) * (1 - a) + (volts[n + 1] as number) * a) as [
    number,
    number,
  ];
  return low * (1 - b) + up * b;
}

/** The field in the slice, as the solver has it, with the lightning in it. It points from plus to minus: here the ground is plus. */
export function inSlice(volts: StormState['volts'], x: number, y: number): Way {
  const [column, row] = [x / CELL + (W - 1) / 2, y / CELL];
  const half = (H - 1) / 2;
  return [
    (voltage(volts, column - 1, row) - voltage(volts, column + 1, row)) * half,
    (voltage(volts, column, row - 1) - voltage(volts, column, row + 1)) * half,
    0,
  ];
}
