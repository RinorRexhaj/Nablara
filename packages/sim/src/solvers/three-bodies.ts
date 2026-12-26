import { StateSolver } from '../state.ts';

export interface Start {
  masses: readonly [number, number, number];
  /** x and y of each body, and then its speed in x and y. */
  bodies: readonly number[];
}
/** Three known ways to begin. In these units, gravity's constant is 1. */
export const STARTS: readonly Start[] = [
  {
    // All three follow one path in the shape of an eight. Found by computer in 1993, and proved to exist in 2000.
    masses: [1, 1, 1],
    bodies: [
      0.97000436, -0.24308753, 0.466203685, 0.43236573, -0.97000436, 0.24308753, 0.466203685, 0.43236573, 0, 0,
      -0.93240737, -0.86473146,
    ],
  },
  {
    // A triangle with equal sides that turns.
    masses: [1, 1, 1],
    bodies: [0, 1, 2].flatMap((k) => {
      const turn = Math.PI / 2 + (k * 2 * Math.PI) / 3;
      const speed = 3 ** -0.25;
      return [Math.cos(turn), Math.sin(turn), -speed * Math.sin(turn), speed * Math.cos(turn)];
    }),
  },
  {
    // At rest in the corners of a triangle with sides 3, 4 and 5, each as heavy as the side across from it is long.
    masses: [3, 4, 5],
    bodies: [1, 3, 0, 0, -2, -1, 0, 0, 1, -1, 0, 0],
  },
];

/**
 * The ways from body 1 to 2, from 2 to 3 and from 3 to 1: x, y, and how fast they change. Two bodies can pass so close that
 * hardly a digit is left of the difference between their places. So the differences themselves are kept.
 */
type Ways = Float64Array;
const N = 12;
export function waysBetween(bodies: ArrayLike<number>): Ways {
  const out = new Float64Array(N);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 4; i++) out[k * 4 + i] = (bodies[((k + 1) % 3) * 4 + i] ?? 0) - (bodies[k * 4 + i] ?? 0);
  return out;
}
/** The places of the three bodies, seen from the middle of all mass: x, y, x, y, x, y. With `speeds`, how fast they move. */
export function places(ways: Ways, m: readonly number[], out: Float64Array, speeds = 0): void {
  const all = (m[0] ?? 0) + (m[1] ?? 0) + (m[2] ?? 0);
  for (let k = 0; k < 3; k++) {
    const [next, last] = [(k + 1) % 3, (k + 2) % 3];
    for (let i = 0; i < 2; i++) {
      const at = i + speeds * 2;
      out[k * 2 + i] = ((m[last] ?? 0) * (ways[last * 4 + at] ?? 0) - (m[next] ?? 0) * (ways[k * 4 + at] ?? 0)) / all;
    }
  }
}

