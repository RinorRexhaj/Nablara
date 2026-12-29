import { StateSolver } from '../state.ts';

/** Earth's pull: the constant of gravity times Earth's mass, m³/s². */
export const EARTH_GM = 3.986004418e14;
export const EARTH_RADIUS = 6.371e6;

export type OrbitParams = {
  /** Height of the start above the ground, m. */
  height: number;
  /** Speed at the start, level with the ground, m/s. */
  speed: number;
  /** How often the engine has pushed forward and backward. */
  faster: number;
  slower: number;
};
export type OrbitState = {
  /** In the plane of the orbit, from the middle of Earth, m. It starts on +y and flies toward +x. */
  at: number[];
  going: number[];
  /** How far around Earth it has come, in radians. */
  turned: number;
  /** 1 once it has reached the floor. */
  down: number;
  /** Heights of the lowest and highest points of the way it is on now, m. The highest is −1 when it never comes back. */
  low: number;
  high: number;
  /** Pushes of the engine so far. */
  faster: number;
  slower: number;
};
export interface OrbitPlace {
  /** The flight ends at this height, m: 0 for the ground, or where the air begins. */
  floor: number;
  /** How much one push of the engine changes the speed, m/s. */
  push: number;
}

/** One thing that falls around Earth, with nothing in the way. Leapfrog, so its orbit doesn't drift. */
export class OrbitSolver extends StateSolver<OrbitParams, OrbitState> {
  readonly dt = 5;
  private readonly place: OrbitPlace;

  constructor(place: OrbitPlace) {
    super();
    this.place = place;
  }

  protected begin({ height, speed, faster, slower }: OrbitParams): OrbitState {
    const start = { turned: 0, down: 0, low: 0, high: 0, faster, slower };
    return { at: [0, EARTH_RADIUS + height], going: [speed, 0], ...start };
  }

  protected override changed(): void {
    const { s, p } = this;
    const pushes = p.faster - s.faster - (p.slower - s.slower);
    if (pushes) {
      const [x = 0, y = 0] = s.going;
      const speed = Math.hypot(x, y);
      s.going = [x, y].map((v) => v * (1 + (pushes * this.place.push) / speed));
    }
    s.faster = p.faster;
    s.slower = p.slower;
    this.shape();
  }

  step(): void {
    const { s, dt } = this;
    if (s.down) return;
    const before = Math.atan2(s.at[0] as number, s.at[1] as number);
    this.fall(dt / 2);
    for (const i of [0, 1]) s.at[i] = (s.at[i] as number) + (s.going[i] as number) * dt;
    this.fall(dt / 2);
    const turn = Math.atan2(s.at[0] as number, s.at[1] as number) - before;
    s.turned += turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn;
    const radius = Math.hypot(...s.at);
    const floor = EARTH_RADIUS + this.place.floor;
    if (radius <= floor) {
      s.down = 1;
      s.at = s.at.map((v) => (v * floor) / radius);
    }
  }

  override invariants(): Record<string, number> {
    return { energy: this.energy, spin: this.spin };
  }

  private fall(dt: number): void {
    const { at, going } = this.s;
    const pull = (-EARTH_GM / Math.hypot(...at) ** 3) * dt;
    for (const i of [0, 1]) going[i] = (going[i] as number) + (at[i] as number) * pull;
  }

  /** Per kilogram. */
  private get energy(): number {
    const { at, going } = this.s;
    return Math.hypot(...going) ** 2 / 2 - EARTH_GM / Math.hypot(...at);
  }
  private get spin(): number {
    const [x = 0, y = 0] = this.s.at;
    const [u = 0, v = 0] = this.s.going;
    return y * u - x * v;
  }

  /** The ellipse it is on, from its energy and its spin. */
  private shape(): void {
    const { s, energy, spin } = this;
    const stretch = Math.sqrt(Math.max(0, 1 + (2 * energy * spin ** 2) / EARTH_GM ** 2));
    const width = spin ** 2 / EARTH_GM;
    s.low = width / (1 + stretch) - EARTH_RADIUS;
    s.high = stretch < 1 ? width / (1 - stretch) - EARTH_RADIUS : -1;
  }
}

/** The way that something flies on if nothing pushes it, worked out exactly instead of step by step. */
export interface Way {
  /** From where it is now, in the order that it flies: x, y, x, y, in m. */
  points: number[];
  /** It comes back to where it is now. Otherwise it meets the floor, or leaves for good. */
  round: boolean;
  /** Whether it ends at the floor. */
  lands: boolean;
  /** The points nearest to the ground and furthest from it, or null when it doesn't get there or when the way is a circle. */
  lowest: [x: number, y: number] | null;
  highest: [x: number, y: number] | null;
}

const TURN = 2 * Math.PI;
/** Less than this much out of round, no point of a way is the lowest. */
const ROUND = 5e-4;
/** A way that never comes back is followed this far from the middle of Earth, m. */
const FAR = 60 * EARTH_RADIUS;

/** Follows Kepler's ellipse in `pieces` equal turns, as far as `floor`, the height where the flight ends. */
export function wayAhead({ at, going }: Pick<OrbitState, 'at' | 'going'>, floor: number, pieces = 180): Way {
  const [x = 0, y = 0] = at;
  const [u = 0, v = 0] = going;
  const radius = Math.hypot(x, y);
  const spin = y * u - x * v; // more than 0 when it goes from +y toward +x, as angles are counted here
  const width = spin ** 2 / EARTH_GM;
  // The stretch as a vector that points to the lowest point.
  const [pull, climb] = [(u * u + v * v) / EARTH_GM - 1 / radius, (x * u + y * v) / EARTH_GM];
  const [ex, ey] = [pull * x - climb * u, pull * y - climb * v];
  const stretch = Math.hypot(ex, ey);
  const side = spin < 0 ? -1 : 1;
  const angle = (x: number, y: number) => side * Math.atan2(x, y);
  const [here, low] = [angle(x, y), stretch > 0 ? angle(ex, ey) : 0];
  const far = (turn: number) => width / (1 + stretch * Math.cos(here + turn - low));
  const place = (turn: number, r = far(turn)): [number, number] => [
    side * r * Math.sin(here + turn),
    r * Math.cos(here + turn),
  ];
  /** How much further round this angle is, seen from here. */
  const ahead = (angle: number) => (((angle - here) % TURN) + TURN) % TURN;

  // Where it meets a distance from the middle on its way down (or up).
  const meets = (r: number, up: boolean) => {
    const share = (width / r - 1) / stretch;
    return Math.abs(share) < 1 ? ahead(low + (up ? 1 : -1) * Math.acos(share)) : TURN;
  };
  const down = meets(EARTH_RADIUS + floor, false);
  const away = stretch < 1 ? TURN : meets(FAR, true);
  const end = Math.min(down, away);
  const many = Math.max(1, Math.ceil((pieces * end) / TURN));
  const points = Array.from({ length: many + 1 }, (_, i) => place((end * i) / many)).flat();
  const named = (turn: number) => (stretch > ROUND && turn <= end ? place(turn) : null);
  return {
    points,
    round: end === TURN,
    lands: down < away,
    lowest: named(ahead(low)),
    highest: stretch < 1 ? named(ahead(low + Math.PI)) : null,
  };
}
