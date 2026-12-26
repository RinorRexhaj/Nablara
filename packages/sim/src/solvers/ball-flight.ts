import type { Vec3 } from '../solver.ts';
import { StateSolver } from '../state.ts';

const G = 9.81;
/** Air at sea level, kg/m³. */
export const AIR = 1.2;
/** A football: its mass, kg, and its radius, m. */
export const BALL = { mass: 0.43, radius: 0.11 };
export const CROSS = Math.PI * BALL.radius ** 2;
/** How much a fast football is held back. Measured in wind tunnels, for speeds above about 15 m/s. */
const DRAG = 0.25;

export type FlightParams = {
  /** m/s. */
  speed: number;
  /** Turns per second. Positive bends the ball to the kicker's left. */
  spin: number;
  /** Upward and sideways, in radians. Positive is to the right. */
  up: number;
  aside: number;
  /** 1 with air, 0 without. */
  air: number;
};
export type FlightState = {
  /** x is forward, y up and z to the right, from where the ball lies, m. */
  at: number[];
  going: number[];
  /** What the spinning ball gets from the air, sideways, in times its weight. */
  side: number[];
  turned: number;
  /** 0 in the air, 1 on the ground, 2 in the goal, 3 hit the wall, 4 the keeper held it, 5 missed. */
  end: number;
  /** How it got past the wall: 1 beside it, 2 over it. */
  passed: number;
  /** How far it is from the straight line that it was kicked along, m. Positive is to the right. */
  bent: number;
};

export interface Pitch {
  /** How far away the goal is, m. */
  goal: number;
  /** Middles of the players in the wall, and of the keeper: x, z. */
  wall: readonly (readonly [number, number])[];
  keeper: readonly [number, number];
}
/** Inner size of a goal, m. */
export const GOAL = { width: 7.32, height: 2.44 };
/** Players are this wide to each side, and jump this high, m. */
export const PLAYER = { half: 0.27, height: 1.95 };

/** How strongly spin bends the flight. It grows with the spin of the ball's skin against its speed, and then less and less. */
export function lift(skin: number, speed: number): number {
  const share = skin / speed;
  return share / (0.4 + 2.32 * share);
}

/** A ball with spin in still air: its weight, the drag of the air, and the push to the side. */
export class BallFlightSolver extends StateSolver<FlightParams, FlightState> {
  readonly dt = 1 / 500;
  private readonly pitch: Pitch | null;
  private readonly drag: number;

  constructor(pitch: Pitch | null = null, drag = DRAG) {
    super();
    this.pitch = pitch;
    this.drag = drag;
  }

  protected begin({ speed, up, aside }: FlightParams): FlightState {
    const level = speed * Math.cos(up);
    const going = [level * Math.cos(aside), speed * Math.sin(up), level * Math.sin(aside)];
    return { at: [0, BALL.radius, 0], going, side: [0, 0, 0], turned: 0, end: 0, passed: 0, bent: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    if (s.end) return;
    // The middle of the step, and then the whole step with the push found there.
    const at = s.at as Vec3;
    const going = s.going as Vec3;
    const first = this.push(going);
    const half = going.map((v, i) => v + ((first[i] as number) * dt) / 2) as Vec3;
    const then = this.push(half);
    s.at = at.map((x, i) => x + (half[i] as number) * dt);
    s.going = going.map((v, i) => v + (then[i] as number) * dt);
    s.side = this.sideways(s.going as Vec3).map((a) => a / G);
    s.turned += 2 * Math.PI * p.spin * dt;
    s.bent = (s.at[2] as number) * Math.cos(p.aside) - (s.at[0] as number) * Math.sin(p.aside);
    if ((s.at[1] as number) < BALL.radius) s.end = 1;
    if (this.pitch) this.meet(at, this.pitch);
  }

  /** Acceleration, m/s². */
  private push(going: Vec3): Vec3 {
    const speed = Math.hypot(...going);
    const drag = (this.p.air * 0.5 * AIR * CROSS * this.drag * speed) / BALL.mass;
    const side = this.sideways(going);
    return [side[0] - drag * going[0], -G - drag * going[1], side[2] - drag * going[2]];
  }

  /** The ball turns about an upright axle, so the air pushes it level and across its flight. */
  private sideways([x, , z]: Vec3): Vec3 {
    const { spin, air } = this.p;
    const speed = Math.hypot(...(this.s.going as Vec3));
    const level = Math.hypot(x, z);
    if (!spin || !air || !level) return [0, 0, 0];
    const push =
      (0.5 * AIR * CROSS * speed * level * lift(2 * Math.PI * Math.abs(spin) * BALL.radius, speed)) / BALL.mass;
    const way = Math.sign(spin);
    return [(way * push * z) / level, 0, (-way * push * x) / level];
  }

  private meet(before: Vec3, { goal, wall, keeper }: Pitch): void {
    const { s } = this;
    const [x = 0, y = 0, z = 0] = s.at;
    const line = wall[0]?.[0] ?? goal;
    if (before[0] < line && x >= line)
      s.passed = wall.every(([, middle]) => Math.abs(z - middle) > PLAYER.half) ? 1 : 2;
    for (const [i, [px, pz]] of [...wall, keeper].entries()) {
      const near = Math.hypot(x - px, Math.max(0, Math.abs(z - pz) - PLAYER.half + 0.1));
      const reach = i < wall.length ? PLAYER.height : PLAYER.height + 0.4;
      if (near < 0.1 + BALL.radius && y < reach) s.end = i < wall.length ? 3 : 4;
    }
    if (s.end > 1 || x < goal || before[0] >= goal) {
      if (s.end === 1 && x > goal) s.end = 5;
      return;
    }
    const inside = Math.abs(z) < GOAL.width / 2 - BALL.radius && y < GOAL.height - BALL.radius;
    s.end = inside ? 2 : 5;
  }
}