const pulls = new Float64Array(6);
/** How the twelve numbers change. */
function change(w: Ways, m: readonly number[], out: Ways): void {
  pulls.fill(0);
  for (let k = 0; k < 3; k++) {
    const next = (k + 1) % 3;
    const [dx, dy] = [w[k * 4] ?? 0, w[k * 4 + 1] ?? 0];
    const near = 1 / Math.hypot(dx, dy) ** 3;
    const [mine, other] = [(m[k] ?? 0) * near, (m[next] ?? 0) * near];
    pulls[k * 2] = (pulls[k * 2] ?? 0) + other * dx;
    pulls[k * 2 + 1] = (pulls[k * 2 + 1] ?? 0) + other * dy;
    pulls[next * 2] = (pulls[next * 2] ?? 0) - mine * dx;
    pulls[next * 2 + 1] = (pulls[next * 2 + 1] ?? 0) - mine * dy;
  }
  for (let k = 0; k < 3; k++) {
    const next = (k + 1) % 3;
    out[k * 4] = w[k * 4 + 2] ?? 0;
    out[k * 4 + 1] = w[k * 4 + 3] ?? 0;
    out[k * 4 + 2] = (pulls[next * 2] ?? 0) - (pulls[k * 2] ?? 0);
    out[k * 4 + 3] = (pulls[next * 2 + 1] ?? 0) - (pulls[k * 2 + 1] ?? 0);
  }
}
/** The shortest time in which two of them would fall together. The steps are a part of it. */
function quickest(w: Ways, m: readonly number[]): number {
  let least = Number.POSITIVE_INFINITY;
  for (let k = 0; k < 3; k++) {
    const r = Math.hypot(w[k * 4] ?? 0, w[k * 4 + 1] ?? 0);
    least = Math.min(least, Math.sqrt(r ** 3 / ((m[k] ?? 0) + (m[(k + 1) % 3] ?? 0))));
  }
  return least;
}
/** How many small steps each try takes. From how the tries differ, the answer for endlessly many small steps follows. */
const TRIES = [2, 4, 6, 8, 10, 12, 14, 16];
const slope = new Float64Array(N);
/**
 * Moves three bodies on by `dt`, by the way of Gragg, Bulirsch and Stoer. In a close pass a tiny error grows a millionfold,
 * so simpler ways throw out the wrong body in the end.
 */
export function move(w: Ways, m: readonly number[], dt: number, part = 0.1): void {
  let left = dt;
  while (left > 1e-13) {
    const h = Math.min(left, part * quickest(w, m));
    const table: Ways[] = [];
    for (const [k, n] of TRIES.entries()) {
      const small = h / n;
      let [before, now] = [new Float64Array(w), new Float64Array(N)];
      change(before, m, slope);
      for (let i = 0; i < N; i++) now[i] = (before[i] ?? 0) + small * (slope[i] ?? 0);
      for (let step = 1; step < n; step++) {
        change(now, m, slope);
        for (let i = 0; i < N; i++) before[i] = (before[i] ?? 0) + 2 * small * (slope[i] ?? 0);
        [before, now] = [now, before];
      }
      change(now, m, slope);
      for (let i = 0; i < N; i++) before[i] = ((before[i] ?? 0) + (now[i] ?? 0) + small * (slope[i] ?? 0)) / 2;
      table.push(before);
      for (let q = k - 1; q >= 0; q--) {
        const finer = (n / (TRIES[q] ?? 1)) ** 2 - 1;
        const [old, next] = [table[q] ?? before, table[q + 1] ?? before];
        for (let i = 0; i < N; i++) old[i] = (next[i] ?? 0) + ((next[i] ?? 0) - (old[i] ?? 0)) / finer;
      }
    }
    w.set(table[0] ?? w);
    left -= h;
  }
}
export function energyOf(w: Ways, m: readonly number[]): number {
  const all = (m[0] ?? 0) + (m[1] ?? 0) + (m[2] ?? 0);
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    const both = (m[k] ?? 0) * (m[(k + 1) % 3] ?? 0);
    const speed = (w[k * 4 + 2] ?? 0) ** 2 + (w[k * 4 + 3] ?? 0) ** 2;
    sum += both * (speed / (2 * all) - 1 / Math.hypot(w[k * 4] ?? 0, w[k * 4 + 1] ?? 0));
  }
  return sum;
}

export type ThreeParams = {
  /** Which of the starts. */
  start: number;
  /** How far the first body of the second run is moved aside at the start. */
  nudge: number;
};
export type ThreeState = {
  time: number;
  /** The run as it is, and the one with a nudge: the ways between the bodies. */
  plain: Float64Array;
  nudged: Float64Array;
  /** Where the bodies are: x, y of each. */
  at: Float64Array;
  twin: Float64Array;
  /** How far apart the two runs are: the farthest of the three bodies. */
  apart: number;
  /** Which body has been thrown out for good: 0 none, else its number. */
  out: number;
};

