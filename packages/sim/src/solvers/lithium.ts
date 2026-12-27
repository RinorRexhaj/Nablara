import { StateSolver } from '../state.ts';

/** Charge of a phone battery, C (3 ampere hours), and what its own insides resist, Ω. */
export const HOLDS = 3 * 3600;
const INNER = 0.12;
/** Lithium atoms that are drawn. Each one stands for the same share of the charge. */
export const DRAWN = 48;

/** Voltage of a battery that is this full, V. A typical curve: it falls slowly, and fast at the end. */
export const volts = (full: number): number => 3.35 + 0.85 * full - 0.45 * Math.exp(-28 * full);

export type CellParams = {
  /** What is connected: 0 nothing, 1 a lamp, 2 a charger. */
  joined: number;
  /** Resistance of the lamp, or strength of the charger: from 1 to 4. */
  strong: number;
};
export type CellState = {
  time: number;
  /** How full it is, and how full it was at the lowest. */
  full: number;
  least: number;
  /** Current through the wire, A. It counts as minus while the battery is charged. */
  current: number;
  volts: number;
  /** Energy for the lamp, heat inside, and energy from the charger, J. */
  lamp: number;
  heat: number;
  charger: number;
};
/** A battery with a lamp or a charger. For each lithium ion inside, one electron takes the way through the wire. */
export class CellSolver extends StateSolver<CellParams, CellState> {
  readonly dt = 5;
  protected begin(): CellState {
    return { time: 0, full: 1, least: 1, current: 0, volts: volts(1), lamp: 0, heat: 0, charger: 0 };
  }
  protected override changed(): void {
    this.flow();
  }
  private flow(): void {
    const { s, p } = this;
    const own = volts(s.full);
    s.current = 0;
    if (p.joined === 1 && s.full > 0) s.current = own / (12 / p.strong + INNER);
    // A charger gives the same current until the battery is nearly full, and then less and less.
    if (p.joined === 2 && s.full < 1) s.current = -Math.min(0.9 * p.strong, (4.32 - own) / INNER);
    s.volts = own - s.current * INNER;
  }
  step(): void {
    const { s, dt } = this;
    s.time += dt;
    this.flow();
    const most = s.current > 0 ? s.full : 1 - s.full;
    const go = Math.sign(s.current) * Math.min(Math.abs(s.current) * dt, most * HOLDS);
    if (go > 0) s.lamp += s.volts * go;
    else s.charger -= s.volts * go;
    s.heat += Math.abs(go * (volts(s.full) - s.volts));
    s.full -= go / HOLDS;
    if (s.full < 1e-9) s.full = 0;
    if (s.full > 1 - 1e-9) s.full = 1;
    s.least = Math.min(s.least, s.full);
  }
}

/** A grain of graphite in the battery: shells it is cut into, its radius, m, and how fast lithium drifts in it, m²/s. */
export const SHELLS = 32;
const GRAIN = 1e-5;
const DRIFTS = 1e-14;
/** Room temperature, K, and how hard it is to get from one place in the grain to the next, J/mol. */
const ROOM = 298;
const JUMP = 35e3;
export const drift = (celsius: number): number =>
  DRIFTS * Math.exp((-JUMP / 8.314) * (1 / (celsius + 273.15) - 1 / ROOM));

export type ChargeParams = {
  /** How fast it is charged: 1 would fill an empty battery in one hour. */
  rate: number;
  /** Temperature, °C. */
  warm: number;
};
export type ChargeState = {
  time: number;
  /** How full each shell of the grain is, from the middle to the outside. */
  shells: Float64Array;
  /** How full the grain is on average, and right at its surface. */
  mean: number;
  surface: number;
  /** Lithium that found no place and turned to metal, as a share of the battery. */
  metal: number;
  /** Charge that was sent in, as a share of the battery. */
  sent: number;
};
/** Share of the ball's volume in a shell. */
const share = (i: number): number => ((i + 1) ** 3 - i ** 3) / SHELLS ** 3;

/** One grain while the battery is charged. Lithium enters at the surface, and drifts inward. */
export class ChargeSolver extends StateSolver<ChargeParams, ChargeState> {
  readonly dt = 1;
  protected begin(): ChargeState {
    const from = 0.1;
    return { time: 0, shells: new Float64Array(SHELLS).fill(from), mean: from, surface: from, metal: 0, sent: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    const thick = GRAIN / SHELLS;
    const go = drift(p.warm) * dt;
    const next = s.shells.slice();
    for (let i = 1; i < SHELLS; i++) {
      // What crosses the border between two shells: its area times the slope, as a share of the ball.
      const flow =
        (3 * go * i ** 2 * ((s.shells[i] as number) - (s.shells[i - 1] as number))) / (thick ** 2 * SHELLS ** 3);
      next[i] = (next[i] as number) - flow / share(i);
      next[i - 1] = (next[i - 1] as number) + flow / share(i - 1);
    }
    const last = SHELLS - 1;
    const comes = (p.rate * dt) / 3600;
    s.sent += comes;
    // Only so much finds a place. The rest stays outside, as metal. Free places take some of the metal back.
    const room = Math.max(0, (1 - (next[last] as number)) * share(last));
    const enters = Math.min(room, comes + Math.min(s.metal, room * 0.02));
    s.metal += comes - enters;
    next[last] = (next[last] as number) + enters / share(last);
    s.shells = next;
    s.mean = 0;
    for (let i = 0; i < SHELLS; i++) s.mean += (next[i] as number) * share(i);
    // The outermost shell stands for its middle. Its surface is a little fuller while lithium comes in.
    const slope = (enters / dt) * (GRAIN / (3 * drift(p.warm)));
    s.surface = s.metal > 1e-9 ? 1 : Math.min(1, (next[last] as number) + slope * (thick / 2));
  }
}
