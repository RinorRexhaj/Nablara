import type { Vec3 } from '../solver.ts';
import { StateSolver } from '../state.ts';

const LIGHT = 299_792.458; // km/s

/** Three radio masts on a map, km, and where you are, which you don't know. */
export const MASTS = [
  [-3.4, 1.9],
  [3.1, 2.2],
  [0.6, -2.4],
] as const;
export const YOU = [-0.7, 0.35] as const;

export type MastParams = {
  /** How many masts your phone listens to, and how much its clock is ahead, s. */
  masts: number;
  clock: number;
};
export type MastState = {
  /** Time for the picture, s. */
  time: number;
  /** The distance to each mast that the phone works out, km. */
  far: number[];
  /** How many places are left where you could be: −1 stands for a whole circle. */
  places: number;
  /** How far the circles miss each other, km. */
  misses: number;
};
/** The points where two circles meet. */
export function meet(
  a: readonly [number, number],
  r: number,
  b: readonly [number, number],
  q: number,
): [number, number][] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.hypot(dx, dy);
  const along = (d * d + r * r - q * q) / (2 * d);
  const up = r * r - along * along;
  if (up < 0) return [];
  const h = Math.sqrt(up);
  const [x, y] = [a[0] + (along * dx) / d, a[1] + (along * dy) / d];
  return [
    [x - (h * dy) / d, y + (h * dx) / d],
    [x + (h * dy) / d, y - (h * dx) / d],
  ];
}
/** A phone on a flat map. It knows how long each signal took, and so how far each mast is. */
export class MastSolver extends StateSolver<MastParams, MastState> {
  readonly dt = 1 / 120;
  protected begin(): MastState {
    return { time: 0, far: [0, 0, 0], places: -1, misses: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    s.far = MASTS.map(([x, y]) => Math.hypot(x - YOU[0], y - YOU[1]) + p.clock * LIGHT);
    s.places = p.masts < 2 ? -1 : p.masts === 2 ? meet(MASTS[0], s.far[0] ?? 0, MASTS[1], s.far[1] ?? 0).length : 0;
    s.misses = 0;
    if (p.masts < 3) return;
    // How far the third circle is from the closer of the two places that the first two leave.
    const left = meet(MASTS[0], s.far[0] ?? 0, MASTS[1], s.far[1] ?? 0);
    const off = left.map(([x, y]) => Math.abs(Math.hypot(x - MASTS[2][0], y - MASTS[2][1]) - (s.far[2] ?? 0)));
    s.misses = off.length ? Math.min(...off) : 9;
    s.places = s.misses < 0.05 ? 1 : 0;
  }
  step(): void {
    this.s.time += this.dt;
  }
}

/** Earth's radius and gravity, km and km³/s², and how fast it turns, 1/s. */
export const EARTH = 6371;
const PULL = 398_600.4;
const SPIN = (2 * Math.PI) / 86_164;
/** Satellites for finding your way: six rings of four, 26,560 km from the middle of Earth, tilted by 55°. */
export const RINGS = 6;
export const EACH = 4;
export const RING = 26_560;
const TILT = (55 * Math.PI) / 180;
export const SATELLITES = RINGS * EACH;
/** One round takes this long, s: half a day. */
export const ROUND = 2 * Math.PI * Math.sqrt(RING ** 3 / PULL);
/** Where the phone is: 47° north and 8° east, on the ground. y points north, and x to longitude 0. */
export const PHONE: Vec3 = spot(47, 8);
function spot(north: number, east: number): Vec3 {
  const [a, b] = [(north * Math.PI) / 180, (east * Math.PI) / 180];
  return [EARTH * Math.cos(a) * Math.cos(b), EARTH * Math.sin(a), -EARTH * Math.cos(a) * Math.sin(b)];
}

/** Where a satellite is, km, as seen from the turning Earth. */
export function satellite(n: number, time: number): Vec3 {
  const ring = Math.floor(n / EACH);
  const along = (2 * Math.PI * ((n % EACH) + ring / RINGS)) / EACH + (2 * Math.PI * time) / ROUND;
  const node = (2 * Math.PI * ring) / RINGS - SPIN * time;
  const [x, up] = [RING * Math.cos(along), RING * Math.sin(along)];
  const [flat, y] = [up * Math.cos(TILT), up * Math.sin(TILT)];
  return [x * Math.cos(node) - flat * Math.sin(node), y, -(x * Math.sin(node) + flat * Math.cos(node))];
}

export type SatParams = {
  /** How many satellites the phone uses, and how much its clock is ahead, s. */
  use: number;
  clock: number;
};
export type SatState = {
  time: number;
  /** Where each satellite is, km, and 1 for each one that the phone uses, 0 for those above the horizon and −1 below it. */
  at: Float64Array;
  used: number[];
  /** Where the phone thinks it is, km, and by how much that is wrong, km. */
  found: number[];
  off: number;
  /** What it found out about its own clock, s. */
  ahead: number;
  /** Small mistakes in the distance to each satellite, km. The air bends and slows the signals a little. */
  wobble: Float64Array;
};
const AIR = 0.0025;

/** Finds a place from distances to known points: starts at a guess, and makes it better a few times. */
export function findPlace(
  points: readonly Vec3[],
  far: readonly number[],
  withClock: boolean,
  guess: Vec3,
): { at: Vec3; clock: number } {
  const at: Vec3 = [...guess];
  let clock = 0;
  const n = withClock ? 4 : 3;
  for (let round = 0; round < 12; round++) {
    // The best fit for small changes: A'A x = A'b.
    const sums = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
    for (const [i, point] of points.entries()) {
      const d = Math.hypot(at[0] - point[0], at[1] - point[1], at[2] - point[2]);
      const row = [(at[0] - point[0]) / d, (at[1] - point[1]) / d, (at[2] - point[2]) / d, 1];
      const missing = (far[i] as number) - d - clock;
      for (let r = 0; r < n; r++) {
        const sum = sums[r] as number[];
        for (let c = 0; c < n; c++) sum[c] = (sum[c] as number) + (row[r] as number) * (row[c] as number);
        sum[n] = (sum[n] as number) + (row[r] as number) * missing;
      }
    }
    const step = solveLines(sums);
    for (let k = 0; k < 3; k++) at[k] = (at[k] as number) + (step[k] ?? 0);
    if (withClock) clock += step[3] ?? 0;
    if (Math.hypot(...step) < 1e-9) break;
  }
  return { at, clock };
}
/** Solves a few equations with as many unknowns. The last number of each row is its right side. */
function solveLines(rows: number[][]): number[] {
  const n = rows.length;
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(rows[r]?.[i] ?? 0) > Math.abs(rows[best]?.[i] ?? 0)) best = r;
    [rows[i], rows[best]] = [rows[best] as number[], rows[i] as number[]];
    const top = rows[i] as number[];
    const lead = top[i] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const row = rows[r] as number[];
      const times = (row[i] as number) / lead;
      for (let c = i; c <= n; c++) row[c] = (row[c] as number) - times * (top[c] as number);
    }
  }
  return rows.map((row, i) => (row[n] as number) / (row[i] || 1e-12));
}

