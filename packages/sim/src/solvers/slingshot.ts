import { StateSolver } from '../state.ts';

/** Jupiter: its pull (gravity times mass, m³/s²), its radius, and its mean speed around the Sun, m/s. */
export const JUPITER = { gm: 1.26686534e17, radius: 7.1492e7, speed: 13_060, far: 7.7834e11 };
export const SUN_GM = 1.32712440018e20;
const YEAR = 3.15576e7;

/** Half of the bend, for a pass with this speed far away and this closest distance. Exact. */
export const bend = (speed: number, closest: number): number =>
  2 * Math.asin(1 / (1 + (closest * speed ** 2) / JUPITER.gm));
/** How close a probe comes that would miss the middle by `aim` without gravity. */
export const closest = (speed: number, aim: number): number => {
  const a = JUPITER.gm / speed ** 2;
  return Math.sqrt(a * a + aim * aim) - a;
};

/** One step of a fall toward the planet at the origin, with steps that get shorter close to it. Always the same number for the same place. */
function fall(at: number[], going: number[], dt: number, gm: number): void {
  const n = at.length;
  let left = dt;
  while (left > 1e-9) {
    const r = Math.hypot(...at);
    const h = Math.min(left, 0.02 * Math.sqrt(r ** 3 / gm));
    const pull = (k: number) => {
      const size = Math.hypot(...at) ** 3;
      for (let i = 0; i < n; i++) going[i] = (going[i] ?? 0) - (gm * (at[i] ?? 0) * k) / size;
    };
    // Kick, drift, kick: the way that keeps the energy.
    pull(h / 2);
    for (let i = 0; i < n; i++) at[i] = (at[i] ?? 0) + (going[i] ?? 0) * h;
    pull(h / 2);
    left -= h;
  }
}

/** How fast the probe comes, as seen from the Sun and while it is still far away, m/s. */
export const COMES = 10_000;
const START = 34 * JUPITER.radius;
/** Speed of the probe at the start as seen from the planet, m/s. */
export const seenFrom = (planet: number): number => Math.sqrt(COMES ** 2 + planet ** 2 + (2 * JUPITER.gm) / START);

type Three = [number, number, number];
const cross = (a: Three, b: Three): Three => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const size = (a: Three) => Math.hypot(...a);
const sum = (a: Three, k: number, b: Three, l: number): Three => [
  a[0] * k + b[0] * l,
  a[1] * k + b[1] * l,
  a[2] * k + b[2] * l,
];
const dot = (a: Three, b: Three) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Where a probe is that comes from very far with speed `free`, `r` from the planet's middle, and how fast it is there. `aim`
 * goes from the middle to the line it would follow without gravity, at right angles to it. Exact.
 */
export function arrive(free: Three, aim: Three, r: number, gm = JUPITER.gm): { at: Three; going: Three } {
  const [v, b] = [size(free), Math.max(1, size(aim))];
  const [ahead, beside] = [sum(free, 1 / v, free, 0), size(aim) > 1 ? sum(aim, 1 / b, aim, 0) : ([0, 0, 1] as Three)];
  const wide = (b * v) ** 2 / gm;
  const e = Math.sqrt(1 + ((b * v ** 2) / gm) ** 2);
  // Angles count from the closest point. It comes in along the first one.
  const angle = Math.acos(-1 / e) - Math.acos((wide / r - 1) / e);
  const [c, z] = [Math.cos(angle), Math.sin(angle)];
  const inward = (gm / (b * v)) * e * Math.sin(Math.acos((wide / r - 1) / e));
  const round = (b * v) / r;
  return {
    at: sum(ahead, -c * r, beside, z * r),
    going: sum(ahead, c * inward + z * round, beside, -z * inward + c * round),
  };
}
/** The speed it will have far away, after the planet has bent its way. Exact, from any place on the way. */
export function leave(at: Three, going: Three, gm = JUPITER.gm): Three {
  const turn = cross(at, going);
  const toward = sum(cross(going, turn), 1 / gm, at, -1 / size(at));
  const e = size(toward);
  const free = Math.sqrt(Math.max(0, dot(going, going) - (2 * gm) / size(at)));
  const onward = cross(turn, toward);
  return sum(toward, -free / e / e, onward, (free * Math.sqrt(Math.max(0, 1 - 1 / e ** 2))) / size(onward));
}

