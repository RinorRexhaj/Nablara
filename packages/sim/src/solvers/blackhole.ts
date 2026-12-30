import { StateSolver } from '../state.ts';
import { letIn, moveStar, noStar, type Star } from './tornstar.ts';

/*
 * Light near a black hole that doesn't turn. Lengths are in radii of the hole, times in what light needs for one of them.
 * Light that aims `b` beside the middle follows u″ + u = 1.5 u², with u = 1/r and the angle around the hole as time. That is
 * Einstein's exact result. A thing with a pull of 1.5 b²/r⁴ toward the middle would take the same way.
 */

/** Light that aims closer than this falls in. */
export const CRITICAL = (3 * Math.sqrt(3)) / 2;
/** The end of the picture: where rays begin and end. */
export const EDGE = 7;

type Ray = [x: number, y: number, u: number, v: number];
/** Moves light on by `h`, by the way of Runge and Kutta. */
function leap(q: Ray, h: number, b: number): void {
  const slope = ([x, y, u, v]: Ray): Ray => {
    const pull = (-1.5 * b * b) / Math.hypot(x, y) ** 5;
    return [u, v, pull * x, pull * y];
  };
  const on = (k: Ray, part: number): Ray => [
    q[0] + k[0] * part,
    q[1] + k[1] * part,
    q[2] + k[2] * part,
    q[3] + k[3] * part,
  ];
  const a = slope(q);
  const c = slope(on(a, h / 2));
  const d = slope(on(c, h / 2));
  const e = slope(on(d, h));
  for (let i = 0; i < 4; i++)
    q[i] = (q[i] ?? 0) + (h / 6) * ((a[i] ?? 0) + 2 * (c[i] ?? 0) + 2 * (d[i] ?? 0) + (e[i] ?? 0));
}
/** Light from very far away, at the left end of the picture. Until there it has bent only a little, but not by nothing. */
function arrive(b: number): Ray {
  const far = 2000;
  const r = Math.hypot(far, b);
  const q: Ray = [-far, b, Math.sqrt(1 + (b * b) / r ** 3), 0];
  while (q[0] < -EDGE) leap(q, Math.min(0.02 * Math.hypot(q[0], q[1]), -EDGE - q[0] + 1e-9), b);
  return q;
}
/** Short steps near the hole. */
const stepAt = (q: Ray) => 0.02 * Math.min(1, Math.hypot(q[0], q[1]) / 3) ** 2;

/** The whole way of light that aims `b` beside the middle: x, y, x, y. It ends at the hole, or outside the picture. */
export function rayOf(b: number): number[] {
  const q = arrive(b);
  const out = [q[0], q[1]];
  for (let i = 0; i < 6000; i++) {
    leap(q, stepAt(q), b);
    const r = Math.hypot(q[0], q[1]);
    if (i % 4 === 0 || r <= 1) out.push(q[0], q[1]);
    if (r <= 1 || (r > EDGE * 1.05 && q[0] * q[2] + q[1] * q[3] > 0)) break;
  }
  return out;
}

export type RayParams = {
  /** How far beside the middle of the hole the light aims, in radii of the hole. */
  aim: number;
};
export type RayState = {
  time: number;
  at: number[];
  going: number[];
  /** How far its direction has turned, in radians. */
  turned: number;
  /** The closest it has come to the middle. */
  near: number;
  /** 0 on its way, 1 fallen in, 2 gone again. */
  end: number;
};

