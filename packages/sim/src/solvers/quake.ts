import { StateSolver } from '../state.ts';

/** Earth's radius, m. */
export const RADIUS = 6.371e6;

/** One shell of a planet. Speeds are in m/s, and `x` is the distance from the middle as a share of the radius. */
export interface Shell {
  /** Its inner and its outer edge, as shares of the planet's radius. */
  from: number;
  to: number;
  speed: (x: number) => number;
}
/** Shells from the middle outward. */
export type Planet = readonly Shell[];

const poly =
  (a: number, b = 0, c = 0, d = 0) =>
  (x: number): number =>
    1000 * (a + x * (b + x * (c + x * d)));

/** Radii of Earth's inner and outer core, and of the mantle, as shares of Earth's radius. */
export const INNER = 1221.5 / 6371;
export const CORE = 3480 / 6371;

/** How fast pressure waves (P) and shear waves (S) are in Earth: the model PREM of 1981, without its thin crust. */
const MANTLE_P: Planet = [
  { from: CORE, to: 3630 / 6371, speed: poly(15.3891, -5.3181, 5.5242, -2.5514) },
  { from: 3630 / 6371, to: 5600 / 6371, speed: poly(24.952, -40.4673, 51.4832, -26.6419) },
  { from: 5600 / 6371, to: 5701 / 6371, speed: poly(29.2766, -23.6027, 5.5242, -2.5514) },
  { from: 5701 / 6371, to: 5771 / 6371, speed: poly(19.0957, -9.8672) },
  { from: 5771 / 6371, to: 5971 / 6371, speed: poly(39.7027, -32.6166) },
  { from: 5971 / 6371, to: 6151 / 6371, speed: poly(20.3926, -12.2569) },
  { from: 6151 / 6371, to: 1, speed: poly(4.1875, 3.9382) },
];
const MANTLE_S: Planet = [
  { from: CORE, to: 3630 / 6371, speed: poly(6.9254, 1.4672, -2.0834, 0.9783) },
  { from: 3630 / 6371, to: 5600 / 6371, speed: poly(11.1671, -13.7818, 17.4575, -9.2777) },
  { from: 5600 / 6371, to: 5701 / 6371, speed: poly(22.3459, -17.2473, -2.0834, 0.9783) },
  { from: 5701 / 6371, to: 5771 / 6371, speed: poly(9.9839, -4.9324) },
  { from: 5771 / 6371, to: 5971 / 6371, speed: poly(22.3512, -18.5856) },
  { from: 5971 / 6371, to: 6151 / 6371, speed: poly(8.9496, -4.4597) },
  { from: 6151 / 6371, to: 1, speed: poly(2.1519, 2.3481) },
];
const OUTER = poly(11.0487, -4.0362, 4.8023, -13.5732);
/** Earth for P waves. Without the inner core, the liquid goes on to the middle. */
export const earthP = (inner: boolean): Planet =>
  inner
    ? [{ from: 0, to: INNER, speed: poly(11.2622, 0, -6.364) }, { from: INNER, to: CORE, speed: OUTER }, ...MANTLE_P]
    : [{ from: 0, to: CORE, speed: OUTER }, ...MANTLE_P];
/** Earth for S waves. They can't go through a liquid, so they end at the outer core. */
export const earthS: Planet = MANTLE_S;

/**
 * A plain planet: rock in which waves get faster toward the middle, and a core of one kind. In both, `speed = a − b·x²`, so
 * every ray is an arc of a circle. The rock is chosen so that a core like Earth's leaves a silent ring like Earth's.
 */
export const ROCK = { a: 15_060, b: 4_560 };
export const plain = (core: number, speed: number): Planet => {
  const rock = { to: 1, speed: (x: number) => ROCK.a - ROCK.b * x * x };
  return core > 0
    ? [
        { from: 0, to: core, speed: (x) => speed * (1.38 - 0.38 * (x / core) ** 2) },
        { from: core, ...rock },
      ]
    : [{ from: 0, ...rock }];
};

