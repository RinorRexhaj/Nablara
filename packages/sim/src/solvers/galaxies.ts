import type { Dice } from '../random.ts';
import { StateSolver } from '../state.ts';

/*
 * Lengths are in kiloparsecs (3,260 light years), times in billions of years, masses in Suns. A galaxy is a dense middle in a
 * wide halo of dark matter. Its stars are far too light to pull at anything, so they only follow both galaxies.
 */

/** Gravity's constant in these units. */
export const G = 4.4985e-6;
/** 1 km/s in these units. */
export const KM_S = 1.0227;
export const LIGHT_YEARS = 3261.6;

export interface Galaxy {
  /** Mass of the bright middle, and how wide it is. */
  middle: number;
  core: number;
  /** Mass of the halo, and the size at which a quarter of it is inside. */
  halo: number;
  wide: number;
  /** Radius of the disc of stars. */
  disc: number;
}
/** Mass of the halo inside a distance. */
const inside = (g: Galaxy, r: number): number => g.halo * (r / (r + g.wide)) ** 2;
/** Pull toward a galaxy at a distance from its middle, divided by that distance. */
export function pullOver(g: Galaxy, r2: number): number {
  const r = Math.sqrt(r2 + 1e-6);
  return G * (g.middle / (r2 + g.core ** 2) ** 1.5 + g.halo / (r * (r + g.wide) ** 2));
}
/** Speed of a star on a circle. */
export const circling = (g: Galaxy, r: number): number => Math.sqrt(pullOver(g, r * r)) * r;

/**
 * How strongly the halo of `g` brakes a galaxy with this mass that flies through it: the acceleration divided by the speed.
 * The halo's particles gather behind the galaxy and pull it back. This is Chandrasekhar's formula. A galaxy isn't a point: particles that
 * pass closer than its `size` hardly gather. So deep inside, the brake lets go, and the two swing through each other a few times more.
 */
export function braking(g: Galaxy, mass: number, r: number, speed: number, size = 0): number {
  if (speed < 1e-6) return 0;
  const density = (g.halo * g.wide) / (2 * Math.PI * Math.max(r, 1) * (r + g.wide) ** 3);
  // How fast the halo's own particles move there, from the mass inside.
  const own = Math.sqrt((G * (inside(g, r) + g.middle)) / Math.max(r, 2) / 2) * Math.SQRT2;
  const x = speed / Math.max(own, 1);
  // The part of the particles that are slower than the galaxy: erf(x) − 2x·exp(−x²)/√π.
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    t *
      (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) *
      Math.exp(-x * x);
  const slower = erf - ((2 * x) / Math.sqrt(Math.PI)) * Math.exp(-x * x);
  // How many are near and far enough to count: the logarithm of the widest over the closest way past.
  const farAndNear = size ? Math.min(2.3, 0.5 * Math.log(1 + (r / size) ** 2)) : 2.3;
  return (4 * Math.PI * G * G * mass * density * farAndNear * slower) / speed ** 3;
}

/** How steeply the arms wind outward, in radians. In Andromeda it is between 9 and 16 degrees, by who measured what. */
const PITCH = 0.23;
/** Where the first of the two arms is at a distance from the middle, given as a share of the disc. They trail behind as the disc turns. */
export const armOf = (r: number): number => -Math.log(Math.max(r, 0.02)) / Math.tan(PITCH);
/** Turns an even number from 0 to 1 into an angle that is most often in one of the two arms. */
function inArms(even: number, r: number): number {
  const [arm, off] = [Math.floor(even * 2), ((even * 2) % 1) - 0.5];
  return armOf(r) + Math.PI * (arm + off) - 1.0 * Math.sin(2 * Math.PI * off);
}

/** Stars per galaxy. */
export const STARS = 800;

