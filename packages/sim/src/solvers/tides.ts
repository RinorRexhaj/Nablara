import { StateSolver } from '../state.ts';

const G = 9.81;
const EARTH_RADIUS = 6.371e6;
/** The Moon's pull: the constant of gravity times its mass, m³/s². */
const MOON_GM = 4.9028e12;
export const MOON_FAR = 3.844e8;
/** Hours in which Earth turns once under the stars, and in which the Moon goes around it once. */
const [TURN, MONTH] = [23.9345, 27.321661 * 24];
/** Hours from one high water to the next, when only the Moon pulls. */
export const HIGH_TO_HIGH = 1 / (1 / TURN - 1 / MONTH) / 2;

/** The pull of the Moon at a point near Earth, m/s². The Moon stands on +x. */
export function moonPull(x: number, y: number, far: number): [number, number] {
  const [dx, dy] = [far - x, -y];
  const cube = Math.hypot(dx, dy) ** 3;
  return [(MOON_GM * dx) / cube, (MOON_GM * dy) / cube];
}
/** What is left of it when you fall along with the whole Earth, m/s². This is what raises the tides. */
export function leftOver(x: number, y: number, far: number): [number, number] {
  const [px, py] = moonPull(x, y, far);
  return [px - MOON_GM / far ** 2, py];
}
/** How high still water would stand at an angle from the Moon, m. Water without currents, all around Earth. */
export const bulge = (angle: number, far: number): number =>
  ((MOON_GM * EARTH_RADIUS ** 2) / (G * far ** 3)) * (1.5 * Math.cos(angle) ** 2 - 0.5);

export type BulgeParams = {
  /** Distance of the Moon, as a share of the real one. */
  far: number;
  /** 0 shows the Moon's pull, and 1 what is left of it once Earth's own fall is taken away. */
  left: number;
  /** Where the Moon stands at the beginning, in radians. From there it goes on round Earth. */
  round: number;
};
export type BulgeState = {
  /** Hours. */
  time: number;
  /** Turns of Earth and of the Moon, in radians. */
  earth: number;
  moon: number;
  /** Height of the water at the island, m. */
  level: number;
};

/** How far the Moon goes round Earth in so many hours, in radians. */
export const goneIn = (hours: number): number => (2 * Math.PI * hours) / MONTH;

/** An island rides around with Earth, under the two bulges. */
export class BulgeSolver extends StateSolver<BulgeParams, BulgeState> {
  readonly dt = 1 / 30;
  protected begin(): BulgeState {
    return { time: 0, earth: -Math.PI / 2, moon: this.p.round, level: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    s.moon = p.round + goneIn(s.time);
    s.level = bulge(s.earth - s.moon, p.far * MOON_FAR);
  }
  step(): void {
    const { s, dt } = this;
    s.time += dt;
    s.earth += (2 * Math.PI * dt) / TURN;
    this.changed();
  }
}

/** The bay: how deep it is, and how fast friction uses up the water's motion. */
export const BAY = { deep: 75, drag: 1.9e-5 };
/** The tide outside, m: how far the Moon and the Sun each lift the sea above its mean height. */
export const OUTSIDE = { moon: 1, sun: 0.25 };
const RATE = { moon: (2 * Math.PI) / (HIGH_TO_HIGH * 3600), sun: (2 * Math.PI) / (12 * 3600) };
export const CELLS = 60;

/** Friction and motion together, as one complex number: how the wave changes along the bay. Exact, for a steady tide. */
export function growth(long: number, rate: number): number {
  const c = Math.sqrt(G * BAY.deep);
  // kappa² = rate² (1 − i drag/rate) / c²
  const [re, im] = [(rate / c) ** 2, -(rate * BAY.drag) / c ** 2];
  const size = Math.sqrt(Math.hypot(re, im));
  const turn = Math.atan2(im, re) / 2;
  const [a, b] = [size * Math.cos(turn) * long, size * Math.sin(turn) * long];
  return 1 / Math.hypot(Math.cos(a) * Math.cosh(b), Math.sin(a) * Math.sinh(b));
}
export const RATES = RATE;

export type BayParams = {
  /** Length of the bay, m. */
  long: number;
  /** 1 when the Sun pulls as well. */
  sun: number;
};
export type BayState = {
  /** Seconds. */
  time: number;
  /** Height of the water in each piece of the bay, m, from the mouth to the end. */
  high: Float64Array;
  /** Speed of the water between the pieces, m/s. */
  flow: Float64Array;
  /** The sea outside, m. */
  sea: number;
  /** Highest and lowest water at the end, over the latest tide. */
  top: number;
  low: number;
  /** The same over the tide before it: how much the water rises and falls, m. */
  range: number;
  /** When the end was last at its highest, and the sea outside, s. */
  peak: number;
  seaPeak: number;
};

/** Long waves in a bay that is closed at one end. The sea outside rises and falls, and the bay answers. */
export class BaySolver extends StateSolver<BayParams, BayState> {
  readonly dt = 40;

  protected begin(): BayState {
    return {
      time: 0,
      high: new Float64Array(CELLS),
      flow: new Float64Array(CELLS + 1),
      sea: 0,
      top: 0,
      low: 0,
      range: 0,
      peak: 0,
      seaPeak: 0,
    };
  }
  step(): void {
    const { s, p, dt } = this;
    const cell = p.long / CELLS;
    const { high, flow } = s;
    s.time += dt;
    // The tide comes up over the first day, so that it doesn't begin with a splash.
    const start = Math.min(1, s.time / 90_000);
    const before = s.sea;
    s.sea = start * (OUTSIDE.moon * Math.cos(RATE.moon * s.time) + p.sun * OUTSIDE.sun * Math.cos(RATE.sun * s.time));
    const drag = 1 / (1 + BAY.drag * dt);
    for (let i = 0; i < CELLS; i++) {
      // Water runs from high to low. The mouth is half a cell away from the first piece.
      const [from, way] = i ? [high[i - 1] ?? 0, cell] : [s.sea, cell / 2];
      flow[i] = ((flow[i] ?? 0) - (G * dt * ((high[i] ?? 0) - from)) / way) * drag;
    }
    const end = high[CELLS - 1] ?? 0;
    for (let i = 0; i < CELLS; i++)
      high[i] = (high[i] ?? 0) - (BAY.deep * dt * ((flow[i + 1] ?? 0) - (flow[i] ?? 0))) / cell;
    const now = high[CELLS - 1] ?? 0;
    // A tide is counted from one rise through the middle to the next.
    if (end < 0 && now >= 0) {
      s.range = s.top - s.low;
      s.top = s.low = 0;
    }
    if (now > s.top) [s.top, s.peak] = [now, s.time];
    s.low = Math.min(s.low, now);
    if (s.sea > 0 && s.sea > before) s.seaPeak = s.time;
  }
  /** Volume that has come in through the mouth has to be in the bay. */
  override invariants() {
    return { water: this.s.high.reduce((sum, v) => sum + v, 0) };
  }
}