/** A wave's way through a planet: angle from the quake, seen from the middle, and time. `null` when it never comes out. */
export interface Way {
  /** x and y in radii, one pair for each step of `STEP` seconds. The quake is at the top (0, 1). */
  points: Float32Array;
  steps: number;
  angle: number;
  time: number;
  /** The ray's constant: distance from the middle · sine of the angle to the vertical / speed. */
  constant: number;
  /** The deepest it gets, as a share of the radius. */
  deepest: number;
  out: boolean;
}

/** Seconds between two points of a way. */
export const STEP = 4;
const LONGEST = 1700 / STEP;

/**
 * Follows a wave that starts straight down plus `lean` radians. Between the edges of the shells it bends smoothly, always
 * toward the side where waves are slower. At each edge it obeys the law of refraction, or is thrown back.
 */
export function wayOf(planet: Planet, lean: number): Way {
  const top = planet[planet.length - 1] as Shell;
  const constant = Math.sin(lean) / top.speed(1);
  const lowest = (planet[0] as Shell).from;
  let shell = planet.length - 1;
  let [x, angle, time, down, deepest] = [1, 0, 0, true, 1];
  const points = new Float32Array((LONGEST + 2) * 2);
  points[1] = 1;
  let steps = 1;
  // The way is cut into small pieces of equal length. In each one the wave goes straight.
  const PIECE = 0.0025;
  for (let n = 0; n < 4000 && steps < LONGEST; n++) {
    const now = planet[shell] as Shell;
    const speed = now.speed(x);
    // Sine and cosine of the angle to the vertical, half a piece further on: that makes the way exact to second order.
    const sine = Math.min(1, (constant * speed) / x);
    const cosine = Math.sqrt(1 - sine * sine) * (down ? -1 : 1);
    // How the direction turns along the way, from the constant.
    const slope = (now.speed(x + 1e-4) - now.speed(x - 1e-4)) / 2e-4;
    const bend = sine / x - (sine * slope) / speed;
    // Close to the middle, a small step is already a large turn.
    let piece = PIECE * Math.min(1, 4 * x);
    let next = x + cosine * piece + (bend * sine * piece * piece) / 2;
    let turned = cosine + bend * sine * piece;
    let crossed = 0;
    for (const [edge, side] of [
      [now.from, -1],
      [now.to, 1],
    ] as const) {
      if ((next - edge) * side <= 0 || (side < 0 && edge === 0)) continue;
      // The piece ends at the edge.
      const [a, b, c] = [(bend * sine) / 2, cosine, x - edge];
      const root = Math.sqrt(Math.max(0, b * b - 4 * a * c));
      const ends = [(-2 * c) / (b + root), (-2 * c) / (b - root)].filter((v) => v > 1e-12 && v <= piece * 1.0001);
      piece = ends.length ? Math.min(...ends) : piece;
      next = edge;
      turned = cosine + bend * sine * piece;
      crossed = side;
    }
    const middle = Math.max(1e-4, (x + next) / 2);
    const through = piece / now.speed(middle);
    const before = { x, angle, time };
    angle += (piece * Math.min(1, (constant * now.speed(middle)) / middle)) / middle;
    time += through * RADIUS;
    x = next;
    deepest = Math.min(deepest, x);
    if (turned !== 0) down = turned < 0;
    while (steps * STEP <= time && steps < LONGEST) {
      const share = (steps * STEP - before.time) / (time - before.time);
      const [r, t] = [before.x + (x - before.x) * share, before.angle + (angle - before.angle) * share];
      points[steps * 2] = r * Math.sin(t);
      points[steps * 2 + 1] = r * Math.cos(t);
      steps++;
    }
    if (!crossed) continue;
    if (crossed > 0 && shell === planet.length - 1) {
      points[steps * 2] = Math.sin(angle);
      points[steps * 2 + 1] = Math.cos(angle);
      return { points, steps: steps + 1, angle, time, constant, deepest, out: true };
    }
    const beyond = shell + crossed;
    // An S wave ends where the liquid begins.
    if (beyond < 0 || (lowest > 0 && x <= lowest)) break;
    const sineThere = (constant * (planet[beyond] as Shell).speed(x)) / x;
    if (sineThere < 1) shell = beyond;
    else down = !down;
  }
  return { points, steps, angle, time, constant, deepest, out: false };
}

