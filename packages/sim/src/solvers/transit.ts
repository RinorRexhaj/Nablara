import { StateSolver } from '../state.ts';
import { covered } from './moon.ts';

/** The Sun: gravity times mass, m³/s², and radius, m. */
const [SUN_GM, SUN_RADIUS] = [1.32712440018e20, 6.957e8];
export const EARTH_RADIUS = 6.371e6;
export const AU = 1.495979e11;
const DAY = 86_400;

/** Days for one round at a distance from a star like the Sun. */
export const yearAt = (far: number, gm = SUN_GM): number => (2 * Math.PI * Math.sqrt(far ** 3 / gm)) / DAY;

export type TransitParams = {
  /** Radius of the planet, m. */
  size: number;
  /** Distance from the star, m. */
  far: number;
  /** How much its way leans against your line of sight, in radians. */
  lean: number;
};
export type TransitState = {
  /** Days. */
  time: number;
  /** The planet's place on its way: a full turn is right in front of the star. */
  turn: number;
  /** Beside the star's middle, above it, and toward you, in radii of the star. */
  at: number[];
  /** Light that arrives, as a share of what the star sends. */
  light: number;
  /** The least light so far, and how many dips. */
  least: number;
  dips: number;
};

/** A planet goes around a star like the Sun. When it passes in front, a little of the light is missing. */
export class TransitSolver extends StateSolver<TransitParams, TransitState> {
  readonly dt = 1 / 480;
  protected begin(): TransitState {
    return { time: 0, turn: -0.9, at: [0, 0, 0], light: 1, least: 1, dips: 0 };
  }
  private look(): void {
    const { s, p } = this;
    const far = p.far / SUN_RADIUS;
    const [side, front] = [far * Math.sin(s.turn), far * Math.cos(s.turn)];
    s.at = [side, -front * Math.sin(p.lean), front * Math.cos(p.lean)];
    const hidden = (s.at[2] ?? 0) > 0 ? covered(p.size / SUN_RADIUS, Math.hypot(side, s.at[1] ?? 0)) : 0;
    s.light = 1 - hidden;
  }
  protected override changed(): void {
    this.s.least = 1;
    this.look();
  }
  step(): void {
    const { s, p, dt } = this;
    const before = s.light;
    s.time += dt;
    s.turn += (2 * Math.PI * dt) / yearAt(p.far);
    this.look();
    s.least = Math.min(s.least, s.light);
    if (before === 1 && s.light < 1) s.dips++;
  }
}

/** A small red star with seven planets, 41 light years away: days for one round, and radii in Earth's radii. */
export const SEVEN = [
  { name: 'b', days: 1.510826, size: 1.116, late: 0.31 },
  { name: 'c', days: 2.421937, size: 1.097, late: 1.52 },
  { name: 'd', days: 4.049219, size: 0.788, late: 2.63 },
  { name: 'e', days: 6.101013, size: 0.92, late: 0.94 },
  { name: 'f', days: 9.20754, size: 1.045, late: 5.05 },
  { name: 'g', days: 12.352446, size: 1.129, late: 3.36 },
  { name: 'h', days: 18.772866, size: 0.755, late: 9.27 },
] as const;
/** That star: gravity times mass, and radius, as shares of the Sun's. */
export const RED = { mass: 0.0898, radius: 0.1192 };
/** Distance of a planet from it, in radii of the star. */
export const farFrom = (days: number): number =>
  Math.cbrt(RED.mass * SUN_GM * ((days * DAY) / (2 * Math.PI)) ** 2) / (RED.radius * SUN_RADIUS);

/** Light of the star at some time, in days, as a share of the full light. All ways are seen exactly from the side. */
export function redLight(time: number): number {
  let hidden = 0;
  for (const { days, size, late } of SEVEN) {
    const turn = (2 * Math.PI * (time - late)) / days;
    if (Math.cos(turn) < 0.9) continue;
    hidden += covered((size * EARTH_RADIUS) / (RED.radius * SUN_RADIUS), Math.abs(farFrom(days) * Math.sin(turn)));
  }
  return 1 - hidden;
}
/** The dip of a planet, in days from its beginning to its end. */
export const dipOf = (days: number, size: number): number =>
  (days / Math.PI) * Math.asin((1 + (size * EARTH_RADIUS) / (RED.radius * SUN_RADIUS)) / farFrom(days));

/** The planet whose time for one round is `days`, near enough that its dips stand in one column. */
export const planetAt = (days: number): number => SEVEN.findIndex((planet) => Math.abs(planet.days - days) <= 0.0051);

export type FoldParams = {
  /** The light is cut into pieces this long, in days, and they are laid under each other. */
  fold: number;
};
export type FoldState = {
  /** Days watched so far. */
  time: number;
  light: number;
  /** Which planets have been found: 1 for each. */
  found: number[];
  /** For how long the present guess has been right, s. It must hold for a moment, or a slider in passing finds them all. */
  right: number;
};

/** A telescope watches the star, day after day. */
export class FoldSolver extends StateSolver<FoldParams, FoldState> {
  readonly dt = 1 / 120;
  protected begin(): FoldState {
    // Some weeks have been watched already.
    return { time: 60, light: 1, found: SEVEN.map(() => 0), right: 0 };
  }
  protected override changed(): void {
    this.s.light = redLight(this.s.time);
    this.s.right = 0;
  }
  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    s.light = redLight(s.time);
    const which = planetAt(p.fold);
    s.right = which < 0 ? 0 : s.right + dt;
    if (which >= 0 && s.right > 0.4) s.found[which] = 1;
  }
}
