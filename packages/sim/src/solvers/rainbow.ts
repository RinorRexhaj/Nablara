import { SPECTRUM, sunSeen } from '../colour.ts';
import { mirrored } from '../optics.ts';
import { StateSolver } from '../state.ts';

const DEGREE = Math.PI / 180;
/** How many times slower light is in water. It fits the measured 1.3427 at 405 nm, 1.3330 at 589 nm and 1.3311 at 656 nm. */
export const waterSlows = (nm: number): number => 1.324 + 3046 / nm ** 2;

export interface DropRay {
  /** Where the light goes in, bounces and comes out, on a drop with radius 1. The sun is on the left. */
  points: readonly (readonly [x: number, y: number])[];
  /** The direction in which it leaves, and the angle between that and the way back to the sun, in radians. */
  way: readonly [number, number];
  angle: number;
  /** The share of the light that is left. */
  left: number;
}
/** One ray through a drop: in, one bounce at the back, and out. `high` is how far from the middle it hits, from 0 to 1. */
export function throughDrop(high: number, slower: number): DropRay {
  const into = Math.asin(Math.min(0.9999, high));
  const inside = Math.asin(Math.min(0.9999, high) / slower);
  const at = (turn: number): [number, number] => [Math.cos(turn), Math.sin(turn)];
  const first = Math.PI - into;
  const step = Math.PI - 2 * inside;
  const angle = 4 * inside - 2 * into;
  // Light that vibrates across and along the plane of the bounce: half of each.
  const [across, along] = mirrored(Math.cos(into), slower);
  const [backA, backB] = mirrored(Math.cos(inside), 1 / slower);
  const left = ((1 - across) ** 2 * backA + (1 - along) ** 2 * backB) / 2;
  return {
    points: [at(first), at(first + step), at(first + 2 * step)],
    way: [-Math.cos(angle), -Math.sin(angle)],
    angle,
    left,
  };
}
/** Where a colour is brightest: many rays leave at nearly the same angle there. In radians from the point opposite the sun. */
export function bowAngle(nm: number): number {
  const slower = waterSlows(nm);
  // The exact place of the turning point: sin² = (4 − n²) / 3.
  return throughDrop(Math.sqrt((4 - slower ** 2) / 3), slower).angle;
}

/** How bright a drop is for angles from 0 to 60°, in steps of a tenth of a degree, as red, green and blue. */
export function bowLight(): Float64Array {
  const bins = 600;
  const table = new Map<number, Float64Array>();
  const rays = 6000;
  for (const nm of SPECTRUM) {
    const slower = waterSlows(nm);
    const hist = new Float64Array(bins);
    for (let i = 0; i < rays; i++) {
      const high = Math.sqrt((i + 0.5) / rays);
      const { angle, left } = throughDrop(high, slower);
      const degrees = angle / DEGREE;
      if (degrees < 0) continue;
      // Spread over the ring of sky that this angle covers.
      const n = Math.min(bins - 1, Math.floor(degrees * 10));
      hist[n] = (hist[n] as number) + left / rays / Math.sin(Math.max(angle, DEGREE));
    }
    // The sun is half a degree wide, and washes the colours out a little.
    const soft = hist.map((_, i) => {
      let sum = 0;
      for (let d = -2; d <= 2; d++) sum += hist[Math.min(bins - 1, Math.max(0, i + d))] ?? 0;
      return sum / 5;
    });
    table.set(nm, soft);
  }
  const out = new Float64Array(bins * 3);
  for (let n = 0; n < bins; n++)
    out.set(
      sunSeen((nm) => table.get(nm)?.[n] ?? 0),
      n * 3,
    );
  const most = Math.max(...out);
  return out.map((v) => v / most);
}

export type DropParams = {
  /** How far from the middle the light hits the drop, from 0 to 1. */
  high: number;
};
export type DropState = {
  /** The angle at which red and violet light leave, in radians from the way back to the sun. */
  red: number;
  violet: number;
  furthest: number;
};
export class DropSolver extends StateSolver<DropParams, DropState> {
  readonly dt = 1 / 60;
  protected begin(): DropState {
    return { red: 0, violet: 0, furthest: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    s.red = throughDrop(p.high, waterSlows(650)).angle;
    s.violet = throughDrop(p.high, waterSlows(420)).angle;
    s.furthest = Math.max(s.furthest, s.red);
  }
  step(): void {}
}

export type BowParams = {
  /** Height of the sun, in radians, and where you want to stand, m toward the rainbow. */
  sun: number;
  place: number;
};
export type BowState = {
  place: number;
  walked: number;
  /** Height of the top of the bow above the ground, in radians. Below 0 there is none. */
  top: number;
};
/** You, in front of a curtain of rain. You run to where you want to stand. */
export class BowSolver extends StateSolver<BowParams, BowState> {
  readonly dt = 1 / 60;
  protected begin(p: BowParams): BowState {
    return { place: p.place, walked: 0, top: bowAngle(650) - p.sun };
  }
  protected override changed(): void {
    this.s.top = bowAngle(650) - this.p.sun;
  }
  step(): void {
    const { s, p, dt } = this;
    const go = Math.max(-5 * dt, Math.min(5 * dt, p.place - s.place));
    s.place += go;
    s.walked += Math.abs(go);
  }
}