/** Three bodies that pull at each other, and the same three once more with a tiny difference at the start. */
export class ThreeSolver extends StateSolver<ThreeParams, ThreeState> {
  readonly dt = 1 / 120;
  private masses: readonly number[] = [1, 1, 1];

  protected override prepare(): void {
    this.masses = STARTS[this.p.start]?.masses ?? [1, 1, 1];
  }
  protected begin({ start, nudge }: ThreeParams): ThreeState {
    const bodies = [...(STARTS[start]?.bodies ?? [])];
    const plain = waysBetween(bodies);
    bodies[0] = (bodies[0] ?? 0) + nudge;
    const nudged = waysBetween(bodies);
    const [at, twin] = [new Float64Array(6), new Float64Array(6)];
    places(plain, this.masses, at);
    places(nudged, this.masses, twin);
    return { time: 0, plain, nudged, at, twin, apart: 0, out: 0 };
  }
  step(): void {
    const { s, p, dt, masses } = this;
    s.time += dt;
    move(s.plain, masses, dt);
    if (p.nudge) move(s.nudged, masses, dt);
    else s.nudged.set(s.plain);
    places(s.plain, masses, s.at);
    places(s.nudged, masses, s.twin);
    s.apart = 0;
    for (let i = 0; i < 6; i += 2)
      s.apart = Math.max(
        s.apart,
        Math.hypot((s.at[i] ?? 0) - (s.twin[i] ?? 0), (s.at[i + 1] ?? 0) - (s.twin[i + 1] ?? 0)),
      );
    if (!s.out) s.out = thrown(s.nudged, masses);
  }
  override invariants() {
    return { energy: energyOf(this.s.plain, this.masses) };
  }
}
const [here, moving] = [new Float64Array(6), new Float64Array(6)];
/** The body that has left the other two for good: far from both, and too fast ever to come back. */
function thrown(w: Ways, m: readonly number[]): number {
  places(w, m, here);
  places(w, m, moving, 1);
  const all = (m[0] ?? 0) + (m[1] ?? 0) + (m[2] ?? 0);
  for (let i = 0; i < 3; i++) {
    // Seen from the middle of the other two, everything is larger by this factor than from the middle of all three.
    const more = all / (all - (m[i] ?? 0));
    const [x, y] = [(here[i * 2] ?? 0) * more, (here[i * 2 + 1] ?? 0) * more];
    const [vx, vy] = [(moving[i * 2] ?? 0) * more, (moving[i * 2 + 1] ?? 0) * more];
    const r = Math.hypot(x, y);
    const pair = Math.hypot(w[((i + 1) % 3) * 4] ?? 0, w[((i + 1) % 3) * 4 + 1] ?? 0);
    if (r > 5 && pair < r / 3 && x * vx + y * vy > 0 && (vx ** 2 + vy ** 2) / 2 > all / r) return i + 1;
  }
  return 0;
}

/** Jupiter's mass as a share of the Sun's, and the share from which on the two groups can't last. */
export const SHARE = 9.5479e-4;
export const LIMIT = (1 - Math.sqrt(23 / 27)) / 2;
export const ASTEROIDS = 360;
/** Years in one round of Jupiter. */
export const ROUND = 11.862;

export type TrojanParams = {
  /** Mass of Jupiter, as a multiple of the real one. */
  heavy: number;
  /** Who watches: 0 someone who turns along with Jupiter, 1 someone who stands still. It only changes the picture. */
  still: number;
};
export type TrojanState = {
  /** Rounds of Jupiter. */
  time: number;
  /** Seen by someone who turns along with Jupiter: x, y, and their speeds. The Sun is near the middle, Jupiter at x = 1. */
  rocks: Float64Array;
  /** 1 while it is still near Jupiter's way. */
  here: Float64Array;
  /** How many are ahead of Jupiter, and how many behind, in the two groups. */
  ahead: number;
  behind: number;
};

/** Asteroids on Jupiter's way feel the pull of the Sun and of Jupiter. They don't pull back: they are far too light. */
export class TrojanSolver extends StateSolver<TrojanParams, TrojanState> {
  readonly dt = 1 / 240;
  private share = SHARE;

