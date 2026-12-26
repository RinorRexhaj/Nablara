import type { Dice } from '../random.ts';
import { StateSolver } from '../state.ts';

/** How sticky blood is in a larger vessel, Pa·s, and its density, kg/m³. */
export const STICKY = 3.5e-3;
export const DENSITY = 1060;
/** Radius of a healthy artery of the heart, m. */
export const RADIUS = 1.5e-3;
/** One millimetre of mercury in Pa. */
export const MMHG = 133.322;

/** What flows steadily through a round pipe, m³/s (the law of Hagen and Poiseuille). `drop` is the pressure drop on each metre. */
export const steady = (radius: number, drop: number): number => (Math.PI * radius ** 4 * drop) / (8 * STICKY);

/** Rings of liquid in a pipe, from the middle to the wall. */
export const LAYERS = 24;
/**
 * Lets the rings of liquid in a pipe drag along each other for `dt` seconds, while the pressure pushes all of them. `u` is the
 * speed of each ring. The wall holds the outermost one. This way of stepping never gets out of hand, however large `dt` is.
 */
export function drag(u: Float64Array | number[], radius: number, drop: number, dt: number): void {
  const n = u.length;
  const wide = radius / n;
  const k = (STICKY * dt) / (DENSITY * wide * wide);
  const c = new Float64Array(n);
  const d = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const middle = i + 0.5;
    const inner = (k * i) / middle;
    // The wall is only half a ring away from the last one.
    const outer = (k * (i + 1) * (i === n - 1 ? 2 : 1)) / middle;
    const force = (u[i] as number) + (drop / DENSITY) * dt;
    const below = i ? (c[i - 1] as number) : 0;
    const b = 1 + inner + outer - inner * below;
    c[i] = i === n - 1 ? 0 : outer / b;
    d[i] = (force + inner * (i ? (d[i - 1] as number) : 0)) / b;
  }
  for (let i = n - 1; i >= 0; i--)
    u[i] = (d[i] as number) + (i === n - 1 ? 0 : (c[i] as number) * (u[i + 1] as number));
}
/** What flows through all rings together, m³/s. */
export const flowOf = (u: ArrayLike<number>, radius: number): number => {
  const wide = radius / u.length;
  let sum = 0;
  for (let i = 0; i < u.length; i++) sum += (u[i] as number) * 2 * Math.PI * (i + 0.5) * wide * wide;
  return sum;
};
/** Speed at a share of the radius, between the rings. */
const speedAt = (u: ArrayLike<number>, share: number): number => {
  const at = share * u.length - 0.5;
  const i = Math.max(0, Math.min(u.length - 1, Math.floor(at)));
  const a = u[i] as number;
  const b = i + 1 < u.length ? (u[i + 1] as number) : 0;
  return at < 0 ? a : a + (b - a) * Math.min(1, (at - i) * (i + 1 < u.length ? 1 : 2));
};
/** Where a new blood cell comes in: more often where more flows, so toward the middle. */
const comesIn = (dice: Dice): number => Math.sqrt(1 - Math.sqrt(1 - dice.next()));

/** Dots in each pipe. */
export const CELLS = 130;
/** Length of the pipes that is shown, m. */
export const LONG = 17.5e-3;
/** Pressure drop on each metre: enough for 20 cm a second in the healthy pipe. */
export const DROP = (8 * STICKY * 0.2) / RADIUS ** 2;
/** What the healthy pipe lets through. */
export const NORMAL = steady(RADIUS, DROP);

/** `wide` is the width of the changed pipe, compared with the healthy one. */
export type PipeParams = { wide: number };
export interface PipeState {
  time: number;
  /** Speeds of the rings in the healthy pipe and in the other one, m/s. */
  healthy: number[];
  changed: number[];
  /** What gets through each, m³/s, and what has got through so far, m³. */
  flowHealthy: number;
  flow: number;
  gotHealthy: number;
  got: number;
  /** Each blood cell: how far along, as a share of the length, its distance from the middle as a share, and its angle. */
  along: number[];
  off: number[];
  angle: number[];
}
/** Two pipes with the same push. One of them can be made narrower or wider. */
export class PipeSolver extends StateSolver<PipeParams, PipeState> {
  readonly dt = 5e-4;
  protected begin(): PipeState {
    const list = (make: () => number) => Array.from({ length: 2 * CELLS }, make);
    return {
      time: 0,
      healthy: new Array(LAYERS).fill(0),
      changed: new Array(LAYERS).fill(0),
      flowHealthy: 0,
      flow: 0,
      gotHealthy: 0,
      got: 0,
      along: list(() => this.dice.next()),
      off: list(() => 0.93 * Math.sqrt(this.dice.next())),
      angle: list(() => 2 * Math.PI * this.dice.next()),
    };
  }
  step(): void {
    const { s, dt } = this;
    const radius = RADIUS * this.p.wide;
    drag(s.healthy, RADIUS, DROP, dt);
    drag(s.changed, radius, DROP, dt);
    s.flowHealthy = flowOf(s.healthy, RADIUS);
    s.flow = flowOf(s.changed, radius);
    s.gotHealthy += s.flowHealthy * dt;
    s.got += s.flow * dt;
    s.time += dt;
    for (let i = 0; i < 2 * CELLS; i++) {
      const u = i < CELLS ? s.healthy : s.changed;
      let along = (s.along[i] as number) + (speedAt(u, s.off[i] as number) * dt) / LONG;
      if (along > 1) {
        along -= 1;
        s.off[i] = 0.93 * comesIn(this.dice);
        s.angle[i] = 2 * Math.PI * this.dice.next();
      }
      s.along[i] = along;
    }
  }
}

