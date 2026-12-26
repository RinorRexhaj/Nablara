import type { Dice } from '../random.ts';
import { StateSolver } from '../state.ts';

/** How many times a second a proton turns in a magnet of one tesla. */
export const PER_TESLA = 42.577e6;
export const PROTONS = 7;
/** Strength of the magnet in the middle, T. */
export const MAGNET = 1.5;
/** Strength at each proton, T. The uneven magnet gets stronger toward the last one. */
export const fieldAt = (i: number, uneven: number): number => MAGNET + (uneven ? (i / (PROTONS - 1) - 0.5) * 1.4 : 0);
/** How long a pulse lasts, s, and how strong its magnetic field is, T. It tips protons that turn with it by a right angle. */
export const PULSE = 1e-7;
export const WAVE = 1 / (4 * PER_TESLA * PULSE);

/**
 * Turns the magnetism `m` of some protons for `dt` seconds in a magnet that points up with a strength of `up`, and in the
 * radio wave (`x`, `z`), both in tesla (Bloch, 1946). It turns around the sum of both.
 */
export function spin(m: number[] | Float64Array, at: number, x: number, up: number, z: number, dt: number): void {
  const strength = Math.hypot(x, up, z);
  if (strength === 0) return;
  const angle = -2 * Math.PI * PER_TESLA * strength * dt;
  const [a, b, c] = [x / strength, up / strength, z / strength];
  const [mx, my, mz] = [m[at] as number, m[at + 1] as number, m[at + 2] as number];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const along = (a * mx + b * my + c * mz) * (1 - cos);
  m[at] = mx * cos + (b * mz - c * my) * sin + a * along;
  m[at + 1] = my * cos + (c * mx - a * mz) * sin + b * along;
  m[at + 2] = mz * cos + (a * my - b * mx) * sin + c * along;
}

export type ProtonParams = {
  /** Turns of the radio wave each second, Hz. */
  radio: number;
  /** 0 for a magnet that is equally strong everywhere, 1 for one that gets stronger to the right. */
  uneven: number;
  /** How often the pulse button was pressed. */
  pulse: number;
};
export interface ProtonState {
  time: number;
  /** The magnetism of each proton: across, up and across again. */
  m: number[];
  /** Turn of the radio wave, and how much longer the pulse lasts, s. */
  turn: number;
  left: number;
  pulses: number;
  /** What the coil at the side hears from all of them. */
  coil: number;
}
/** Settling down takes about a second in truth. Here it is this long, or nobody could wait for it, s. */
const [FADE, RISE] = [4e-7, 6e-7];
/** How far a proton has tipped over, in radians. */
export const tipOf = (m: ArrayLike<number>, i: number): number =>
  Math.atan2(Math.hypot(m[3 * i] as number, m[3 * i + 2] as number), m[3 * i + 1] as number);
export class ProtonSolver extends StateSolver<ProtonParams, ProtonState> {
  readonly dt = 2e-10;
  protected begin(p: ProtonParams): ProtonState {
    return {
      time: 0,
      m: Array.from({ length: 3 * PROTONS }, (_, k) => (k % 3 === 1 ? 1 : 0)),
      turn: 0,
      left: 0,
      pulses: p.pulse,
      coil: 0,
    };
  }
  protected override changed(): void {
    if (this.p.pulse > this.s.pulses) this.s.left = PULSE;
    this.s.pulses = this.p.pulse;
  }
  step(): void {
    const { s, p, dt } = this;
    const wave = s.left > dt / 2 ? WAVE : 0;
    // The wave as it is in the middle of the step.
    const turn = s.turn + Math.PI * p.radio * dt;
    const [x, z] = [wave * Math.cos(turn), wave * Math.sin(turn)];
    s.coil = 0;
    for (let i = 0; i < PROTONS; i++) {
      const k = 3 * i;
      spin(s.m, k, x, fieldAt(i, p.uneven), z, dt);
      const fade = Math.exp(-dt / FADE);
      s.m[k] = (s.m[k] as number) * fade;
      s.m[k + 2] = (s.m[k + 2] as number) * fade;
      s.m[k + 1] = 1 + ((s.m[k + 1] as number) - 1) * Math.exp(-dt / RISE);
      s.coil += (s.m[k] as number) / PROTONS;
    }
    s.turn = (s.turn + 2 * Math.PI * p.radio * dt) % (2 * Math.PI);
    s.left = Math.max(0, s.left - dt);
    s.time += dt;
  }
}

/** Points of the picture along each side. */
export const SIDE = 128;
/** What the head is made of: how much water, and how fast its protons settle down (`t1`) and fall out of step (`t2`), s, at 3 T. */
export const TISSUES = [
  { name: 'fat', water: 0.9, t1: 0.37, t2: 0.13 },
  { name: 'bone', water: 0.03, t1: 1, t2: 0.01 },
  { name: 'fluid', water: 1, t1: 4.5, t2: 2 },
  { name: 'grey', water: 0.8, t1: 1.33, t2: 0.093 },
  { name: 'white', water: 0.7, t1: 0.83, t2: 0.065 },
  { name: 'swelling', water: 0.83, t1: 1.4, t2: 0.15 },
] as const;
type Tissue = (typeof TISSUES)[number]['name'];
const NUMBER = Object.fromEntries(TISSUES.map(({ name }, i) => [name, i])) as Record<Tissue, number>;
/** How bright a tissue is when the next pulse comes after `pause` seconds, and the echo is heard after `wait` seconds. */
export const brightness = (tissue: Tissue, pause: number, wait: number): number => {
  const { water, t1, t2 } = TISSUES[NUMBER[tissue]] as (typeof TISSUES)[number];
  return water * (1 - Math.exp(-pause / t1)) * Math.exp(-wait / t2);
};

