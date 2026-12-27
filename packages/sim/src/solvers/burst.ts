import { type Rgb, seen } from '../colour.ts';
import { StateSolver } from '../state.ts';

const G = 9.81;
/** Glowing stars in one shell. */
export const STARS = 110;
const EACH = 6;
/** How fast the shell leaves the tube, m/s, and how long the stars burn, s. */
export const UP = 52;
export const BURNS = 3.2;
/** The heaviest drag on a star: speed at which air holds a falling star, m/s. */
export const FALLS_AT = 22;

export type ShellParams = {
  /** Time until it bursts, s, and how fast the stars fly apart, m/s. */
  fuse: number;
  blow: number;
  /** 0 a ball, 1 a ring, 2 a heart. */
  form: number;
  /** 1 with air, 0 without. */
  air: number;
};
export type ShellState = {
  time: number;
  /** 1 once it has burst, and its height and speed upward then. */
  burst: number;
  high: number;
  rising: number;
  /** The shell before the burst, and the middle of all stars after it: x, y, and speeds. */
  middle: number[];
  /** Place and speed of each star. */
  stars: Float64Array;
  /** How far the stars are from their middle, on average, m. */
  wide: number;
};
/** Directions of the stars for each form, spread evenly. Their sum is zero. */
export function form(kind: number): [x: number, y: number, z: number][] {
  const list = Array.from({ length: STARS }, (_, i): [number, number, number] => {
    const share = (i + 0.5) / STARS;
    if (kind === 1) return [Math.cos(2 * Math.PI * share), Math.sin(2 * Math.PI * share), 0];
    if (kind === 2) {
      const t = 2 * Math.PI * share;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return [Math.sin(t) ** 3 * 1.05, y / 15.5, 0];
    }
    const up = 1 - 2 * share;
    const turn = i * Math.PI * (3 - Math.sqrt(5));
    const out = Math.sqrt(1 - up * up);
    return [out * Math.cos(turn), up, out * Math.sin(turn)];
  });
  const middle = [0, 1, 2].map((k) => list.reduce((sum, v) => sum + (v[k] as number), 0) / STARS);
  return list.map(([x, y, z]) => [x - (middle[0] ?? 0), y - (middle[1] ?? 0), z - (middle[2] ?? 0)]);
}

