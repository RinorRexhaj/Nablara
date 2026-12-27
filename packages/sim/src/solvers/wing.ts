import { StateSolver } from '../state.ts';

const G = 9.81;
/** Air at sea level, kg/m³. */
const AIR = 1.225;

/** Complex numbers as pairs. */
type Pair = readonly [number, number];
const times = (a: Pair, b: Pair): Pair => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const over = (a: Pair, b: Pair): Pair => {
  const size = b[0] ** 2 + b[1] ** 2;
  return [(a[0] * b[0] + a[1] * b[1]) / size, (a[1] * b[0] - a[0] * b[1]) / size];
};
const turn = (angle: number): Pair => [Math.cos(angle), Math.sin(angle)];

export interface Shape {
  /** How far the nose stands up against the wind, in radians. */
  angle: number;
  /** How much the wing is curved: the height of its arch as a share of its width. */
  curve: number;
  /** How thick it is, in the same way. */
  thick?: number;
}

/**
 * Smooth air round a wing, seen from its end. The flow round a circle has an exact answer, and Joukowsky's map
 * z = ζ + 1/ζ turns the circle into a wing. The air leaves the back edge smoothly, and that fixes how much it goes round.
 * The wing is one unit wide, the wind blows toward +x with speed 1, and the middle of the wing is at 0.
 */
export class WingFlow {
  /** How much the air goes round the wing. The lift is density × wind × this. */
  readonly round: number;
  private readonly middle: Pair;
  private readonly radius: number;
  private readonly against: Pair;
  private readonly along: Pair;

  constructor({ angle, curve, thick = 0.09 }: Shape) {
    this.middle = [-thick * 0.77, 2 * curve];
    this.radius = Math.hypot(1 - this.middle[0], this.middle[1]);
    this.against = turn(-angle);
    this.along = turn(angle);
    // In the plane of the circle the wing is about four units wide.
    this.round = (4 * Math.PI * this.radius * Math.sin(angle + Math.asin(this.middle[1] / this.radius))) / 4;
  }

  /** Lift as a share of ½ density × speed² × area. */
  get lift(): number {
    return 2 * this.round;
  }

  /** From the plane of the circle to the air: z = ζ + 1/ζ, turned so that the wind is level. */
  place(zeta: Pair): Pair {
    const [x, y] = over([1, 0], zeta);
    const [px, py] = times([zeta[0] + x, zeta[1] + y], this.against);
    return [px / 4, py / 4];
  }

  /** And back, to the side outside of the wing. */
  circle(at: Pair): Pair {
    const z = times([at[0] * 4, at[1] * 4], this.along);
    const square = times(z, z);
    const [a, b] = [square[0] - 4, square[1]];
    const size = Math.sqrt(Math.hypot(a, b));
    const half = Math.atan2(b, a) / 2;
    const root: Pair = [size * Math.cos(half), size * Math.sin(half)];
    const [one, two]: [Pair, Pair] = [
      [(z[0] + root[0]) / 2, (z[1] + root[1]) / 2],
      [(z[0] - root[0]) / 2, (z[1] - root[1]) / 2],
    ];
    return this.beyond(one) > this.beyond(two) ? one : two;
  }
  private beyond(zeta: Pair): number {
    return Math.hypot(zeta[0] - this.middle[0], zeta[1] - this.middle[1]);
  }

  /** The slope of the flow's potential in the plane of the circle. */
  private slope(zeta: Pair): Pair {
    const from: Pair = [zeta[0] - this.middle[0], zeta[1] - this.middle[1]];
    const far = over([this.radius ** 2 * this.along[0], this.radius ** 2 * this.along[1]], times(from, from));
    const swirl = over([0, (4 * this.round) / (2 * Math.PI)], from);
    return [this.against[0] - far[0] + swirl[0], this.against[1] - far[1] + swirl[1]];
  }
  private stretch(zeta: Pair): Pair {
    const [x, y] = over([1, 0], times(zeta, zeta));
    return [1 - x, -y];
  }

