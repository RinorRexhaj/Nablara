import { StateSolver } from '../state.ts';

const G = 9.81;
/** A camera drone: mass, kg, and from its middle to a propeller, forward and sideways, m. */
export const DRONE = { mass: 1.2, arm: 0.14 };
/** Turning the air needs a twist: this many N m for each N of push. */
const TWIST = 0.016;
/** How hard it is to tip and to turn round, kg m². */
const TIP = 0.012;
const ROUND = 0.022;

export type StandParams = {
  /** Push of each propeller, N. The first letter says front or back, the second left or right. */
  fl: number;
  fr: number;
  bl: number;
  br: number;
};
export type StandState = {
  /** How far it leans forward and to the right, in radians, and how fast that changes. */
  forward: number;
  right: number;
  forwardRate: number;
  rightRate: number;
  /** How far it has turned round, seen from above and against the clock, and how fast. */
  turned: number;
  turning: number;
};
/** On the stand it hangs from a joint a little above its weight, so it swings back level by itself, m. */
export const HANGS = 0.05;

/** A drone on a ball joint. It can tip and turn, but not fly away. */
export class StandSolver extends StateSolver<StandParams, StandState> {
  readonly dt = 1 / 500;

  protected begin(): StandState {
    return { forward: 0, right: 0, forwardRate: 0, rightRate: 0, turned: 0, turning: 0 };
  }

  step(): void {
    const { s, dt } = this;
    const { fl, fr, bl, br } = this.p;
    const { arm, mass } = DRONE;
    const swing = (lean: number, rate: number, push: number) => {
      const next = rate + ((push * arm - mass * G * HANGS * Math.sin(lean) - 0.05 * rate) / TIP) * dt;
      return [lean + next * dt, next] as const;
    };
    // More push behind tips it forward, and more push on the left tips it to the right.
    [s.forward, s.forwardRate] = swing(s.forward, s.forwardRate, bl + br - fl - fr);
    [s.right, s.rightRate] = swing(s.right, s.rightRate, fl + bl - fr - br);
    // Two propellers go round one way and two the other. Each twists the drone against its own way.
    s.turning += ((TWIST * (fl + br - fr - bl) - 0.02 * s.turning) / ROUND) * dt;
    s.turned += s.turning * dt;
  }
}

export type FlightPlan = {
  /** Push of all four together, as a share of the weight. */
  power: number;
  /** How far it is told to lean forward, in radians. */
  lean: number;
  /** Wind that blows against it, m/s. */
  wind: number;
};
export type DroneState = {
  /** How far ahead and how high, m. */
  along: number;
  height: number;
  speed: number;
  rise: number;
  /** How far it leans now, in radians, and how fast that changes. */
  lean: number;
  rate: number;
  /** Push of the two front and the two back propellers, N each. */
  front: number;
  back: number;
  /** How long it has hung in one place in the wind, in seconds. */
  still: number;
};
/** Air drag: N for each (m/s)². */
export const DRONE_DRAG = 0.045;
/** From here on, its own computer keeps it from going higher. */
const TOP = 30;

/** A drone in the wind. Its computer turns "lean this far" into more push behind or in front, many times a second. */
export class DroneSolver extends StateSolver<FlightPlan, DroneState> {
  readonly dt = 1 / 500;
  private readonly start: number;

  constructor(start: number) {
    super();
    this.start = start;
  }

  protected begin(): DroneState {
    const quarter = (DRONE.mass * G) / 4;
    return {
      along: 0,
      height: this.start,
      speed: 0,
      rise: 0,
      lean: 0,
      rate: 0,
      front: quarter,
      back: quarter,
      still: 0,
    };
  }

  step(): void {
    const { s, p, dt } = this;
    const { mass, arm } = DRONE;
    const all = p.power * mass * G;
    // The computer asks for a tilt that settles in about a fifth of a second, and splits the push to get it.
    const twist = TIP * (90 * (p.lean - s.lean) - 16 * s.rate);
    const most = all / 4;
    const more = Math.max(-most, Math.min(most, twist / (4 * arm)));
    s.back = all / 4 + more;
    s.front = all / 4 - more;
    s.rate += ((4 * more * arm) / TIP) * dt;
    s.lean += s.rate * dt;
    const [through, up] = [s.speed + p.wind, s.rise];
    const drag = DRONE_DRAG * Math.hypot(through, up);
    s.speed += ((all * Math.sin(s.lean) - drag * through) / mass) * dt;
    s.rise += ((all * Math.cos(s.lean) - drag * up) / mass - G) * dt;
    s.along += s.speed * dt;
    s.height += s.rise * dt;
    if (s.height < 0 || s.height > TOP) {
      s.height = Math.min(TOP, Math.max(0, s.height));
      s.rise = 0;
      if (!s.height) s.speed = 0;
    }
    s.still = Math.hypot(s.speed, s.rise) < 0.35 && s.height > 0.5 ? s.still + dt : 0;
  }
}
