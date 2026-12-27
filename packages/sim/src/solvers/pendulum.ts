import { StateSolver } from '../state.ts';

export const GRAVITY = 9.81;
/** Earth turns once in this time against the stars, s. */
export const STAR_DAY = 86164;
export const EARTH_TURN = (2 * Math.PI) / STAR_DAY;

export type PendulumState = {
  /** The weight, seen by someone standing on the floor: sideways from the middle, m. The floor turns from x toward y. */
  at: number[];
  going: number[];
  /** How fast the floor turns now, and how far it has turned, seen from outside, in radians. */
  turn: number;
  floor: number;
  /** How far the line of the swing has turned on the floor. Negative is against the floor's own turn. */
  line: number;
  /** 1 for each peg that has been knocked over. They stand in a circle, the first one on +x. */
  pegs: number[];
};
export interface PendulumPlace<P> {
  /** How fast the floor turns about the wire with these settings, seen from above, radians per second. */
  turn: (p: Readonly<P>) => number;
  /** Length of the wire, m. */
  length: number;
  /** How far to the side it is let go, m. */
  start: number;
  /** Pegs in a circle, a little inside the swing. 0 for none. */
  pegs: number;
  /**
   * On a turntable, someone in the room lets the weight go, and the outward push of the turning floor counts too. On Earth
   * the one who lets go turns along, and the outward push is part of what we call down.
   */
  table: boolean;
  dt: number;
}

/**
 * A weight on a long wire, seen from a floor that turns. The swing is small, so it swings like a spring. The turning floor
 * adds a sideways push that only turns the direction of flight, like a magnet does to a charge: so the steps are the same as
 * for a charged particle, and the swing neither grows nor shrinks.
 */
export class PendulumSolver<P extends object> extends StateSolver<P, PendulumState> {
  readonly dt: number;
  private readonly place: PendulumPlace<P>;
  /** Swings per second times 2π. */
  readonly pace: number;

  constructor(place: PendulumPlace<P>) {
    super();
    this.place = place;
    this.dt = place.dt;
    this.pace = Math.sqrt(GRAVITY / place.length);
  }

  protected begin(p: P): PendulumState {
    const { start, pegs, table } = this.place;
    const turn = this.place.turn(p);
    const going = [0, table ? -turn * start : 0];
    return { at: [start, 0], going, turn, floor: 0, line: 0, pegs: Array.from({ length: pegs }, () => 0) };
  }

  /** The floor turns faster or slower. The weight doesn't notice, so on the floor its speed looks different. */
  protected override changed(): void {
    const { s } = this;
    const turn = this.place.turn(this.p);
    const [x = 0, y = 0] = s.at;
    const [u = 0, v = 0] = s.going;
    s.going = [u + (turn - s.turn) * y, v - (turn - s.turn) * x];
    s.turn = turn;
  }

  step(): void {
    const { s, dt } = this;
    this.pull(dt / 2);
    // The sideways push turns the velocity by twice the floor's turn, the other way.
    const [cos, sin] = [Math.cos(2 * s.turn * dt), -Math.sin(2 * s.turn * dt)];
    const [u = 0, v = 0] = s.going;
    // Half of the way before the turn and half after it.
    const [x = 0, y = 0] = s.at;
    s.going = [u * cos - v * sin, u * sin + v * cos];
    s.at = [x + ((u + (s.going[0] as number)) * dt) / 2, y + ((v + (s.going[1] as number)) * dt) / 2];
    this.pull(dt / 2);
    s.floor += s.turn * dt;
    this.follow();
    this.knock();
  }

  override invariants(): Record<string, number> {
    const { at, going } = this.s;
    const [x = 0, y = 0] = at;
    const outward = this.place.table ? this.s.turn ** 2 : 0;
    return { energy: Math.hypot(...going) ** 2 / 2 + ((this.pace ** 2 - outward) * (x * x + y * y)) / 2 };
  }

  private pull(dt: number): void {
    const { at, going } = this.s;
    const back = this.pace ** 2 - (this.place.table ? this.s.turn ** 2 : 0);
    for (const i of [0, 1]) going[i] = (going[i] as number) - (at[i] as number) * back * dt;
  }

  /** The long axis of the narrow oval that the weight is on. A line has no front, so half a turn changes nothing. */
  private follow(): void {
    const { s, pace } = this;
    const [x = 0, y = 0] = s.at;
    const [toX = 0, toY = 0] = s.going;
    const [u, v] = [(toX - s.turn * y) / pace, (toY + s.turn * x) / pace]; // as seen from outside
    const angle = Math.atan2(2 * (x * y + u * v), x * x + u * u - y * y - v * v) / 2;
    const change = angle - s.line;
    s.line += change - Math.PI * Math.round(change / Math.PI);
  }

  private knock(): void {
    const { s, place } = this;
    const [x = 0, y = 0] = s.at;
    if (!place.pegs || Math.hypot(x, y) < 0.93 * place.start) return;
    const turn = (Math.atan2(y, x) / (2 * Math.PI)) * place.pegs;
    const near = Math.round(turn);
    // The weight is as wide as a quarter of the way from one peg to the next.
    if (Math.abs(turn - near) < 0.25) s.pegs[(near + place.pegs) % place.pegs] = 1;
  }
}