  /** How a bit of air moves in the plane of the circle. */
  drift(zeta: Pair): Pair {
    const [u, v] = this.slope(zeta);
    const [a, b] = this.stretch(zeta);
    const size = Math.max(a * a + b * b, 1e-3);
    return [(4 * u) / size, (-4 * v) / size];
  }

  /** The speed of the air, as a share of the wind. */
  speed(zeta: Pair): number {
    return Math.hypot(...this.slope(zeta)) / Math.max(1e-6, Math.hypot(...this.stretch(zeta)));
  }

  /** Stays the same along the path of each bit of air. */
  stream(zeta: Pair): number {
    const from: Pair = [zeta[0] - this.middle[0], zeta[1] - this.middle[1]];
    const back = over([this.radius ** 2 * this.along[0], this.radius ** 2 * this.along[1]], from);
    const swirl = ((4 * this.round) / (2 * Math.PI)) * Math.log(Math.hypot(...from) / this.radius);
    return (times(from, this.against)[1] + back[1] + swirl) / 4;
  }

  /** The skin of the wing, from the back edge over the top and back underneath: x, y, and the speed of the air there. */
  skin(pieces: number): [number, number, number][] {
    const start = Math.atan2(-this.middle[1], 1 - this.middle[0]);
    return Array.from({ length: pieces + 1 }, (_, i) => {
      const angle = start + (2 * Math.PI * (i + 0.001)) / (pieces + 0.002);
      const zeta: Pair = [
        this.middle[0] + this.radius * Math.cos(angle),
        this.middle[1] + this.radius * Math.sin(angle),
      ];
      const [x, y] = this.place(zeta);
      return [x, y, this.speed(zeta)];
    });
  }
}

export type WingParams = {
  /** How far the nose stands up, in radians. */
  angle: number;
  /** How much the wing is curved. */
  curve: number;
  /** The wind, m/s. */
  speed: number;
};
export type WingState = {
  /** Puffs of smoke in the plane of the circle, and in the air: x, y, in widths of the wing. */
  zeta: number[];
  at: number[];
  /** How long until the next row of puffs. */
  next: number;
  /** Lift on one square metre of wing, N. */
  lift: number;
};
/** Rows of smoke, and how many puffs stand in one. */
export const SMOKE = { rows: 15, high: 25, start: -1.6, end: 2, top: 0.95 };
/** The wing in the tunnel is this wide, m. */
export const TUNNEL_WING = 0.4;

/** A wing in a wind tunnel, with smoke in the air. */
export class WingSolver extends StateSolver<WingParams, WingState> {
  readonly dt = 1 / 4000;
  private flow!: WingFlow;

  protected override prepare(): void {
    this.flow = new WingFlow(this.p);
  }

  protected begin(): WingState {
    const at: number[] = [];
    for (let row = 0; row < SMOKE.rows; row++)
      at.push(...puffs(SMOKE.start + ((SMOKE.end - SMOKE.start) * row) / SMOKE.rows));
    return { zeta: at.slice(), at, next: 0, lift: 0 };
  }

  /** The wing has moved, and the smoke is still where it was. */
  protected override changed(): void {
    const { s, p, flow } = this;
    for (let i = 0; i < s.at.length; i += 2)
      [s.zeta[i], s.zeta[i + 1]] = flow.circle([s.at[i] as number, s.at[i + 1] as number]);
    s.lift = 0.5 * AIR * p.speed ** 2 * flow.lift;
  }

  step(): void {
    const { s, p, flow } = this;
    const time = (p.speed * this.dt) / TUNNEL_WING;
    const { zeta } = s;
    for (let i = 0; i < zeta.length; i += 2) {
      const here: Pair = [zeta[i] as number, zeta[i + 1] as number];
      const [u, v] = flow.drift(here);
      const [mu, mv] = flow.drift([here[0] + (u * time) / 2, here[1] + (v * time) / 2]);
      zeta[i] = here[0] + mu * time;
      zeta[i + 1] = here[1] + mv * time;
    }
    s.next += time;
    const apart = (SMOKE.end - SMOKE.start) / SMOKE.rows;
    if (s.next > apart) {
      s.next -= apart;
      // The oldest row leaves, and a new one starts in front.
      const fresh = puffs(SMOKE.start);
      for (let i = 0; i < fresh.length; i += 2)
        [fresh[i], fresh[i + 1]] = flow.circle([fresh[i] as number, fresh[i + 1] as number]);
      s.zeta = [...fresh, ...zeta.slice(0, zeta.length - fresh.length)];
    }
    for (let i = 0; i < s.zeta.length; i += 2)
      [s.at[i], s.at[i + 1]] = flow.place([s.zeta[i] as number, s.zeta[i + 1] as number]);
  }
}
/** Puffs of smoke above each other: x, y. */
const puffs = (x: number): number[] =>
  Array.from({ length: SMOKE.high }, (_, i) => [x, SMOKE.top * ((2 * i) / (SMOKE.high - 1) - 1) + 0.004]).flat();