/** One firework shell: it flies up, bursts, and its stars fly apart. */
export class ShellSolver extends StateSolver<ShellParams, ShellState> {
  readonly dt = 1 / 120;
  protected begin(): ShellState {
    const stars = new Float64Array(STARS * EACH);
    return { time: 0, burst: 0, high: 0, rising: UP, middle: [0, 0, 3, UP], stars, wide: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    const { middle, stars } = s;
    if (!s.burst) {
      // The shell is heavy: air hardly slows it.
      middle[0] = (middle[0] as number) + (middle[2] as number) * dt;
      middle[1] = (middle[1] as number) + (middle[3] as number) * dt - 0.5 * G * dt * dt;
      middle[3] = (middle[3] as number) - G * dt;
      if (s.time < p.fuse - 1e-9) return;
      s.burst = 1;
      s.high = middle[1] as number;
      s.rising = middle[3] as number;
      for (const [i, [x, y, z]] of form(p.form).entries())
        stars.set(
          [middle[0] as number, s.high, 0, (middle[2] as number) + x * p.blow, s.rising + y * p.blow, z * p.blow],
          i * EACH,
        );
      return;
    }
    const sums = [0, 0, 0, 0, 0];
    for (let i = 0; i < STARS; i++) {
      const k = i * EACH;
      const speed = Math.hypot(stars[k + 3] as number, stars[k + 4] as number, stars[k + 5] as number);
      const slows = p.air ? (G * speed) / FALLS_AT ** 2 : 0;
      for (let a = 0; a < 3; a++) {
        const pull = (a === 1 ? -G : 0) - slows * (stars[k + 3 + a] as number);
        stars[k + a] = (stars[k + a] as number) + (stars[k + 3 + a] as number) * dt + 0.5 * pull * dt * dt;
        stars[k + 3 + a] = (stars[k + 3 + a] as number) + pull * dt;
      }
      sums[0] = (sums[0] as number) + (stars[k] as number) / STARS;
      sums[1] = (sums[1] as number) + (stars[k + 1] as number) / STARS;
      sums[2] = (sums[2] as number) + (stars[k + 3] as number) / STARS;
      sums[3] = (sums[3] as number) + (stars[k + 4] as number) / STARS;
      sums[4] = (sums[4] as number) + (stars[k + 2] as number) / STARS;
    }
    s.middle = sums.slice(0, 4);
    s.wide = 0;
    for (let i = 0; i < STARS; i++)
      s.wide +=
        Math.hypot(
          (stars[i * EACH] as number) - (sums[0] as number),
          (stars[i * EACH + 1] as number) - (sums[1] as number),
          (stars[i * EACH + 2] as number) - (sums[4] as number),
        ) / STARS;
  }
}

type Salt = {
  /** Its bands of light, nm and strength against each other. */
  bands: readonly (readonly [nm: number, strong: number])[];
  /** How much of it a star holds. Blue light needs more: a flame gives little of it. */
  much: number;
  /** The heat at which half of its molecules break, K. */
  breaks: number;
};
/** What gives each colour: strontium, barium and copper chloride, and sodium. A sodium atom has nothing that can break. */
export const SALTS: readonly Salt[] = [
  {
    bands: [
      [636, 0.7],
      [648, 0.5],
      [661, 0.8],
      [675, 0.6],
    ],
    much: 1,
    breaks: 2650,
  },
  {
    bands: [
      [507, 0.4],
      [514, 0.8],
      [524, 1],
      [532, 0.7],
    ],
    much: 5,
    breaks: 2750,
  },
  {
    bands: [
      [428, 0.5],
      [436, 0.9],
      [443, 0.8],
      [452, 0.5],
    ],
    much: 100,
    breaks: 2150,
  },
  { bands: [[589, 1.6]], much: 2, breaks: 1e9 },
];
const saltOf = (n: number): Salt => (SALTS[n] ?? SALTS[0]) as Salt;
const HC = 1.4388e7;
const FALLS_APART = 47_000;
/** The share of a salt's molecules that hold together at this heat. */
export const whole = (salt: number, kelvin: number): number =>
  1 / (1 + Math.exp(-FALLS_APART * (1 / kelvin - 1 / saltOf(salt).breaks)));
/** Light of a flame at a wavelength: from the salt, and from hot specks that glow in all colours. */
export function flame(nm: number, salt: number, kelvin: number): { salt: number; specks: number } {
  const heat = Math.exp(-HC / (nm * kelvin) + HC / (600 * 2200));
  let bands = 0;
  for (const [middle, strong] of saltOf(salt).bands) bands += strong * Math.exp(-(((nm - middle) / 7) ** 2));
  return { salt: bands * saltOf(salt).much * whole(salt, kelvin) * heat, specks: 0.045 * (600 / nm) ** 5 * heat };
}
/** Colour, brightness (1 is that of a good red flame), and how pure it is: the share of the light that comes from the salt. */
export function glowOf(salt: number, kelvin: number): { color: Rgb; bright: number; pure: number } {
  let [mine, all] = [0, 0];
  for (let nm = 400; nm <= 700; nm += 2) {
    const { salt: own, specks } = flame(nm, salt, kelvin);
    mine += own;
    all += own + specks;
  }
  const color = seen((nm) => {
    let sum = 0;
    for (let d = -8; d < 12; d += 4) {
      const { salt: own, specks } = flame(nm + d, salt, kelvin);
      sum += (own + specks) / 5;
    }
    return sum;
  });
  return { color, bright: all / 50, pure: mine / all };
}

/** Shells in the air at one time, and stars in each. */
export const SHOTS = 4;
export type ShowParams = {
  /** Which salt is in the stars, and how hot they burn, K. */
  salt: number;
  heat: number;
};
export type ShowState = {
  time: number;
  /** For each shell: when it was shot, its place, how high it bursts, its salt and its heat. */
  shots: number[];
  next: number;
  fired: number;
};
export const SHOT = 7;
/** A show over a lake: one shell after the other, with the salt and the heat that you choose. */
export class ShowSolver extends StateSolver<ShowParams, ShowState> {
  readonly dt = 1 / 60;
  protected begin(): ShowState {
    return { time: 0, shots: new Array<number>(SHOTS * SHOT).fill(-99), next: 0, fired: 0 };
  }
  protected override changed(): void {
    // The next shell comes at once, so that you see what you chose.
    this.s.next = Math.min(this.s.next, this.s.time + 0.1);
  }
  step(): void {
    const { s, p, dt, dice } = this;
    s.time += dt;
    if (s.time < s.next) return;
    const one = [s.time, dice.between(-85, 85), dice.between(-50, 10), dice.between(95, 140), p.salt, p.heat, 0];
    for (const [i, v] of one.entries()) s.shots[(s.fired % SHOTS) * SHOT + i] = v;
    s.fired++;
    s.next = s.time + 1.7;
  }
}
/** How far a star of a shell is from its middle, m, and how far it has fallen, this long after the burst: with air. */
export function spread(age: number, blow = 42): { wide: number; down: number } {
  // Speed is lost in proportion to its square: an exact answer for a star that flies sideways.
  const holds = FALLS_AT ** 2 / G;
  return { wide: holds * Math.log(1 + (blow * age) / holds), down: holds * Math.log(Math.cosh((G * age) / FALLS_AT)) };
}