/** The swelling: its middle and radius, compared with half the picture. */
const LUMP = { x: 0.33, y: 0.3, r: 0.085 };
/** Which tissue is at a place in the slice. Both run from −1 to 1; the nose is up. */
function tissueAt(x: number, y: number): number {
  const round = (a: number, b: number, w: number, h: number, lean = 0): number => {
    const [dx, dy] = [x - a, y - b];
    const [u, v] = [dx * Math.cos(lean) + dy * Math.sin(lean), dy * Math.cos(lean) - dx * Math.sin(lean)];
    return (u / w) ** 2 + (v / h) ** 2;
  };
  if (round(0, 0, 0.74, 0.92) > 1) return -1;
  if (round(0, 0, 0.69, 0.87) > 1) return NUMBER.fat;
  if (round(0, 0, 0.635, 0.81) > 1) return NUMBER.bone;
  if (round(0, 0, 0.6, 0.775) > 1) return NUMBER.fluid;
  // The two chambers of fluid in the middle, and the gap between both halves of the brain.
  for (const side of [-1, 1]) {
    if (round(side * 0.105, 0.16, 0.065, 0.2, side * -0.32) < 1) return NUMBER.fluid;
    if (round(side * 0.13, -0.2, 0.055, 0.17, side * 0.5) < 1) return NUMBER.fluid;
  }
  if (Math.abs(x) < 0.014 && Math.abs(y) > 0.36) return NUMBER.fluid;
  if ((x - LUMP.x) ** 2 + (y - LUMP.y) ** 2 < LUMP.r ** 2) return NUMBER.swelling;
  // The folded bark of the brain is grey, and so are the kernels beside the chambers.
  const angle = Math.atan2(y / 0.775, x / 0.6);
  const fold = 0.115 + 0.055 * Math.sin(17 * angle) + 0.03 * Math.sin(31 * angle + 1);
  const deep = 1 - Math.sqrt(round(0, 0, 0.6, 0.775));
  if (deep < fold || (Math.abs(x) < 0.05 + 0.02 * Math.sin(24 * y) && Math.abs(y) > 0.38)) return NUMBER.grey;
  for (const side of [-1, 1]) if (round(side * 0.24, -0.02, 0.07, 0.15, side * 0.25) < 1) return NUMBER.grey;
  return NUMBER.white;
}

let shares: Float64Array[] | undefined;
/** How much of each tissue is in each point of the slice. */
export function slice(): Float64Array[] {
  if (shares) return shares;
  shares = TISSUES.map(() => new Float64Array(SIDE * SIDE));
  const fine = 4;
  for (let j = 0; j < SIDE * fine; j++)
    for (let i = 0; i < SIDE * fine; i++) {
      const at = (k: number) => ((k + 0.5) / (SIDE * fine)) * 2 - 1;
      const list = shares[tissueAt(at(i), at(j))];
      const k = Math.floor(j / fine) * SIDE + Math.floor(i / fine);
      if (list) list[k] = (list[k] as number) + 1 / fine ** 2;
    }
  return shares;
}
/** The slice as it would look without any grain, for these two times. */
export function perfect(pause: number, wait: number): Float64Array {
  const picture = new Float64Array(SIDE * SIDE);
  for (const [t, share] of slice().entries()) {
    const bright = brightness((TISSUES[t] as (typeof TISSUES)[number]).name, pause, wait);
    for (let k = 0; k < picture.length; k++) picture[k] = (picture[k] as number) + bright * (share[k] as number);
  }
  return picture;
}

/** Points in the swelling, and points of white matter close around it. */
const regions = (): { lump: number[]; around: number[] } => {
  const lump: number[] = [];
  const around: number[] = [];
  const white = slice()[NUMBER.white] as Float64Array;
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const away = Math.hypot(((i + 0.5) / SIDE) * 2 - 1 - LUMP.x, ((j + 0.5) / SIDE) * 2 - 1 - LUMP.y) / LUMP.r;
      if (away < 0.7) lump.push(j * SIDE + i);
      else if (away > 1.3 && away < 2 && (white[j * SIDE + i] as number) > 0.99) around.push(j * SIDE + i);
    }
  return { lump, around };
};
let places: ReturnType<typeof regions> | undefined;

