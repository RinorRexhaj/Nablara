import { StateSolver } from '../state.ts';

/** The Bohr radius, m: the most likely distance of hydrogen's electron at the lowest level. */
export const BOHR = 5.29177e-11;
/** So many places where the electron was found are kept. */
export const LOOKS = 3600;
const EACH = 8;

export type CloudParams = {
  /** The energy level, from 1 to 3, and the shape: 0 a ball, 1 two halves, 2 a cloverleaf. */
  level: number;
  shape: number;
  /** 1 looks only at a thin slice through the middle. */
  slice: number;
};
export type CloudState = {
  time: number;
  /** How often the electron was found, and the last places, in Bohr radii. */
  found: number;
  at: Float64Array;
};
/** The shape that is possible at this level: the lowest one has only the ball. */
export const shapeOf = ({ level, shape }: Readonly<CloudParams>): number => Math.min(shape, level - 1);
/** The exact answer of quantum mechanics for hydrogen: how likely the electron is at a distance, in Bohr radii. */
export function radial(n: number, l: number, r: number): number {
  const all: Record<string, number> = {
    '10': 2 * Math.exp(-r),
    '20': (1 - r / 2) * Math.exp(-r / 2) * Math.SQRT1_2,
    '21': (r * Math.exp(-r / 2)) / (2 * Math.sqrt(6)),
    '30': (2 / (3 * Math.sqrt(3))) * (1 - (2 * r) / 3 + (2 * r * r) / 27) * Math.exp(-r / 3),
    '31': (8 / (27 * Math.sqrt(6))) * r * (1 - r / 6) * Math.exp(-r / 3),
    '32': (4 / (81 * Math.sqrt(30))) * r * r * Math.exp(-r / 3),
  };
  return (all[`${n}${l}`] ?? 0) ** 2;
}
/** How likely a direction is, against the best one. */
export function toward(l: number, x: number, y: number): number {
  return l === 0 ? 1 : l === 1 ? y * y : (x * x - y * y) ** 2;
}
/** How far away the electron is on average, in Bohr radii. */
export const meanDistance = (p: Readonly<CloudParams>): number =>
  (3 * p.level ** 2 - shapeOf(p) * (shapeOf(p) + 1)) / 2;
/** How far out the cloud is worth drawing, in Bohr radii. */
export const reachOf = (n: number): number => 1.5 * n * n + 7 * n;

/** Looks for the electron of a hydrogen atom again and again. Each time it is somewhere else. */
export class CloudSolver extends StateSolver<CloudParams, CloudState> {
  readonly dt = 1 / 60;
  /** The highest value of the curve that the places are drawn from. */
  private top = 1;

  protected override prepare(): void {
    const { level, slice } = this.p;
    this.top = 0;
    for (let r = 0; r < reachOf(level); r += 0.02) this.top = Math.max(this.top, this.much(r, slice));
    this.top *= 1.01;
  }
  /** Further out there is more room: a ball grows as r², and a ring in a slice as r. */
  private much(r: number, slice: number): number {
    return radial(this.p.level, shapeOf(this.p), r) * (slice ? r : r * r);
  }
  protected begin(): CloudState {
    return { time: 0, found: 0, at: new Float64Array(LOOKS * 3) };
  }

  step(): void {
    const { s, p, dice } = this;
    s.time += this.dt;
    const l = shapeOf(p);
    for (let n = 0; n < EACH; n++) {
      let r = 0;
      do r = dice.next() * reachOf(p.level);
      while (dice.next() * this.top > this.much(r, p.slice));
      let way: readonly number[] = [0, 0, 0];
      do {
        const turn = 2 * Math.PI * dice.next();
        way = p.slice ? [Math.cos(turn), Math.sin(turn), 0] : dice.direction();
      } while (dice.next() > toward(l, way[0] ?? 0, way[1] ?? 0));
      const k = (s.found % LOOKS) * 3;
      for (let i = 0; i < 3; i++) s.at[k + i] = r * (way[i] ?? 0);
      s.found++;
    }
  }
}

/** Energy of a level above the lowest one, eV, and the wavelength of the light from a fall, nm. */
export const LAST = 5;
export const energy = (n: number): number => 13.5983 * (1 - 1 / (n * n));
export const wavelength = (from: number, to: number): number => 1239.842 / (energy(from) - energy(to));
/** The falls: from a level, to a level, and how often each one happens, 1/s (mean of all states of a level). */
export const FALLS = [
  [2, 1, 4.699e8],
  [3, 1, 5.575e7],
  [3, 2, 4.41e7],
  [4, 1, 1.278e7],
  [4, 2, 8.419e6],
  [4, 3, 8.986e6],
  [5, 1, 4.125e6],
  [5, 2, 2.53e6],
  [5, 3, 2.201e6],
  [5, 4, 2.699e6],
] as const;
export const ATOMS = 120;
/** An atom is hit about this often, s. */
const HIT = 14e-9;

export type LampParams = {
  /** Energy of the electrons that fly through the lamp, eV. */
  hit: number;
};
export type LampState = {
  time: number;
  /** The level of each atom, and the light that it sent last: which fall, and when. */
  level: number[];
  last: number[];
  when: number[];
  /** How often each fall has happened, and how often lately, 1/s. */
  count: number[];
  glow: number[];
  /** All energy that went into the atoms, and all that left as light, eV. */
  taken: number;
  sent: number;
};
/** Hydrogen in a lamp. Electrons hit the atoms and lift them to a higher level. They fall down again and send light. */
export class LampSolver extends StateSolver<LampParams, LampState> {
  readonly dt = 2.5e-10;
  protected begin(): LampState {
    const all = <T>(n: number, v: T) => Array.from({ length: n }, () => v);
    return {
      time: 0,
      level: all(ATOMS, 1),
      last: all(ATOMS, -1),
      when: all(ATOMS, -1),
      count: all(FALLS.length, 0),
      glow: all(FALLS.length, 0),
      taken: 0,
      sent: 0,
    };
  }

  step(): void {
    const { s, p, dt, dice } = this;
    s.time += dt;
    // Levels that such a hit can reach. High ones are hit less often, about as 1/n³.
    let sum = 0;
    for (let n = 2; n <= LAST; n++) if (energy(n) <= p.hit) sum += n ** -3;
    const fade = Math.exp(-dt / 1.5e-7);
    for (let k = 0; k < FALLS.length; k++) s.glow[k] = fade * (s.glow[k] as number);
    for (let i = 0; i < ATOMS; i++) {
      const n = s.level[i] as number;
      if (n === 1) {
        if (sum === 0 || dice.next() > (dt / HIT) * (sum / 0.18)) continue;
        let pick = dice.next() * sum;
        let to = 2;
        while (to < LAST && pick > to ** -3) pick -= (to++) ** -3;
        s.level[i] = to;
        s.taken += energy(to);
        continue;
      }
      let left = dice.next();
      for (const [k, [from, to, often]] of FALLS.entries()) {
        if (from !== n) continue;
        left -= often * dt;
        if (left > 0) continue;
        s.level[i] = to;
        s.last[i] = k;
        s.when[i] = s.time;
        s.count[k] = (s.count[k] as number) + 1;
        s.glow[k] = (s.glow[k] as number) + 1 / 1.5e-7;
        s.sent += energy(from) - energy(to);
        break;
      }
    }
  }

  /** Energy that went in, minus what is still in the atoms, minus what left as light. */
  override invariants(): Record<string, number> {
    const stored = this.s.level.reduce((sum, n) => sum + energy(n), 0);
    return { energy: this.s.taken - stored - this.s.sent };
  }
}
