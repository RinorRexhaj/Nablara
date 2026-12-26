import { cross } from '../optics.ts';
import type { Vec3 } from '../solver.ts';
import { StateSolver } from '../state.ts';

const G = 9.81;

export type GyroParams = {
  /** How fast the wheel turns at the start, radians per second. */
  spin: number;
  /** Extra weight that hangs from the end of the axle, kg. */
  load: number;
};
export type GyroState = {
  /** Which way the axle points from its support to the wheel, as a unit vector. y is up. */
  axle: number[];
  /** What a turning thing keeps, as its speed does for a flying one: "spin", kg m²/s. */
  spin: number[];
  /** How the wheel is turned, as a quaternion, for drawing. */
  turned: number[];
  /** How far the axle has gone round the support, in radians. */
  round: number;
  /** 1 once the axle hangs down at the support. */
  fell: number;
};

/** A bicycle wheel on an axle that is held at one end only. */
export const WHEEL = { mass: 1.2, radius: 0.3, axle: 0.22 };
/** How hard the wheel is to spin, and to tip about its support, kg m². */
export const ABOUT_AXLE = WHEEL.mass * WHEEL.radius ** 2;
const ACROSS = ABOUT_AXLE / 2 + WHEEL.mass * WHEEL.axle ** 2;
/** The axle has fallen when it points down by this much. */
const LOWEST = -0.8;

/**
 * A spinning wheel that gravity tries to tip over. Between two pushes of gravity the axle turns about the wheel's whole
 * spin, and that has an exact answer. So nothing is lost, however long it runs.
 */
export class GyroSolver extends StateSolver<GyroParams, GyroState> {
  readonly dt = 1 / 2000;

  protected begin({ spin }: GyroParams): GyroState {
    return { axle: [1, 0, 0], spin: [ABOUT_AXLE * spin, 0, 0], turned: [0, 0, 0, 1], round: 0, fell: 0 };
  }

  step(): void {
    const { s, dt } = this;
    if (s.fell) return;
    this.tip(dt / 2);
    const spin = s.spin as Vec3;
    const size = Math.hypot(...spin);
    const [x, , z] = s.axle as Vec3;
    if (size > 0) {
      const way: Vec3 = [spin[0] / size, spin[1] / size, spin[2] / size];
      const own = this.along;
      this.turn(way, (size / this.across) * dt);
      this.turn(s.axle as Vec3, own * (1 / ABOUT_AXLE - 1 / this.across) * dt);
    }
    this.tip(dt / 2);
    const [toX, up, toZ] = s.axle as Vec3;
    s.round += Math.atan2(x * toZ - z * toX, x * toX + z * toZ);
    if (up < LOWEST) s.fell = 1;
  }

  override invariants(): Record<string, number> {
    const { s, across } = this;
    const own = this.along;
    const spin = s.spin as Vec3;
    const tipping = (spin[0] ** 2 + spin[1] ** 2 + spin[2] ** 2 - own ** 2) / (2 * across);
    const energy = own ** 2 / (2 * ABOUT_AXLE) + tipping + this.weight * (s.axle[1] as number);
    return { energy, own, upright: spin[1] };
  }

  /** The wheel's spin about its own axle. */
  private get along(): number {
    const { axle, spin } = this.s;
    return axle.reduce((sum, v, i) => sum + v * (spin[i] as number), 0);
  }
  /** The pull of gravity times its lever, N m. */
  private get weight(): number {
    return (WHEEL.mass * WHEEL.axle + this.p.load * 2 * WHEEL.axle) * G;
  }
  private get across(): number {
    return ACROSS + this.p.load * (2 * WHEEL.axle) ** 2;
  }

  /** Gravity pulls down at the end of the axle. That adds spin about a level line across the axle. */
  private tip(dt: number): void {
    const { spin, axle } = this.s;
    const [x = 0, , z = 0] = axle;
    const pull = this.weight * dt;
    spin[0] = (spin[0] as number) + z * pull;
    spin[2] = (spin[2] as number) - x * pull;
  }

  /** Turns the whole wheel about a line, by an angle. */
  private turn(way: Readonly<Vec3>, angle: number): void {
    const { s } = this;
    const [sin, cos] = [Math.sin(angle / 2), Math.cos(angle / 2)];
    const [a, b, c] = [way[0] * sin, way[1] * sin, way[2] * sin];
    const [x = 0, y = 0, z = 0, r = 1] = s.turned;
    s.turned = [
      cos * x + a * r + b * z - c * y,
      cos * y + b * r + c * x - a * z,
      cos * z + c * r + a * y - b * x,
      cos * r - a * x - b * y - c * z,
    ];
    const axle = s.axle as Vec3;
    const side = cross(way, axle);
    const [full, part] = [Math.sin(angle), 1 - Math.cos(angle)];
    const dot = way[0] * axle[0] + way[1] * axle[1] + way[2] * axle[2];
    s.axle = axle.map((v, i) => v + (side[i] as number) * full + ((way[i] as number) * dot - v) * part);
  }
}

export type StationParams = {
  /** How far the wheels are tipped over, in radians. */
  tilt: number;
};
export type StationState = {
  /** How far the wheels are tipped now. Their motors take their time. */
  tilt: number;
  /** How far the station has turned, in radians, and how fast it turns, radians per second. */
  turned: number;
  turning: number;
  /** The furthest it has turned either way. */
  most: number;
};
/**
 * The space station's four large wheels, and how hard the station is to turn. Each wheel has a spin of 4760 N m s (NASA).
 * The station's own number changes with what is docked to it.
 */
export const STATION = { wheels: 4, spin: 4760, inertia: 1.3e8 };
/** The motors tip a wheel this fast at most, radians per second. */
const MOTOR = 0.0015;

/** A station that turns against its own wheels. Wheels and station together keep the spin they started with: none. */
export class StationSolver extends StateSolver<StationParams, StationState> {
  readonly dt = 1;

  protected begin(): StationState {
    return { tilt: 0, turned: 0, turning: 0, most: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    const before = s.turning;
    s.tilt += Math.min(MOTOR * dt, Math.max(-MOTOR * dt, p.tilt - s.tilt));
    s.turning = (STATION.wheels * STATION.spin * Math.sin(s.tilt)) / STATION.inertia;
    s.turned += ((before + s.turning) / 2) * dt;
    s.most = Math.max(s.most, Math.abs(s.turned));
  }

  override invariants(): Record<string, number> {
    const { tilt, turning } = this.s;
    return { spin: STATION.inertia * turning - STATION.wheels * STATION.spin * Math.sin(tilt) };
  }
}