export type PassParams = {
  /** How far beside the planet it aims, m. Above zero it passes behind the planet, below zero in front of it. */
  aim: number;
  /** Speed of the planet, m/s. */
  planet: number;
  /** Who watches: 0 the Sun, 1 the planet. It only changes the picture. */
  ride: number;
};
export type PassState = {
  time: number;
  /** The probe as seen from the planet, m and m/s. The planet moves toward +x. */
  at: number[];
  going: number[];
  /** Where the planet is, as seen from the Sun, m. */
  planet: number;
  /** Speed of the probe as seen from the Sun, now and at the start, m/s. */
  speed: number;
  first: number;
  /** Speed as seen from the planet, m/s. */
  close: number;
  /** 1 once it has hit the planet. */
  hit: number;
  /** 1 once it is past and far away again. */
  past: number;
};

/** A probe flies past a planet that moves. Worked out as seen from the planet, where only its pull counts. */
export class PassSolver extends StateSolver<PassParams, PassState> {
  readonly dt = 600;
  protected begin({ aim, planet }: PassParams): PassState {
    // Seen from the Sun, it comes straight up. Seen from the planet, it also drifts backward. Behind it is on the left.
    const free: Three = [-planet, COMES, 0];
    const v = size(free);
    const { at, going } = arrive(free, [(-COMES * aim) / v, (-planet * aim) / v, 0], START);
    const first = Math.hypot(going[0] + planet, going[1]);
    const close = size(going);
    return {
      time: 0,
      at: [at[0], at[1]],
      going: [going[0], going[1]],
      planet: 0,
      speed: first,
      first,
      close,
      hit: 0,
      past: 0,
    };
  }
  step(): void {
    const { s, p, dt } = this;
    if (s.hit) return;
    s.time += dt;
    fall(s.at, s.going, dt, JUPITER.gm);
    s.planet += p.planet * dt;
    const [vx = 0, vy = 0] = s.going;
    s.speed = Math.hypot(vx + p.planet, vy);
    s.close = Math.hypot(vx, vy);
    const r = Math.hypot(...s.at);
    if (r < JUPITER.radius) s.hit = 1;
    if (r > START && (s.at[0] ?? 0) * vx + (s.at[1] ?? 0) * vy > 0) s.past = 1;
  }
  override invariants() {
    const { at, going } = this.s;
    return { energy: Math.hypot(...going) ** 2 / 2 - JUPITER.gm / Math.hypot(...at) };
  }
}

/** The way around the Sun that something is on: how much it leans, and its nearest and farthest points, m. */
export interface Way {
  /** Radians from the plane in which the planets go. */
  lean: number;
  near: number;
  /** Infinity when it never comes back. */
  far: number;
  /** Points in the plane of the way: toward the nearest point, and a quarter turn on. */
  toward: [number, number, number];
  onward: [number, number, number];
  /** How stretched it is. */
  stretch: number;
}
/** Works it out from a place and a speed, as seen from the Sun. x points outward, y the way Jupiter goes, and z north. */
export function wayAround(at: Three, going: Three): Way {
  const turn = cross(at, going);
  const r = size(at);
  const pull = cross(going, turn);
  const e = pull.map((v, i) => v / SUN_GM - (at[i] ?? 0) / r) as Three;
  const stretch = size(e);
  const wide = size(turn) ** 2 / SUN_GM;
  const toward = sum(e, 1 / stretch, e, 0);
  return {
    lean: Math.acos(turn[2] / size(turn)),
    near: wide / (1 + stretch),
    far: stretch < 1 ? wide / (1 - stretch) : Number.POSITIVE_INFINITY,
    toward,
    onward: sum(cross(turn, toward), 1 / size(turn), turn, 0),
    stretch,
  };
}