/** Many ways from one quake, and what they add up to at each place. */
export interface Fan {
  ways: readonly Way[];
  /** Numbers of the ways that start a new part. Neighbours in different parts have nothing to do with each other. */
  parts: readonly number[];
}
/** Ways that spread out from a quake. Where a shell's edge splits them, both sides of the split are followed closely. */
export function fanOf(planet: Planet, each: number): Fan {
  const top = (planet[planet.length - 1] as Shell).speed(1);
  const splits = new Set<number>();
  for (const [i, shell] of planet.entries()) {
    const above = planet[i + 1];
    // Only the edges of the cores split the ways far apart.
    if (
      !above ||
      (above.speed(shell.to) / shell.speed(shell.to) > 0.97 && above.speed(shell.to) / shell.speed(shell.to) < 1.06)
    )
      continue;
    for (const side of [above, shell]) splits.add(shell.to / side.speed(shell.to));
  }
  const lowest = planet[0] as Shell;
  if (lowest.from > 0) splits.add(lowest.from / lowest.speed(lowest.from));
  const leans = [...splits].map((v) => v * top).filter((v) => v < 0.999);
  const ends = [0.012, ...leans.map(Math.asin).sort((a, b) => a - b), 1.5];
  const ways: Way[] = [];
  const parts: number[] = [];
  for (let n = 0; n + 1 < ends.length; n++) {
    const [a, b] = [(ends[n] ?? 0) + 2e-4, (ends[n + 1] ?? 0) - 2e-4];
    if (b <= a) continue;
    parts.push(ways.length);
    const count = Math.max(8, Math.round((each * (b - a)) / 1.5));
    for (let i = 0; i <= count; i++) ways.push(wayOf(planet, a + ((b - a) * i) / count));
  }
  return { ways, parts };
}
export interface Arrival {
  time: number;
  /** How strong, compared with a usual wave: from how much the waves have spread out on their way. */
  strong: number;
}
/** Every wave of the fan that comes out at this angle from the quake, the earliest first. */
export function arrivals(fan: Fan, angle: number): Arrival[] {
  const all: Arrival[] = [];
  // The fan begins next to the way that goes straight through the middle.
  const straight = fan.ways[0] as Way;
  if (straight.out && angle > straight.angle) all.push({ time: straight.time, strong: 0.7 });
  for (let i = 0; i + 1 < fan.ways.length; i++) {
    const [a, b] = [fan.ways[i] as Way, fan.ways[i + 1] as Way];
    if (fan.parts.includes(i + 1) || !a.out || !b.out || (a.angle - angle) * (b.angle - angle) > 0) continue;
    const share = a.angle === b.angle ? 0 : (angle - a.angle) / (b.angle - a.angle);
    // The energy between two neighbours stays between them. Out there, it spreads over a ring this wide.
    const lean = Math.abs(b.constant - a.constant) * (a.constant + b.constant);
    const ring = Math.abs(b.angle - a.angle) * Math.sin(Math.max(0.05, Math.min(Math.PI - 0.05, angle)));
    all.push({ time: a.time + (b.time - a.time) * share, strong: Math.sqrt(lean / Math.max(ring, 1e-3)) * 14e3 });
  }
  return all.sort((a, b) => a.time - b.time);
}

const DEGREE = Math.PI / 180;
/** The ring that no wave of the fan reaches, in degrees from the quake. `null` when there is none. */
export function silence(fan: Fan): [from: number, to: number] | null {
  const heard = (degree: number) => arrivals(fan, degree * DEGREE).length > 0;
  let [from, to] = [0, 0];
  for (let i = 20; i <= 178; i += 0.5) {
    if (heard(i)) continue;
    from ||= i;
    to = i;
  }
  return to - from > 1.5 ? [from, to] : null;
}

/** Stations stand this many degrees apart, on both sides. */
export const APART = 5;
export const STATIONS = 180 / APART;
/** Each moving front is one point for each way, x and y in radii. */
const frontOf = (fan: Fan, time: number, into: number[]): number[] => {
  for (const [i, way] of fan.ways.entries()) {
    const at = Math.min(way.steps - 1, time / STEP);
    const low = Math.min(way.steps - 1, Math.floor(at));
    const high = Math.min(way.steps - 1, low + 1);
    for (let k = 0; k < 2; k++) {
      const [a, b] = [way.points[low * 2 + k] ?? 0, way.points[high * 2 + k] ?? 0];
      into[i * 2 + k] = a + (b - a) * (at - low);
    }
  }
  return into;
};
/** Fans take a few milliseconds, and the scene draws the same one that the solver uses. */
const kept = new Map<string, Fan>();
function keep(name: string, make: () => Fan): Fan {
  const fan = kept.get(name) ?? make();
  kept.delete(name);
  kept.set(name, fan);
  for (const old of kept.keys()) if (kept.size > 6) kept.delete(old);
  return fan;
}