/** A large airliner with four engines. Its size, and the push of its engines, N. */
export const JUMBO = { wing: 525, span: 64.4, long: 70.7, push: 1.05e6, empty: 180e3 };
/** With its flaps out, the wing lifts even when the nose is level. Each radian adds this much. */
const FLAPS = 0.8;
const PER_RADIAN = 4.95;
/** The wing lets go of the air at about this angle, in radians. */
const STALL = 0.27;
const RUNWAY_RUB = 0.02;
export const RUNWAY = 3000;

export type TakeoffParams = {
  /** How far the pilots raise the nose, in radians. */
  nose: number;
  /** kg. */
  mass: number;
};
export type TakeoffState = {
  /** How far along the runway, and how high, m. */
  along: number;
  height: number;
  /** m/s. */
  speed: number;
  climb: number;
  /** Where the nose is now, in radians. */
  nose: number;
  /** N. */
  lift: number;
  /** Where it left the ground, m, and how fast it was, m/s. 0 while it is on the ground. */
  left: number;
  leftAt: number;
};

/** An airliner on its take-off run. Lift grows with the square of its speed. */
export class TakeoffSolver extends StateSolver<TakeoffParams, TakeoffState> {
  readonly dt = 1 / 100;

  protected begin(): TakeoffState {
    return { along: 0, height: 0, speed: 0, climb: 0, nose: 0, lift: 0, left: 0, leftAt: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    // The nose comes up at 3 degrees a second, and only once the tail has enough wind.
    const most = s.speed > 55 ? 0.052 * dt : 0;
    s.nose += Math.min(most, Math.max(-0.052 * dt, p.nose - s.nose));
    const through = Math.hypot(s.speed, s.climb);
    const path = Math.atan2(s.climb, Math.max(s.speed, 1e-9));
    const share = liftShare(s.nose - path);
    const pressure = 0.5 * AIR * through ** 2 * JUMBO.wing;
    s.lift = pressure * share;
    // Fast engines push less, because they hardly make the air faster than it already is.
    const push = JUMBO.push * (1 - 0.0034 * through);
    const drag = pressure * (0.045 + share ** 2 / (Math.PI * 7.9 * 0.8));
    const [sin, cos] = [Math.sin(path), Math.cos(path)];
    const lifted = s.lift + push * Math.sin(s.nose);
    const held = s.height > 0 ? 0 : Math.max(0, p.mass * G - lifted);
    const forward = push * Math.cos(s.nose) - drag * cos - s.lift * sin - RUNWAY_RUB * held;
    const up = push * Math.sin(s.nose) + s.lift * cos - drag * sin - p.mass * G + held;
    s.speed += (forward / p.mass) * dt;
    s.climb += (up / p.mass) * dt;
    if (s.height <= 0) s.climb = Math.max(0, s.climb);
    s.along += s.speed * dt;
    s.height = Math.max(0, s.height + s.climb * dt);
    if (s.height > 1 && !s.left) {
      s.left = s.along;
      s.leftAt = s.speed;
    }
  }
}
/** Lift as a share of ½ density × speed² × area, for a wing this far into the wind. */
export function liftShare(angle: number): number {
  const share = FLAPS + PER_RADIAN * angle;
  const past = Math.max(0, angle - STALL);
  return Math.max(-0.5, share - PER_RADIAN * past - 6 * past);
}