  protected override prepare(): void {
    const ratio = this.p.heavy * SHARE;
    this.share = ratio / (1 + ratio);
  }
  protected begin(): TrojanState {
    const { dice } = this;
    const rocks = new Float64Array(ASTEROIDS * 4);
    for (let i = 0; i < ASTEROIDS; i++) {
      // All around, on nearly round ways of nearly the same size.
      const turn = 2 * Math.PI * ((i + dice.next()) / ASTEROIDS);
      const r = 1 + 0.012 * dice.normal();
      const slip = r ** -0.5 - r;
      const out = 0.012 * dice.normal();
      rocks.set(
        [
          r * Math.cos(turn),
          r * Math.sin(turn),
          out * Math.cos(turn) - slip * Math.sin(turn),
          out * Math.sin(turn) + slip * Math.cos(turn),
        ],
        i * 4,
      );
    }
    return { time: 0, rocks, here: new Float64Array(ASTEROIDS).fill(1), ahead: 0, behind: 0 };
  }
  /** The pull and the turning, at a place: how the effective height of the ground falls away. */
  private slope(x: number, y: number): [number, number] {
    const mu = this.share;
    const [a, b] = [Math.hypot(x + mu, y) ** 3, Math.max(1e-6, Math.hypot(x - 1 + mu, y) ** 3)];
    return [x - ((1 - mu) * (x + mu)) / a - (mu * (x - 1 + mu)) / b, y - ((1 - mu) * y) / a - (mu * y) / b];
  }
  step(): void {
    const { s, dt } = this;
    s.time += dt;
    const parts = 4;
    const h = (2 * Math.PI * dt) / parts;
    for (let i = 0; i < ASTEROIDS; i++) {
      if (!s.here[i]) continue;
      let [x = 0, y = 0, u = 0, v = 0] = s.rocks.subarray(i * 4, i * 4 + 4);
      for (let n = 0; n < parts; n++) {
        // Half a push, a drift with the turning worked out exactly, and half a push again.
        let [ax, ay] = this.slope(x, y);
        [u, v] = [u + (h / 2) * ax, v + (h / 2) * ay];
        // The turning bends every way by twice the angle. The drift follows this arc.
        const [c, z] = [Math.cos(2 * h), Math.sin(2 * h)];
        [x, y] = [x + (u * z + v * (1 - c)) / 2, y + (v * z - u * (1 - c)) / 2];
        [u, v] = [u * c + v * z, v * c - u * z];
        [ax, ay] = this.slope(x, y);
        [u, v] = [u + (h / 2) * ax, v + (h / 2) * ay];
      }
      s.rocks.set([x, y, u, v], i * 4);
      const r = Math.hypot(x, y);
      if (r < 0.55 || r > 1.6 || Math.hypot(x - 1 + this.share, y) < 0.012) s.here[i] = 0;
    }
    this.count();
  }
  private count(): void {
    const { s } = this;
    [s.ahead, s.behind] = [0, 0];
    for (let i = 0; i < ASTEROIDS; i++) {
      if (!s.here[i]) continue;
      const turn = Math.atan2(s.rocks[i * 4 + 1] ?? 0, s.rocks[i * 4] ?? 0) * (180 / Math.PI);
      if (turn > 25 && turn < 110) s.ahead++;
      if (turn < -25 && turn > -110) s.behind++;
    }
  }
  /** Jacobi's number of one asteroid. It never changes. */
  jacobi(i: number): number {
    const [x = 0, y = 0, u = 0, v = 0] = this.s.rocks.subarray(i * 4, i * 4 + 4);
    const mu = this.share;
    return (
      x * x + y * y + (2 * (1 - mu)) / Math.hypot(x + mu, y) + (2 * mu) / Math.hypot(x - 1 + mu, y) - u * u - v * v
    );
  }
}