/** A flash of light flies toward a black hole. */
export class RaySolver extends StateSolver<RayParams, RayState> {
  readonly dt = 1 / 30;
  protected begin({ aim }: RayParams): RayState {
    const [x, y, u, v] = arrive(aim);
    return { time: 0, at: [x, y], going: [u, v], turned: -Math.atan2(v, u), near: Math.hypot(x, y), end: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    if (s.end) return;
    s.time += dt;
    const q = [...s.at, ...s.going] as Ray;
    let left = dt;
    while (left > 1e-12 && !s.end) {
      const h = Math.min(left, stepAt(q));
      const before = Math.atan2(q[3], q[2]);
      leap(q, h, p.aim);
      left -= h;
      const turn = before - Math.atan2(q[3], q[2]);
      s.turned += turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
      const r = Math.hypot(q[0], q[1]);
      s.near = Math.min(s.near, r);
      if (r <= 1) s.end = 1;
      else if (r > EDGE * 1.05 && q[0] * q[2] + q[1] * q[3] > 0) s.end = 2;
    }
    s.at = [q[0], q[1]];
    s.going = [q[2], q[3]];
  }
  override invariants() {
    const { at, going } = this.s;
    // 1/b² of the way it is on. For light from far away with speed 1, this is 1/b² all the way.
    return { energy: Math.hypot(...going) ** 2 - this.p.aim ** 2 / Math.hypot(...at) ** 3 };
  }
}

/* What the hole looks like, with a thin disc of glowing gas around it. */

/** How far beside the middle the picture reaches, and how far around the hole light is followed. */
export const WIDE = 14;
export const AROUND = 3 * Math.PI;
export const [ACROSS, ALONG] = [256, 192];
/** Rays lie densest near the critical one, where they change most. This part of the table is for light that falls in. */
export const INNER = 0.3;
export const NARROW = 0.003;
/** The column of the table for light that arrives `b` beside the middle: 0 to 1. */
export const columnOf = (b: number): number =>
  b < CRITICAL
    ? INNER * (1 - Math.log(1 + (CRITICAL - b) / NARROW) / Math.log(1 + CRITICAL / NARROW))
    : INNER + ((1 - INNER) * Math.log(1 + (b - CRITICAL) / NARROW)) / Math.log(1 + (WIDE - CRITICAL) / NARROW);
const beside = (column: number): number =>
  column < INNER
    ? CRITICAL - NARROW * (Math.exp((1 - column / INNER) * Math.log(1 + CRITICAL / NARROW)) - 1)
    : CRITICAL + NARROW * (Math.exp(((column - INNER) / (1 - INNER)) * Math.log(1 + (WIDE - CRITICAL) / NARROW)) - 1);

/**
 * Follows light back from the eye to where it came from. For each distance beside the middle and each angle around the hole:
 * 1/r, and how fast that changes with the angle. 0 is endlessly far away, 1 is the hole. It doesn't depend on where you look
 * from.
 *
 * With `inward`, it is the table for a picture that is looked at from close by. Light is followed on for a while inside the hole, and both
 * numbers are multiplied with the distance beside the middle, which makes them change evenly there. So whoever reads between the
 * numbers finds the edge of the hole where it is. Without it, the edge jumps from one number to the next.
 */
export function lookBack(inward = false): Float32Array {
  const last = inward ? 4 : 1;
  const out = new Float32Array(ACROSS * ALONG * 2);
  const parts = 6;
  const h = AROUND / (ALONG - 1) / parts;
  const pull = (u: number) => u * (1.5 * u - 1);
  for (let i = 0; i < ACROSS; i++) {
    const b = Math.max(1e-3, beside(i / (ACROSS - 1)));
    let [u, w] = [0, 1 / b];
    let end = 0;
    for (let j = 0; j < ALONG; j++) {
      const at = (j * ACROSS + i) * 2;
      out[at] = end ? end - 1 : u;
      out[at + 1] = end ? 0 : w;
      if (inward) {
        // Light that aims at the very middle goes straight in: 1/r = sin(angle) / b.
        const straight = i === 0 && j * h * parts < Math.PI / 2;
        out[at] = straight ? Math.sin(j * h * parts) : b * (end === 1 ? 0 : Math.min(u, last));
        out[at + 1] = straight ? Math.cos(j * h * parts) : end === 1 ? 0 : b * w;
      }
      for (let n = 0; n < parts && !end; n++) {
        const [a1, b1] = [w, pull(u)];
        const [a2, b2] = [w + (h / 2) * b1, pull(u + (h / 2) * a1)];
        const [a3, b3] = [w + (h / 2) * b2, pull(u + (h / 2) * a2)];
        const [a4, b4] = [w + h * b3, pull(u + h * a3)];
        u += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
        w += (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
        if (u >= last) end = 1 + last;
        else if (u <= 0) end = 1;
      }
    }
  }
  return out;
}

/**
 * Where a small thing near the hole is seen: how far beside the middle its light arrives, and how fast that light leaves it, away from the
 * hole. The thing stands `r` from the middle, and `angle` around the hole from the direction to your eye. `table` is `lookBack(true)`.
 */
export function seenAt(table: Float32Array, r: number, angle: number): [aim: number, out: number] {
  const row = Math.min(ALONG - 1.001, (angle / AROUND) * (ALONG - 1));
  const j = Math.floor(row);
  const read = (i: number, k: 0 | 1) => {
    const one = table[(j * ACROSS + i) * 2 + k] ?? 0;
    return one + ((table[((j + 1) * ACROSS + i) * 2 + k] ?? 0) - one) * (row - j);
  };
  // The farther beside the middle light aims, the farther from the hole it crosses this direction.
  const over = (i: number) => read(i, 0) - beside(i / (ACROSS - 1)) / r;
  let [low, high] = [0, ACROSS - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (over(middle) > 0) low = middle;
    else high = middle;
  }
  const [one, two] = [over(low), over(high)];
  const share = one > 0 && two < 0 ? one / (one - two) : one > 0 ? 1 : 0;
  const [from, to] = [beside(low / (ACROSS - 1)), beside(high / (ACROSS - 1))];
  return [from + (to - from) * share, read(low, 1) + (read(high, 1) - read(low, 1)) * share];
}

/** From here inward, no circle is steady: the gas falls in. */
export const LAST = 3;
/**
 * How much of its energy light keeps on its way from the gas to your eye. `spin` is how much the light turns around the axis
 * of the disc, `out` its speed away from the hole (dr/dt·(1 − 1/r) at speed 1). Exact for gas on circles, and for gas that
 * falls in from the last circle.
 */
export function kept(r: number, spin: number, out: number): number {
  const lapse = 1 - 1 / r;
  if (r >= LAST) {
    const clock = 1 / Math.sqrt(1 - 1.5 / r);
    return 1 / (clock * (1 - Math.sqrt(0.5 / r ** 3) * spin));
  }
  const [energy, turn] = [Math.sqrt(8 / 9), Math.sqrt(3)];
  const inward = Math.sqrt(Math.max(0, energy ** 2 - lapse * (1 + turn ** 2 / r ** 2)));
  return 1 / ((energy + out * inward) / lapse - (turn / r ** 2) * spin);
}
/** How bright the gas glows: twice as far out, eight times weaker. This gives the ring the width that was measured in 2019. */
export const glow = (r: number): number => (r > 1 ? (1 - Math.min(1, Math.max(0, r / WIDE - 0.7) / 0.3)) / r ** 3 : 0);

export interface Looker {
  table: Float32Array;
  /** Angle between the axis of the disc and the line to your eye. */
  tilt: number;
}
/**
 * The light that arrives from beside the hole: `x` to the right, `y` up, in radii of the hole. The axis of the disc leans
 * toward you, and seen from above the gas goes round against the clock.
 */
export function lightAt({ table, tilt }: Looker, x: number, y: number): number {
  const b = Math.hypot(x, y);
  if (b < 1e-6 || b >= WIDE) return 0;
  // The axis is (0, sin tilt, cos tilt), and your eye is at (0, 0, 1).
  const [up, toward] = [Math.sin(tilt), Math.cos(tilt)];
  let angle = Math.atan2(-toward, (up * y) / b);
  if (angle < 0) angle += Math.PI;
  const column = columnOf(b) * (ACROSS - 1);
  const i = Math.min(ACROSS - 2, Math.floor(column));
  const fx = column - i;
  // Turn around the axis: n · (place × direction to you).
  const spin = -x * up;
  let sum = 0;
  for (let n = 0; n < 3; n++, angle += Math.PI) {
    const row = (angle / AROUND) * (ALONG - 1);
    const j = Math.floor(row);
    if (j >= ALONG - 1) break;
    const fy = row - j;
    const read = (k: 0 | 1) => {
      const at = (a: number, c: number) => table[((j + c) * ACROSS + i + a) * 2 + k] ?? 0;
      return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
    };
    const u = read(0);
    if (u <= 1 / WIDE || u >= 0.995) continue;
    const r = 1 / u;
    sum += glow(r) * kept(r, spin, b * read(1)) ** 3;
  }
  return sum;
}

/** The black hole in the galaxy M87: hours that light needs for one radius, and how wide this looks from here, in millionths of an arcsecond. */
export const GIANT = { hours: 17.8, wide: 7.6 };
/** The finest detail that the telescopes could tell apart in 2019, in the same unit. */
export const FINEST = 20;

export interface Seen {
  /** Light at each spot, row by row from the bottom. */
  spots: Float64Array;
  /** Light of the left half, as a multiple of the right half's. */
  sides: number;
  /** How bright its brightest places are. */
  bright: number;
}
/** The picture of `size` × `size` spots, from `-half` to `half` radii of the hole. */
export function picture(looker: Looker, size: number, half: number): Seen {
  const spots = new Float64Array(size * size);
  const wide = (2 * half) / size;
  let [left, right] = [0, 0];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let sum = 0;
      // Four looks for each spot, because the ring is thin.
      for (const a of [0.25, 0.75])
        for (const c of [0.25, 0.75]) sum += lightAt(looker, (i + a) * wide - half, (j + c) * wide - half) / 4;
      spots[j * size + i] = sum;
      if (i < size / 2) left += sum;
      else right += sum;
    }
  const sorted = spots.slice().sort();
  const top = sorted.subarray(Math.floor(size * size * 0.98));
  return { spots, sides: left / right, bright: top.reduce((sum, v) => sum + v, 0) / top.length };
}
/** The same picture as telescopes see it, which can't tell apart what is closer together than `finest` radii. */
export function blurred(spots: Float64Array, size: number, half: number, finest: number): Float64Array {
  const sigma = finest / 2.3548 / ((2 * half) / size);
  const reach = Math.ceil(3 * sigma);
  const share = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / 2 / sigma ** 2));
  const all = share.reduce((sum, v) => sum + v, 0);
  const smear = (from: Float64Array, at: (a: number, c: number) => number) => {
    const out = new Float64Array(size * size);
    for (let a = 0; a < size; a++)
      for (let c = 0; c < size; c++) {
        let sum = 0;
        for (let i = -reach; i <= reach; i++)
          if (c + i >= 0 && c + i < size) sum += (from[at(a, c + i)] ?? 0) * (share[i + reach] ?? 0);
        out[at(a, c)] = sum / all;
      }
    return out;
  };
  return smear(
    smear(spots, (a, c) => a * size + c),
    (a, c) => c * size + a,
  );
}