const COS = Float64Array.from({ length: SIDE }, (_, k) => Math.cos((2 * Math.PI * k) / SIDE));
const SIN = Float64Array.from({ length: SIDE }, (_, k) => Math.sin((2 * Math.PI * k) / SIDE));
/** The lines are measured from the middle outward: 0, 1, −1, 2, −2 … First the rough shapes, then the edges. */
export const lineAt = (n: number): number => (n % 2 ? (n + 1) / 2 : -n / 2);
/** Grain of a picture with all lines, compared with pure water. */
const GRAIN = 0.011;

/**
 * Hears one echo and adds it to the picture. While it listens, the magnet is uneven from left to right, so that each column
 * hums with its own pitch. Before that, it was uneven from top to bottom for a moment, which twists each row `line` times.
 */
export function addLine(
  truth: ArrayLike<number>,
  line: number,
  real: Float64Array | number[],
  imaginary: Float64Array | number[],
  echo: Float64Array | number[],
  dice: Dice | null,
): void {
  const row = (line + SIDE) % SIDE;
  const [columnR, columnI] = [new Float64Array(SIDE), new Float64Array(SIDE)];
  for (let y = 0; y < SIDE; y++) {
    const turn = (row * y) % SIDE;
    const c = COS[turn] as number;
    const s = -(SIN[turn] as number);
    for (let x = 0; x < SIDE; x++) {
      const value = truth[y * SIDE + x] as number;
      columnR[x] = (columnR[x] as number) + value * c;
      columnI[x] = (columnI[x] as number) + value * s;
    }
  }
  // The echo: all columns together, at each moment.
  const [heardR, heardI] = [new Float64Array(SIDE), new Float64Array(SIDE)];
  const grain = dice ? (GRAIN * SIDE) / Math.SQRT2 : 0;
  for (let k = 0; k < SIDE; k++) {
    let [a, b] = [dice ? grain * dice.normal() : 0, dice ? grain * dice.normal() : 0];
    for (let x = 0; x < SIDE; x++) {
      const turn = (k * x) % SIDE;
      const c = COS[turn] as number;
      const s = SIN[turn] as number;
      const inR = columnR[x] as number;
      const inI = columnI[x] as number;
      a += inR * c + inI * s;
      b += inI * c - inR * s;
    }
    heardR[k] = a;
    heardI[k] = b;
    echo[((line + SIDE / 2) % SIDE) * SIDE + ((k + SIDE / 2) % SIDE)] = Math.hypot(a, b);
  }
  // Back again: which pitches are in it, and so how much there is in each column. Then it is untwisted row by row.
  for (let x = 0; x < SIDE; x++) {
    let [a, b] = [0, 0];
    for (let k = 0; k < SIDE; k++) {
      const turn = (k * x) % SIDE;
      const c = COS[turn] as number;
      const s = SIN[turn] as number;
      const inR = heardR[k] as number;
      const inI = heardI[k] as number;
      a += inR * c - inI * s;
      b += inI * c + inR * s;
    }
    columnR[x] = a / (SIDE * SIDE);
    columnI[x] = b / (SIDE * SIDE);
  }
  for (let y = 0; y < SIDE; y++) {
    const turn = (row * y) % SIDE;
    const c = COS[turn] as number;
    const s = SIN[turn] as number;
    for (let x = 0; x < SIDE; x++) {
      const at = y * SIDE + x;
      const a = columnR[x] as number;
      const b = columnI[x] as number;
      real[at] = (real[at] as number) + a * c - b * s;
      imaginary[at] = (imaginary[at] as number) + b * c + a * s;
    }
  }
}

export type HeadParams = {
  /** Time from one pulse to the next, s. */
  pause: number;
  /** Time from the pulse until the echo is heard, s. */
  wait: number;
  /** How many lines are measured. */
  lines: number;
};
export interface HeadState {
  time: number;
  /** Lines so far. */
  line: number;
  /** The picture so far, in two parts, and how loud each piece of each echo was. */
  real: Float64Array;
  imaginary: Float64Array;
  echo: Float64Array;
  /** How bright the swelling is in the picture, compared with the brain around it. */
  contrast: number;
}
/** A scanner that takes a picture of a head, one line after each pulse. */
export class HeadSolver extends StateSolver<HeadParams, HeadState> {
  readonly dt = 0.05;
  private truth: Float64Array = new Float64Array(0);
  private heard = '';
  protected override prepare(): void {
    const { pause, wait } = this.p;
    const now = `${pause} ${wait}`;
    if (now !== this.heard) this.truth = perfect(pause, wait);
    this.heard = now;
  }
  protected begin(): HeadState {
    const empty = () => new Float64Array(SIDE * SIDE);
    return { time: 0, line: 0, real: empty(), imaginary: empty(), echo: empty(), contrast: 1 };
  }
  step(): void {
    const { s, p } = this;
    s.time += this.dt;
    while (s.line < p.lines && s.time + 1e-9 >= (s.line + 1) * p.pause) {
      addLine(this.truth, lineAt(s.line), s.real, s.imaginary, s.echo, this.dice);
      s.line++;
      places ??= regions();
      const mean = (at: number[]) =>
        at.reduce((sum, k) => sum + Math.hypot(s.real[k] as number, s.imaginary[k] as number), 0) / at.length;
      s.contrast = mean(places.lump) / mean(places.around);
    }
  }
}