/** Two galaxies with their stars. Positions and speeds count from the middle of all mass. */
export interface Pair {
  time: number;
  /** x, y, z and speeds of the first and of the second galaxy. */
  cores: Float64Array;
  /** The same for each star: first those of the first galaxy, then of the second. */
  stars: Float64Array;
  /** How far apart the galaxies are now, and the closest so far. */
  apart: number;
  near: number;
  /** Share of the first galaxy's stars that are far from both galaxies. */
  pulled: number;
}

export interface Meeting {
  first: Galaxy;
  second: Galaxy;
  /** Way from the first to the second galaxy, and its speed. */
  way: readonly [number, number, number];
  going: readonly [number, number, number];
  /** Axes around which the discs turn. */
  axes: readonly [readonly [number, number, number], readonly [number, number, number]];
  brakes: boolean;
}

const cross = (a: readonly number[], b: readonly number[]): [number, number, number] => [
  (a[1] ?? 0) * (b[2] ?? 0) - (a[2] ?? 0) * (b[1] ?? 0),
  (a[2] ?? 0) * (b[0] ?? 0) - (a[0] ?? 0) * (b[2] ?? 0),
  (a[0] ?? 0) * (b[1] ?? 0) - (a[1] ?? 0) * (b[0] ?? 0),
];

/** The axis of a disc, and two directions in it: angles count from `a` toward `b`, the way the stars go. */
export function discOf(axis: readonly number[]): Record<'a' | 'b' | 'up', readonly number[]> {
  const size = Math.hypot(...axis);
  const up = axis.map((v) => v / size);
  const helper = Math.abs(up[1] ?? 0) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const raw = cross(helper, up);
  const long = Math.hypot(...raw);
  const a = raw.map((v) => v / long);
  return { a, b: cross(up, a), up };
}

export function meet(m: Meeting, dice: Dice): Pair {
  const mass = (g: Galaxy) => g.middle + g.halo;
  const all = mass(m.first) + mass(m.second);
  const share = [-mass(m.second) / all, mass(m.first) / all];
  const cores = new Float64Array(12);
  const stars = new Float64Array(2 * STARS * 6);
  for (const [n, galaxy] of [m.first, m.second].entries()) {
    for (let k = 0; k < 3; k++) {
      cores[n * 6 + k] = (m.way[k] ?? 0) * (share[n] ?? 0);
      cores[n * 6 + 3 + k] = (m.going[k] ?? 0) * (share[n] ?? 0);
    }
    const { a, b, up } = discOf(m.axes[n] ?? [0, 0, 1]);
    for (let i = 0; i < STARS; i++) {
      // Denser toward the middle, as in real discs, and a little uneven.
      const r = galaxy.disc * (0.1 + 0.9 * dice.next() ** 0.75);
      const turn = inArms(dice.next(), r / galaxy.disc);
      const high = galaxy.disc * 0.02 * dice.normal();
      const speed = circling(galaxy, r);
      const at = (n * STARS + i) * 6;
      const [c, z] = [Math.cos(turn), Math.sin(turn)];
      for (let k = 0; k < 3; k++) {
        stars[at + k] = (cores[n * 6 + k] ?? 0) + r * (c * (a[k] ?? 0) + z * (b[k] ?? 0)) + high * (up[k] ?? 0);
        stars[at + 3 + k] = (cores[n * 6 + 3 + k] ?? 0) + speed * (c * (b[k] ?? 0) - z * (a[k] ?? 0));
      }
    }
  }
  const apart = Math.hypot(...m.way);
  return { time: 0, cores, stars, apart, near: apart, pulled: 0 };
}

const heavy = (g: Galaxy) => g.middle + g.halo;
/** Both galaxies are wide. Passing through each other, they pull less than two points would. */
const blunt = (m: Meeting) => ({
  core: Math.hypot(m.first.core, m.second.core),
  wide: (m.first.wide + m.second.wide) / 2,
});
/** Energy that would set them free from this distance, for one unit of each mass. */
function hold(m: Meeting, r: number): number {
  const { core, wide } = blunt(m);
  return G / (Math.hypot(r, core) + wide);
}
/** Energy of the two galaxies as they move around each other, without their stars. */
export function energyOf(m: Meeting, s: Pair): number {
  const [a, b] = [heavy(m.first), heavy(m.second)];
  const speed = Math.hypot(...[3, 4, 5].map((k) => (s.cores[6 + k] ?? 0) - (s.cores[k] ?? 0)));
  return a * b * (speed ** 2 / (2 * (a + b)) - hold(m, s.apart));
}