/** Satellites on their rounds, and a phone that works out where it is. */
export class SatSolver extends StateSolver<SatParams, SatState> {
  readonly dt = 2;

  protected begin(): SatState {
    const wobble = Float64Array.from({ length: SATELLITES }, () => this.dice.normal() * AIR);
    const s: SatState = {
      time: 0,
      at: new Float64Array(SATELLITES * 3),
      used: [],
      found: [0, 0, 0],
      off: 0,
      ahead: 0,
      wobble,
    };
    s.used = Array.from({ length: SATELLITES }, () => -1);
    return s;
  }
  protected override changed(): void {
    this.look();
  }

  private look(): void {
    const { s, p } = this;
    const places = Array.from({ length: SATELLITES }, (_, n) => satellite(n, s.time));
    const up = PHONE.map((v) => v / EARTH) as Vec3;
    /** Directions to the satellites that stand at least 10° above the horizon. */
    const seen: { n: number; way: Vec3; high: number }[] = [];
    for (const [n, at] of places.entries()) {
      s.at.set(at, n * 3);
      const d = Math.hypot(at[0] - PHONE[0], at[1] - PHONE[1], at[2] - PHONE[2]);
      const way = at.map((v, k) => (v - (PHONE[k] as number)) / d) as Vec3;
      const high = way[0] * up[0] + way[1] * up[1] + way[2] * up[2];
      s.used[n] = high > Math.sin((10 * Math.PI) / 180) ? 0 : -1;
      if (s.used[n] === 0) seen.push({ n, way, high });
    }
    // The highest one first, and then always the one that is furthest from all others.
    const chosen: typeof seen = [];
    while (chosen.length < Math.min(p.use, seen.length)) {
      let [best, score] = [seen[0] as (typeof seen)[number], -Infinity];
      for (const one of seen) {
        if (chosen.includes(one)) continue;
        const near = Math.max(
          -1,
          ...chosen.map(({ way }) => way[0] * one.way[0] + way[1] * one.way[1] + way[2] * one.way[2]),
        );
        const now = chosen.length ? -near : one.high;
        if (now > score) [best, score] = [one, now];
      }
      chosen.push(best);
      s.used[best.n] = 1;
    }
    // With a wrong clock every signal seems to have taken longer than it did.
    const far = chosen.map(({ n }) => {
      const at = places[n] as Vec3;
      const true_ = Math.hypot(at[0] - PHONE[0], at[1] - PHONE[1], at[2] - PHONE[2]);
      return true_ + p.clock * LIGHT + (s.wobble[n] as number);
    });
    const withClock = chosen.length > 3;
    const { at, clock } = findPlace(
      chosen.map(({ n }) => places[n] as Vec3),
      far,
      withClock,
      PHONE.map((v) => v * 0.98) as Vec3,
    );
    s.found = [...at];
    s.off = Math.hypot(at[0] - PHONE[0], at[1] - PHONE[1], at[2] - PHONE[2]);
    s.ahead = clock / LIGHT;
  }

  step(): void {
    const { s, dt } = this;
    s.time += dt;
    // The air changes slowly.
    const keep = Math.exp(-dt / 900);
    for (let n = 0; n < SATELLITES; n++)
      s.wobble[n] = keep * (s.wobble[n] as number) + Math.sqrt(1 - keep * keep) * AIR * this.dice.normal();
    this.look();
  }
}
