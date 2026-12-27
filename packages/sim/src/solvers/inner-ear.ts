import { StateSolver } from '../state.ts';

const DEGREE = Math.PI / 180;
/** The liquid in the canal is held back by the walls within this time, s: they are very close. */
export const SHORT = 0.005;
/** The soft flap needs this long to push itself back upright, s (measured in animals: 4 to 7). */
export const FLAP = 5.7;
/** How long people feel a steady turn in the dark, s: the brain keeps the signal of the flap for longer. */
export const FELT = 15.8;

/**
 * The liquid in a ring that turns: `lag` is how far it has fallen behind the ring, in radians, and `rate` how fast. The walls
 * drag it along, and the flap that closes the ring pushes back like a soft spring. `speeding` is how much faster the ring
 * gets, rad/s². (Steinhausen, 1933.)
 */
export function sway(
  lag: number,
  rate: number,
  speeding: number,
  spring: number,
  dt: number,
): [lag: number, rate: number] {
  // rate' = −speeding − rate/SHORT − lag/(SHORT·spring). It is solved exactly for a steady push.
  const [b, k] = [1 / SHORT, 1 / (SHORT * spring)];
  const root = Math.sqrt(b * b - 4 * k);
  const [fast, slow] = [(-b - root) / 2, (-b + root) / 2];
  const rest = -speeding / k;
  const off = lag - rest;
  const c = (rate - slow * off) / (fast - slow);
  const [ef, es] = [Math.exp(fast * dt), Math.exp(slow * dt)];
  return [rest + c * ef + (off - c) * es, c * fast * ef + (off - c) * slow * es];
}
/** The turning that the flap reports, rad/s: how far it is bent. In a short turn, this is just how fast the head turns. */
export const reported = (lag: number): number => -lag / SHORT;

export type RingParams = {
  /** Speed of the turntable, rad/s, and 1 while it is on. */
  speed: number;
  on: number;
  /** How long the flap needs to stand up again, s. */
  spring: number;
};
export interface RingState {
  time: number;
  /** How far the ring has turned, and how fast it turns, rad and rad/s. */
  turn: number;
  speed: number;
  lag: number;
  rate: number;
  /** What the flap reports, rad/s. */
  bent: number;
  /** How long the ring has turned evenly, s. */
  steady: number;
}
/** A ring full of liquid on a turntable, closed by a soft flap. */
export class RingSolver extends StateSolver<RingParams, RingState> {
  readonly dt = 1 / 240;
  protected begin(): RingState {
    return { time: 0, turn: 0, speed: 0, lag: 0, rate: 0, bent: 0, steady: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    const want = p.on ? p.speed : 0;
    // The motor needs about half a second to reach its speed.
    const most = 260 * DEGREE * dt;
    const change = Math.max(-most, Math.min(most, want - s.speed));
    [s.lag, s.rate] = sway(s.lag, s.rate, change / dt, p.spring, dt);
    s.turn += (s.speed + change / 2) * dt;
    s.speed += change;
    s.steady = change === 0 ? s.steady + dt : 0;
    s.bent = reported(s.lag);
    s.time += dt;
  }
}

/** Slower turns than this are not felt at all, rad/s. */
export const LEAST = 2 * DEGREE;
/** The plane leans this far in its turn. */
export const LEAN = 30 * DEGREE;
export type PilotParams = {
  /** 1 to lean to the right, 0 to fly level. */
  lean: number;
  /** How fast the plane rolls, rad/s. */
  roll: number;
};
export interface PilotState {
  time: number;
  /** How far the plane leans to the right, and how fast it rolls. */
  bank: number;
  rolling: number;
  lag: number;
  rate: number;
  /** How the plane leans in the pilot's feeling. */
  felt: number;
  /** The furthest it leant without being felt. */
  hidden: number;
  /** How far the plane has turned to the right, rad. */
  heading: number;
}
/** A plane in the clouds. The pilot feels only what the ring in the inner ear reports. */
export class PilotSolver extends StateSolver<PilotParams, PilotState> {
  readonly dt = 1 / 240;
  protected begin(): PilotState {
    return { time: 0, bank: 0, rolling: 0, lag: 0, rate: 0, felt: 0, hidden: 0, heading: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    const way = (p.lean ? LEAN : 0) - s.bank;
    // It rolls evenly, starts and stops softly, and never overshoots.
    const want = Math.sign(way) * Math.min(p.roll, Math.abs(way) * 2.5);
    const change = (want - s.rolling) * (1 - Math.exp(-dt / 0.15));
    [s.lag, s.rate] = sway(s.lag, s.rate, change / dt, FLAP, dt);
    s.rolling += change;
    s.bank += s.rolling * dt;
    const bent = reported(s.lag);
    if (Math.abs(bent) > LEAST) s.felt += bent * dt;
    if (Math.abs(s.felt) < 3 * DEGREE) s.hidden = Math.max(s.hidden, s.bank);
    // A plane that leans flies a curve: at 60 m/s, with gravity and the lean.
    s.heading += ((9.81 * Math.tan(s.bank)) / 60) * dt;
    s.time += dt;
  }
}
