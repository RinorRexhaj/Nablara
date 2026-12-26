import { StateSolver } from '../state.ts';

/** Something round in a slice: its middle, its two half widths, its lean, and how much more it swallows than what is around it. */
export interface Round {
  x: number;
  y: number;
  a: number;
  b: number;
  lean?: number;
  more: number;
}
/**
 * How much all of them together swallow along a straight ray. The ray runs at `angle`, and passes the middle at the distance
 * `off`. For an ellipse, the length of the way through it is known exactly.
 */
export function shadow(things: readonly Round[], angle: number, off: number): number {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  let sum = 0;
  for (const { x, y, a, b, lean = 0, more } of things) {
    const from = off - (x * c + y * s);
    const turned = angle - lean;
    const wide = (a * Math.cos(turned)) ** 2 + (b * Math.sin(turned)) ** 2;
    if (from * from < wide) sum += (more * 2 * a * b * Math.sqrt(wide - from * from)) / wide;
  }
  return sum;
}
/** How much is swallowed at a place, on each unit of length. */
export function thickness(things: readonly Round[], x: number, y: number): number {
  let sum = 0;
  for (const { x: px, y: py, a, b, lean = 0, more } of things) {
    const [dx, dy] = [x - px, y - py];
    const u = dx * Math.cos(lean) + dy * Math.sin(lean);
    const v = dy * Math.cos(lean) - dx * Math.sin(lean);
    if ((u / a) ** 2 + (v / b) ** 2 < 1) sum += more;
  }
  return sum;
}

/** Points of the picture along each side, and eyes of the detector. The picture reaches from −1 to 1. */
export const SIDE = 128;
export const EYES = 184;
const PITCH = 2 / SIDE;
const eye = (i: number): number => (i - (EYES - 1) / 2) * PITCH;

/** Sharpens a shadow before it is smeared back (Ramachandran and Lakshminarayanan, 1971). */
const RAMP = Float64Array.from({ length: EYES }, (_, n) => (n === 0 ? 1 / 4 : n % 2 ? -1 / (Math.PI * n) ** 2 : 0));
export function sharpen(shadowOf: ArrayLike<number>, out: Float64Array): void {
  for (let i = 0; i < EYES; i++) {
    let sum = 0;
    for (let k = 0; k < EYES; k++) sum += (shadowOf[k] as number) * (RAMP[Math.abs(i - k)] as number);
    out[i] = sum / PITCH;
  }
}
/** Smears a shadow back over the picture, along the way that the rays came. */
export function smear(picture: Float64Array | number[], from: ArrayLike<number>, angle: number, share: number): void {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  for (let j = 0; j < SIDE; j++) {
    const y = ((j + 0.5) / SIDE) * 2 - 1;
    let at = ((0.5 / SIDE) * 2 - 1) * c + y * s;
    at = at / PITCH + (EYES - 1) / 2;
    for (let i = 0; i < SIDE; i++, at += c) {
      const k = Math.floor(at);
      const part = at - k;
      const value = (from[k] ?? 0) * (1 - part) + (from[k + 1] ?? 0) * part;
      const n = j * SIDE + i;
      picture[n] = (picture[n] as number) + value * share;
    }
  }
}

/** Steps of half a turn of the machine. */
export const HALF = 720;