/**
 * How far apart the two would swing again, if nothing braked them from now on: their distance where all speed is used up. The brakes only
 * take energy, so it only gets smaller. It is endless for two that are free of each other.
 */
function swing(m: Meeting, s: Pick<Pair, 'cores' | 'apart'>): number {
  const { core, wide } = blunt(m);
  const speed = Math.hypot(...[3, 4, 5].map((k) => (s.cores[6 + k] ?? 0) - (s.cores[k] ?? 0)));
  const left = hold(m, s.apart) - speed ** 2 / (2 * (heavy(m.first) + heavy(m.second)));
  if (left <= 0) return Number.POSITIVE_INFINITY;
  return Math.sqrt(Math.max(0, (G / left - wide) ** 2 - core ** 2));
}

/** Half a step's push on both galaxies. The two pushes are equal and opposite. */
function pushCores(m: Meeting, c: Float64Array, dt: number): void {
  const [a, b] = [heavy(m.first), heavy(m.second)];
  const way = [0, 1, 2].map((k) => (c[6 + k] ?? 0) - (c[k] ?? 0));
  const going = [3, 4, 5].map((k) => (c[6 + k] ?? 0) - (c[k] ?? 0));
  const [r, speed] = [Math.hypot(...way), Math.hypot(...going)];
  const { core, wide } = blunt(m);
  const soft = Math.hypot(r, core);
  const pull = (G * (a + b)) / (soft * (soft + wide) ** 2);
  // What lies farther from a galaxy's middle than the other one belongs to both by then, and brakes neither.
  const own = (g: Galaxy) => g.middle + inside(g, Math.min(r, g.wide));
  const brake = m.brakes
    ? braking(m.first, own(m.second), r, speed, core) + braking(m.second, own(m.first), r, speed, core)
    : 0;
  // Braking can only take speed away, however long the step.
  const slowed = Math.exp(-brake * dt);
  for (let k = 0; k < 3; k++) {
    const change = -pull * (way[k] ?? 0) * dt + (going[k] ?? 0) * (slowed - 1);
    c[3 + k] = (c[3 + k] ?? 0) - (change * b) / (a + b);
    c[9 + k] = (c[9 + k] ?? 0) + (change * a) / (a + b);
  }
}
/** Half a step's push on all stars. */
function pushStars(m: Meeting, c: Float64Array, stars: Float64Array, dt: number): void {
  const { first: f, second: g } = m;
  const [fc, gc] = [f.core ** 2, g.core ** 2];
  for (let i = 0; i < stars.length; i += 6) {
    const [x, y, z] = [stars[i] as number, stars[i + 1] as number, stars[i + 2] as number];
    const [ax, ay, az] = [(c[0] as number) - x, (c[1] as number) - y, (c[2] as number) - z];
    const [bx, by, bz] = [(c[6] as number) - x, (c[7] as number) - y, (c[8] as number) - z];
    const [a2, b2] = [ax * ax + ay * ay + az * az + 1e-6, bx * bx + by * by + bz * bz + 1e-6];
    const [ar, br] = [Math.sqrt(a2), Math.sqrt(b2)];
    const [as, bs] = [a2 + fc, b2 + gc];
    const p = G * dt * (f.middle / (as * Math.sqrt(as)) + f.halo / (ar * (ar + f.wide) * (ar + f.wide)));
    const q = G * dt * (g.middle / (bs * Math.sqrt(bs)) + g.halo / (br * (br + g.wide) * (br + g.wide)));
    stars[i + 3] = (stars[i + 3] as number) + p * ax + q * bx;
    stars[i + 4] = (stars[i + 4] as number) + p * ay + q * by;
    stars[i + 5] = (stars[i + 5] as number) + p * az + q * bz;
  }
}
/** Where the two galaxies will go. Stars pull at nothing, so the galaxies alone are enough, and quick to work out. */
export interface Ahead {
  /** Time between two places. */
  every: number;
  /** For each galaxy its places: x, y, z, x, y, z. The first is where it is now. */
  ways: [number[], number[]];
  /** Which place is the closest of their first pass, or −1 when they only move apart. */
  pass: number;
}
/** Takes the same steps as `moveOn`, so they later fly exactly this. Keeps every `each`th place, until they are one or the time is over. */
export function lookAhead(m: Meeting, s: Pick<Pair, 'cores' | 'time'>, dt: number, until: number, each: number): Ahead {
  const cores = s.cores.slice();
  const ways: Ahead['ways'] = [[...cores.slice(0, 3)], [...cores.slice(6, 9)]];
  const apart = () => Math.hypot(...[0, 1, 2].map((k) => (cores[6 + k] ?? 0) - (cores[k] ?? 0)));
  let [last, pass] = [apart(), -1];
  let closing = false;
  for (let i = 1; s.time + i * dt < until; i++) {
    pushCores(m, cores, dt / 2);
    for (const at of [0, 1, 2, 6, 7, 8]) cores[at] = (cores[at] ?? 0) + (cores[at + 3] ?? 0) * dt;
    pushCores(m, cores, dt / 2);
    if (i % each) continue;
    ways[0].push(...cores.slice(0, 3));
    ways[1].push(...cores.slice(6, 9));
    const now = apart();
    if (closing && now > last && pass < 0) pass = i / each - 1;
    closing = now < last;
    last = now;
    if (isOne(cores, now)) break;
  }
  return { every: each * dt, ways, pass };
}
/** The middles have found each other. */
function isOne(cores: ArrayLike<number>, apart: number): boolean {
  return apart < 10 && Math.hypot(...[3, 4, 5].map((k) => (cores[6 + k] ?? 0) - (cores[k] ?? 0))) < 140;
}