/** A bright knot in the gas goes around the hole at this distance. */
export const KNOT = 4;

export type HoleParams = {
  /** Angle between the axis of the disc and the line to your eye. */
  tilt: number;
  /** Who looks: 0 perfect eyes, 1 the telescopes on Earth. */
  eyes: number;
  /** How many stars were let in. */
  stars: number;
};
export type HoleState = {
  /** Days. */
  time: number;
  /** How far the bright knot has gone around. */
  turn: number;
  /** Light of the left half, as a multiple of the right half's. */
  sides: number;
  /** How bright the brightest places are. */
  bright: number;
  /** How many stars have come so far. The last one is `star`. */
  stars: number;
} & Star;

/** The black hole in the galaxy M87, the gas that circles it, and a star that falls in. */
export class HoleSolver extends StateSolver<HoleParams, HoleState> {
  readonly dt = 1 / 24;
  readonly table = lookBack();

  protected begin(): HoleState {
    return { time: 0, turn: 0.4, sides: 1, bright: 1, stars: 0, ...noStar() };
  }
  protected override changed(): void {
    const { sides, bright } = picture({ table: this.table, tilt: this.p.tilt }, 48, 8);
    Object.assign(this.s, { sides, bright });
    if (this.p.stars > this.s.stars) letIn(this.s);
    this.s.stars = this.p.stars;
  }
  step(): void {
    const { s, dt } = this;
    s.time += dt;
    // Kepler's rule holds here too, exactly.
    const h = (dt * 24) / GIANT.hours;
    s.turn += Math.sqrt(0.5 / KNOT ** 3) * h;
    moveStar(s, h);
  }
}