/** Jupiter in February 1992, when the probe came by: distance from the Sun, m, and speed, m/s. */
export const THEN = { far: 5.4 * 1.495979e11, speed: 12_560 };
/** How the probe came, as seen from the Sun: outward, and the way Jupiter goes, m/s. */
export const CAME: Three = [12_800, 7600, 0];
/** The close-up of the pass begins and ends this far from Jupiter, m. */
export const AROUND = 20 * JUPITER.radius;

export type PolesParams = {
  /** How far north of Jupiter it aims, m. */
  north: number;
  /** How far ahead of Jupiter it aims, m. Below zero it passes behind. */
  ahead: number;
};
export type PolesState = {
  time: number;
  /** As seen from Jupiter, m and m/s: outward from the Sun, the way Jupiter goes, north. */
  at: number[];
  going: number[];
  /** The closest it has come so far, m. */
  near: number;
  hit: number;
  past: number;
  /** The way around the Sun that Jupiter will send it on: how much it leans, its nearest point, m, and how stretched it is. */
  lean: number;
  sun: number;
  stretch: number;
  /** Then it flies around the Sun: years since it left Jupiter, and where it is and how fast, seen from the Sun, m and m/s. */
  years: number;
  place: number[];
  speed: number[];
  /** 1 once it has fallen into the Sun. */
  burnt: number;
};
/** Once Jupiter is far behind, each step is this part of a year. */
const YEARS = 1 / 40;
const SUN_RADIUS = 6.957e8;

/** A probe that comes from Earth passes Jupiter, and leaves on a new way around the Sun. */
export class PolesSolver extends StateSolver<PolesParams, PolesState> {
  readonly dt = 600;
  protected begin({ north, ahead }: PolesParams): PolesState {
    const free: Three = [CAME[0], CAME[1] - THEN.speed, 0];
    const v = size(free);
    // `ahead` is a step at right angles to its way, in the plane of the planets.
    const { at, going } = arrive(free, [(-free[1] / v) * ahead, (free[0] / v) * ahead, north], AROUND);
    const { lean, near, stretch } = PolesSolver.way(at, going);
    const [x, y, z] = leave(at, going);
    return {
      time: 0,
      at,
      going,
      near: AROUND,
      hit: 0,
      past: 0,
      lean,
      sun: near,
      stretch,
      years: 0,
      place: [THEN.far, 0, 0],
      speed: [x, y + THEN.speed, z],
      burnt: 0,
    };
  }
  step(): void {
    const { s, dt } = this;
    if (s.hit || s.burnt) return;
    if (s.past) {
      s.years += YEARS;
      s.time += YEARS * YEAR;
      // Close to the Sun it is so fast that it would fly through it within one step.
      for (let i = 0; i < 10 && !s.burnt; i++) {
        fall(s.place, s.speed, (YEARS * YEAR) / 10, SUN_GM);
        if (s.sun < SUN_RADIUS && dot(s.place as Three, s.speed as Three) > 0 && s.years > 0.5) s.burnt = 1;
      }
      return;
    }
    s.time += dt;
    fall(s.at, s.going, dt, JUPITER.gm);
    const r = Math.hypot(...s.at);
    s.near = Math.min(s.near, r);
    if (r < JUPITER.radius) s.hit = 1;
    const out = s.at.reduce((sum, v, i) => sum + v * (s.going[i] ?? 0), 0) > 0;
    if (r > AROUND && out) s.past = 1;
  }
  /** The new way around the Sun. It is settled from the start: only a push of an engine could change it. */
  static way(at: readonly number[], going: readonly number[]): Way {
    const [x, y, z] = leave([...at] as Three, [...going] as Three);
    return wayAround([THEN.far, 0, 0], [x, y + THEN.speed, z]);
  }
}