/** What is hidden in the box. */
export const HIDDEN: readonly Round[] = [
  { x: -0.34, y: 0.3, a: 0.27, b: 0.27, more: 1 },
  { x: -0.34, y: 0.3, a: 0.15, b: 0.15, more: -1 },
  { x: 0.36, y: 0.34, a: 0.1, b: 0.1, more: 1 },
  { x: 0.52, y: 0.06, a: 0.06, b: 0.06, more: 1 },
  { x: 0.08, y: -0.42, a: 0.42, b: 0.085, lean: 0.3, more: 1 },
];
const table = (things: readonly Round[]): Float64Array => {
  const [picture, fine] = [new Float64Array(SIDE * SIDE), 3];
  for (let j = 0; j < SIDE * fine; j++)
    for (let i = 0; i < SIDE * fine; i++) {
      const at = (k: number) => ((k + 0.5) / (SIDE * fine)) * 2 - 1;
      const n = Math.floor(j / fine) * SIDE + Math.floor(i / fine);
      picture[n] = (picture[n] as number) + thickness(things, at(i), at(j)) / fine ** 2;
    }
  return picture;
};
/** How alike two pictures are, from 0 to 1, whatever their brightness. */
export function alike(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = a.length;
  let [ma, mb] = [0, 0];
  for (let i = 0; i < n; i++) {
    ma += (a[i] as number) / n;
    mb += (b[i] as number) / n;
  }
  let [ab, aa, bb] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const [u, v] = [(a[i] as number) - ma, (b[i] as number) - mb];
    ab += u * v;
    aa += u * u;
    bb += v * v;
  }
  return aa > 0 && bb > 0 ? Math.max(0, ab / Math.sqrt(aa * bb)) : 0;
}