/** One step for everything: half a push, a move, and half a push again. */
export function moveOn(m: Meeting, s: Pair, dt: number): void {
  const { cores, stars } = s;
  pushCores(m, cores, dt / 2);
  pushStars(m, cores, stars, dt / 2);
  for (const list of [cores, stars])
    for (let i = 0; i < list.length; i += 6) {
      list[i] = (list[i] as number) + (list[i + 3] as number) * dt;
      list[i + 1] = (list[i + 1] as number) + (list[i + 4] as number) * dt;
      list[i + 2] = (list[i + 2] as number) + (list[i + 5] as number) * dt;
    }
  pushStars(m, cores, stars, dt / 2);
  pushCores(m, cores, dt / 2);
  s.time += dt;
  s.apart = Math.hypot(...[0, 1, 2].map((k) => (cores[6 + k] ?? 0) - (cores[k] ?? 0)));
  s.near = Math.min(s.near, s.apart);
}
/** Share of the first galaxy's stars that are far from both galaxies: more than `reach` times the radius of their disc. */
export function pulledOut(m: Meeting, s: Pair, reach: number): number {
  const far = (reach * m.first.disc) ** 2;
  const off = (i: number, at: number) =>
    [0, 1, 2].reduce((sum, k) => sum + ((s.stars[i + k] ?? 0) - (s.cores[at + k] ?? 0)) ** 2, 0);
  let out = 0;
  for (let i = 0; i < STARS * 6; i += 6) if (Math.min(off(i, 0), off(i, 6)) > far) out++;
  return out / STARS;
}
/** Two galaxies that come from very far with no speed to spare, and pass at `near`. Exact for the pull between them. */
export function onPass(m: Omit<Meeting, 'way' | 'going'>, start: number, near: number): Pick<Meeting, 'way' | 'going'> {
  const all = { ...m, way: [0, 0, 0], going: [0, 0, 0] } as Meeting;
  const mass = heavy(m.first) + heavy(m.second);
  const speed = (r: number) => Math.sqrt(2 * mass * hold(all, r));
  const across = (near * speed(near)) / start;
  return { way: [start, 0, 0], going: [-Math.sqrt(speed(start) ** 2 - across ** 2), across, 0] };
}