/** The narrow place in an artery: its length, m. */
export const PLAQUE = 10e-3;
/** Pressure in the main artery and behind the heart muscle, Pa. */
const [BEFORE, BEHIND] = [97 * MMHG, 5 * MMHG];
/** What the muscle behind this artery needs at rest, m³/s, and how many times as much it can get at most, when healthy. */
export const REST = 1e-6;
export const RESERVE = 4.5;
/** Least resistance of the small vessels behind, when all of them are wide open. */
const OPEN = (BEFORE - BEHIND) / (REST * RESERVE);
/** What the muscle needs while climbing stairs, compared with rest. */
export const STAIRS = 3.4;

/**
 * How much pressure is lost in a narrow place: `a·flow` by drag along the wall, and `b·flow²` in the swirls behind it, where
 * the fast stream comes out (Young and Tsai, 1973). `width` is what is left of the width, from 0 to 1.
 */
export function loss(width: number): { a: number; b: number } {
  const r = RADIUS * width;
  const area = (radius: number) => Math.PI * radius * radius;
  const [narrow, wide] = [1 / area(r), 1 / area(RADIUS)];
  return { a: (8 * STICKY * PLAQUE) / (Math.PI * r ** 4), b: ((DENSITY * 1.52) / 2) * (narrow - wide) ** 2 };
}
/** What gets through a narrow place and the small vessels behind it, m³/s. */
export function through(width: number, small: number, push = BEFORE - BEHIND): number {
  const { a, b } = loss(width);
  const line = a + small;
  return b < 1 ? push / line : (-line + Math.sqrt(line * line + 4 * b * push)) / (2 * b);
}
/** The most that can get through, compared with what the muscle needs at rest. */
export const most = (width: number): number => through(width, OPEN) / REST;

export type HeartParams = {
  /** How much of the width is closed, 0 to 1. */
  narrow: number;
  /** 1 on the stairs, 0 at rest. */
  stairs: number;
  /** 1 with a stent: a tube of metal mesh that holds the artery open. */
  stent: number;
};
export interface HeartState {
  time: number;
  /** Resistance of the small vessels behind, Pa·s/m³. */
  small: number;
  /** What gets through and what is needed, m³/s, both without the pulse. */
  flow: number;
  need: number;
  /** Heartbeats so far. */
  beats: number;
  /** How long the muscle has been short of blood, s, and how long it has had enough. */
  short: number;
  enough: number;
  along: number[];
  off: number[];
  angle: number[];
}
export const HEART_CELLS = 260;
/** Length of the artery that is shown, m, and how many times slower its blood cells are drawn. */
export const SHOWN = 22e-3;
export const SLOWED = 15;
/** Width that is left with a stent. */
const HELD = 0.95;
export const widthOf = ({ narrow, stent }: HeartParams): number => (stent ? Math.max(HELD, 1 - narrow) : 1 - narrow);
/** Width of the artery along its way, compared with its healthy one. `along` goes from 0 to 1. */
export function shape(width: number, along: number): number {
  const x = Math.abs(along - 0.5) * (SHOWN / PLAQUE) * 2;
  const step = Math.min(1, Math.max(0, (x - 0.55) / 0.75));
  return width + (1 - width) * step * step * (3 - 2 * step);
}
/** An artery of the heart. The small vessels behind it open as far as they must, and as far as they can. */
export class HeartSolver extends StateSolver<HeartParams, HeartState> {
  readonly dt = 1 / 120;
  protected begin(): HeartState {
    const list = (make: () => number) => Array.from({ length: HEART_CELLS }, make);
    return {
      time: 0,
      small: (BEFORE - BEHIND) / REST,
      flow: REST,
      need: REST,
      beats: 0,
      short: 0,
      enough: 0,
      along: list(() => this.dice.next()),
      off: list(() => 0.93 * Math.sqrt(this.dice.next())),
      angle: list(() => 2 * Math.PI * this.dice.next()),
    };
  }
  step(): void {
    const { s, p, dt } = this;
    const width = widthOf(p);
    const need = REST * (p.stairs ? STAIRS : 1);
    s.need += (need - s.need) * (dt / 2);
    // The small vessels open when too little comes, within a few seconds.
    s.small *= Math.exp(((s.flow - s.need) / s.need) * (dt / 1.2));
    s.small = Math.max(OPEN, s.small);
    s.flow = through(width, s.small);
    const lacks = s.flow < 0.93 * s.need;
    s.short = lacks ? s.short + dt : 0;
    s.enough = lacks ? 0 : s.enough + dt;
    s.time += dt;
    s.beats += dt * (1.15 + 0.85 * Math.min(1, (s.need / REST - 1) / (STAIRS - 1)));
    const pulse = 1 + 0.45 * Math.cos(2 * Math.PI * s.beats);
    for (let i = 0; i < HEART_CELLS; i++) {
      const [along, off] = [s.along[i] as number, s.off[i] as number];
      const r = RADIUS * shape(width, along);
      const speed = (2 * s.flow * pulse * (1 - off * off)) / (Math.PI * r * r);
      const next = along + (speed * dt) / SLOWED / SHOWN;
      s.along[i] = next % 1;
      if (next < 1) continue;
      s.off[i] = 0.93 * comesIn(this.dice);
      s.angle[i] = 2 * Math.PI * this.dice.next();
    }
  }
}