export type BoxParams = {
  /** From how many directions the box is X-rayed. */
  directions: number;
  /** 1 to sharpen each shadow before it is smeared back. */
  sharp: number;
  /** 1 to see through the box. It changes only the drawing. */
  open: number;
};
export interface BoxState {
  time: number;
  /** Turn of the lamp, rad, and how many shadows there are so far. */
  turn: number;
  taken: number;
  /** The latest shadow, and the picture so far. */
  shadow: number[];
  picture: Float64Array;
  /** How much the picture is like what is really in the box. */
  alike: number;
}
let hidden: Float64Array | undefined;
/** Half a turn around a closed box, with a shadow from each direction. */
export class BoxSolver extends StateSolver<BoxParams, BoxState> {
  readonly dt = 1 / 120;
  protected begin(): BoxState {
    const empty = new Array(EYES).fill(0);
    return { time: 0, turn: 0, taken: 0, shadow: empty, picture: new Float64Array(SIDE * SIDE), alike: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    s.turn = Math.min(Math.PI, s.time * SPEED);
    if (s.taken >= p.directions || s.turn < (Math.PI * s.taken) / p.directions) {
      if (s.taken < p.directions) for (let i = 0; i < EYES; i++) s.shadow[i] = shadow(HIDDEN, s.turn, eye(i));
      return;
    }
    const angle = (Math.PI * s.taken) / p.directions;
    for (let i = 0; i < EYES; i++) s.shadow[i] = shadow(HIDDEN, angle, eye(i));
    const ready = new Float64Array(s.shadow);
    if (p.sharp) sharpen(s.shadow, ready);
    // Without sharpening, the picture is the mean of all smears.
    smear(s.picture, ready, angle, p.sharp ? Math.PI / p.directions : 1 / p.directions);
    s.taken++;
    hidden ??= table(HIDDEN);
    s.alike = alike(s.picture, hidden);
  }
}
/** The box: half a turn takes this long, s. */
export const HALF_TURN = 9;
const SPEED = Math.PI / HALF_TURN;

/** One unit of the slice through the chest, cm. */
export const CHEST = 20;
/** How much X-rays of 70 keV are swallowed on each cm (after NIST; the lung is mostly air). */
const [SOFT, FAT, BONE, LUNG] = [0.206, 0.18, 0.4, 0.05];
/** The small lump in the lung: its middle and radius. It is 1 cm wide. */
export const LUMP = { x: 0.46, y: 0.14, r: 0.025 };
const ribs = Array.from({ length: 14 }, (_, i): Round => {
  const angle = ((i + 0.5) / 14) * 2 * Math.PI;
  const [x, y] = [0.79 * Math.cos(angle), 0.55 * Math.sin(angle)];
  return {
    x,
    y,
    a: 0.07,
    b: 0.022,
    lean: Math.atan2(0.55 * Math.cos(angle), -0.79 * Math.sin(angle)),
    more: BONE - SOFT,
  };
});
/** A slice through a chest. The front is up. */
export const BODY: readonly Round[] = [
  { x: 0, y: 0, a: 0.92, b: 0.66, more: FAT },
  { x: 0, y: 0, a: 0.87, b: 0.61, more: SOFT - FAT },
  { x: -0.42, y: 0.02, a: 0.285, b: 0.44, lean: -0.12, more: LUNG - SOFT },
  { x: 0.43, y: 0.02, a: 0.27, b: 0.43, lean: 0.12, more: LUNG - SOFT },
  { x: 0, y: -0.4, a: 0.1, b: 0.085, more: BONE - SOFT },
  { x: 0, y: -0.51, a: 0.028, b: 0.05, more: BONE - SOFT },
  ...ribs,
  { x: LUMP.x, y: LUMP.y, a: LUMP.r, b: LUMP.r, more: SOFT - LUNG },
];
/** Radiation of the natural surroundings in a year, mSv. */
export const NATURAL = 3;
/** Grains of X-ray light that reach each eye through air, all directions together, for each mSv. It sets how grainy pictures are. */
const PHOTONS = 2.7e5;

export type ChestParams = {
  directions: number;
  /** Radiation for the person, mSv. */
  dose: number;
};
export interface ChestState {
  time: number;
  turn: number;
  taken: number;
  shadow: number[];
  picture: Float64Array;
  /** How much brighter the lump is than the lung around it, compared with the grain there. */
  clear: number;
}
const lung = (() => {
  const [inside, around]: [number[], number[]] = [[], []];
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const [x, y] = [((i + 0.5) / SIDE) * 2 - 1, ((j + 0.5) / SIDE) * 2 - 1];
      const away = Math.hypot(x - LUMP.x, y - LUMP.y) / LUMP.r;
      if (away < 0.75) inside.push(j * SIDE + i);
      else if (away > 1.9 && away < 5) around.push(j * SIDE + i);
    }
  return { inside, around };
})();
/** One quick half turn around a chest. The light comes in grains, so each shadow is a little uneven. */
export class ChestSolver extends StateSolver<ChestParams, ChestState> {
  readonly dt = 0.25 / HALF;
  protected begin(): ChestState {
    const empty = new Array(EYES).fill(0);
    return { time: 0, turn: 0, taken: 0, shadow: empty, picture: new Float64Array(SIDE * SIDE), clear: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    s.turn = Math.min(Math.PI, (s.time / dt / HALF) * Math.PI);
    if (s.taken >= p.directions || s.turn + 1e-9 < (Math.PI * s.taken) / p.directions) return;
    const angle = (Math.PI * s.taken) / p.directions;
    const sent = (PHOTONS * p.dose) / p.directions;
    for (let i = 0; i < EYES; i++) {
      const whole = shadow(BODY, angle, eye(i)) * CHEST;
      const arrive = sent * Math.exp(-whole);
      const counted = Math.max(1, arrive + Math.sqrt(arrive) * this.dice.normal());
      s.shadow[i] = Math.log(sent / counted) / CHEST;
    }
    const ready = new Float64Array(EYES);
    sharpen(s.shadow, ready);
    smear(s.picture, ready, angle, Math.PI / p.directions);
    s.taken++;
    if (s.taken % 4 && s.taken < p.directions) return;
    const mean = (at: number[]) => at.reduce((sum, k) => sum + (s.picture[k] as number), 0) / at.length;
    const plain = mean(lung.around);
    const grain = Math.sqrt(
      lung.around.reduce((sum, k) => sum + ((s.picture[k] as number) - plain) ** 2, 0) / lung.around.length,
    );
    s.clear = grain > 0 ? Math.max(0, (mean(lung.inside) - plain) / grain) : 0;
  }
}