const plain = (mass: number, disc: number): Galaxy => ({ middle: mass, core: disc / 6, halo: 0, wide: 0, disc });

export type PassingParams = {
  /** The closest that the two come, kpc. */
  near: number;
  /** Mass of the second galaxy, as a share of the first. */
  mass: number;
  /** 1 when the first galaxy turns the way the second one flies past, and −1 when it turns against it. */
  spin: number;
};
/** Two galaxies fly past each other once. */
export class PassingSolver extends StateSolver<PassingParams, Pair> {
  readonly dt = 0.002;
  private meeting: Meeting | null = null;

  protected override prepare(): void {
    const { near, mass, spin } = this.p;
    const rest = {
      first: plain(1e11, 15),
      second: plain(1e11 * mass, 15 * Math.sqrt(mass)),
      axes: [
        [0, 0.25 * spin, spin],
        [0.6, -0.3, 0.75],
      ],
      brakes: false,
    } as const;
    this.meeting = { ...rest, ...onPass(rest, 95, near) };
  }
  protected begin(): Pair {
    return meet(this.meeting as Meeting, this.dice);
  }
  step(): void {
    const m = this.meeting as Meeting;
    moveOn(m, this.s, this.dt);
    this.s.pulled = pulledOut(m, this.s, 2);
  }
  override invariants() {
    return { energy: energyOf(this.meeting as Meeting, this.s) };
  }
}

/** Our galaxy and the nearest large one: bright matter and halo as measured, disc as far as stars are common. */
export const OURS: Galaxy = { middle: 7e10, core: 3, halo: 1.0e12, wide: 33, disc: 16 };
export const ANDROMEDA: Galaxy = { middle: 1.2e11, core: 4, halo: 1.6e12, wide: 40, disc: 30 };

export type NeighboursParams = {
  /** Speed of Andromeda across our line of sight, km/s. Nobody knows it exactly. */
  side: number;
};
/** Axes around which our disc and Andromeda's turn. */
export const AXES = [
  [0.45, 0.5, 0.74],
  [-0.6, 0.35, 0.72],
] as const;
const STEP = 0.004;
/** Our galaxy and Andromeda, from today on. */
export class NeighboursSolver extends StateSolver<NeighboursParams, Pair> {
  readonly dt = STEP;
  private meeting: Meeting | null = null;

  protected override prepare(): void {
    this.meeting = NeighboursSolver.meeting(this.p);
  }
  /** Where the two will go from here with this speed. */
  static ahead(p: NeighboursParams, s: Pick<Pair, 'cores' | 'time'>, until: number, each: number): Ahead {
    return lookAhead(NeighboursSolver.meeting(p), s, STEP, until, each);
  }
  private static meeting({ side }: NeighboursParams): Meeting {
    return {
      first: OURS,
      second: ANDROMEDA,
      way: [780, 0, 0],
      going: [-110 * KM_S, side * KM_S, 0],
      axes: AXES,
      brakes: true,
    };
  }
  protected begin(): Pair {
    return meet(this.meeting as Meeting, this.dice);
  }
  step(): void {
    moveOn(this.meeting as Meeting, this.s, this.dt);
  }
  /** How far apart they are, or will swing again. While they fall into each other, it only gets smaller. */
  static reach(s: Pick<Pair, 'cores' | 'apart'>): number {
    return Math.max(s.apart, swing(NeighboursSolver.meeting({ side: 0 }), s));
  }
  /** One galaxy is left: the middles have found each other. */
  static merged(s: Pick<Pair, 'apart' | 'time' | 'cores'>): boolean {
    return isOne(s.cores, s.apart);
  }
}