export type PlanetParams = {
  /** Radius of the core, as a share of the planet's. */
  core: number;
  /** Speed of the waves at the core's edge, m/s. */
  speed: number;
};
export interface PlanetState {
  time: number;
  front: number[];
  /** When each station feels the first wave. 0 when it never does. */
  first: number[];
  /** When the last station has felt it. */
  last: number;
  /** Edges of the silent ring in degrees from the quake, or two zeros. */
  from: number;
  to: number;
}
export const fanOfPlanet = ({ core, speed }: PlanetParams): Fan =>
  keep(`${core} ${speed}`, () => fanOf(plain(core, speed), 90));
/** The silent ring that this planet would have with Earth's core. */
export const EARTHS_RING = [98, 143] as const;

/** A quake shakes a plain planet, and stations all around wait for it. */
export class PlanetSolver extends StateSolver<PlanetParams, PlanetState> {
  readonly dt = STEP;

  protected begin(p: Readonly<PlanetParams>): PlanetState {
    const fan = fanOfPlanet(p);
    const first = Array.from(
      { length: STATIONS },
      (_, i) => arrivals(fan, (i + 1) * APART * DEGREE - 1e-3)[0]?.time ?? 0,
    );
    const [from, to] = silence(fan) ?? [0, 0];
    return { time: 0, front: frontOf(fan, 0, []), first, last: Math.max(...first), from, to };
  }
  step(): void {
    this.s.time += this.dt;
    frontOf(fanOfPlanet(this.p), this.s.time, this.s.front);
  }
}

export type StationParams = {
  /** Where the station is, in degrees from the quake. */
  away: number;
  /** 1 with Earth's solid inner core, 0 with liquid down to the middle. */
  inner: number;
};
export interface StationState {
  time: number;
  /** Fronts of the P waves and of the S waves. */
  p: number[];
  s: number[];
  /** When the first P and the first S wave get to the station. 0 when none ever does. */
  firstP: number;
  firstS: number;
  /** How the ground moves there now. */
  shake: number;
}
export const fanOfP = (inner: number): Fan => keep(`P${inner}`, () => fanOf(earthP(inner === 1), 110));
export const fanOfS = (): Fan => keep('S', () => fanOf(earthS, 60));

/** A quake shakes Earth, and one station writes down what arrives. */
export class StationSolver extends StateSolver<StationParams, StationState> {
  readonly dt = STEP;
  private arriving: Arrival[] = [];

  protected override prepare(): void {
    const at = this.p.away * DEGREE - 1e-3;
    // S waves are stronger than P waves.
    this.arriving = [
      ...arrivals(fanOfP(this.p.inner), at),
      ...arrivals(fanOfS(), at).map(({ time, strong }) => ({ time, strong: strong * 1.7 })),
    ];
  }
  protected begin({ away, inner }: Readonly<StationParams>): StationState {
    const at = away * DEGREE - 1e-3;
    const [p, s] = [fanOfP(inner), fanOfS()];
    return {
      time: 0,
      p: frontOf(p, 0, []),
      s: frontOf(s, 0, []),
      firstP: arrivals(p, at)[0]?.time ?? 0,
      firstS: arrivals(s, at)[0]?.time ?? 0,
      shake: 0,
    };
  }
  step(): void {
    const { s } = this;
    s.time += this.dt;
    frontOf(fanOfP(this.p.inner), s.time, s.p);
    frontOf(fanOfS(), s.time, s.s);
    s.shake = 0;
    for (const { time, strong } of this.arriving) {
      const since = s.time - time;
      if (since > 0 && since < 400) s.shake += strong * Math.exp(-since / 60) * Math.sin((2 * Math.PI * since) / 32);
    }
  }
}
