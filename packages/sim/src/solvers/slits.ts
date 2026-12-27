import { StateSolver } from '../state.ts';

/** Two narrow openings, each this wide, and a screen this far behind them, m. */
export const SLIT = 8e-6;
export const SCREEN = 1;

export type WaveParams = {
  /** Distance between the slits, m, wavelength, m, and how many of them are open. */
  apart: number;
  wave: number;
  open: number;
};
export type WaveState = {
  /** Where the waves are in their swing, in radians. */
  phase: number;
  /** Distance between two bright stripes on the screen, m. */
  stripes: number;
};
/** Brightness on the screen, from 0 to 1, against the brightest place of two open slits. */
export function brightness(
  x: number,
  { apart, wave, open }: Readonly<WaveParams>,
  slit = SLIT,
  screen = SCREEN,
): number {
  const sine = x / Math.hypot(x, screen);
  const half = (Math.PI * slit * sine) / wave;
  const wide = Math.abs(half) < 1e-9 ? 1 : (Math.sin(half) / half) ** 2;
  return open > 1 ? wide * Math.cos((Math.PI * apart * sine) / wave) ** 2 : wide / 4;
}

/** Light waves behind two slits. */
export class SlitSolver extends StateSolver<WaveParams, WaveState> {
  readonly dt = 1 / 120;
  protected begin(): WaveState {
    return { phase: 0, stripes: 0 };
  }
  protected override changed(): void {
    this.s.stripes = this.p.open > 1 ? (this.p.wave * SCREEN) / this.p.apart : 0;
  }
  step(): void {
    this.s.phase += 2 * Math.PI * this.dt;
  }
}

/** Planck's constant J s, and the mass kg and charge C of an electron. */
const H = 6.626e-34;
const MASS = 9.109e-31;
const CHARGE = 1.602e-19;
const LIGHT = 2.998e8;
/** The wavelength of an electron that was sped up by this many volts, m. */
export function waveOfElectron(volts: number): number {
  const energy = CHARGE * volts;
  return H / Math.sqrt(2 * MASS * energy * (1 + energy / (2 * MASS * LIGHT ** 2)));
}
/** The slits for electrons: width of each, their distance, and the way to the screen, m. */
export const TINY = { slit: 62e-9, apart: 280e-9, screen: 0.24 };
/** The half width of the screen that catches them, m. */
export const CATCH = 6e-4 / 5;
export const MOST = 3000;

export type ElectronParams = {
  volts: number;
  open: number;
  /** 1 while something watches which slit each electron takes. */
  watch: number;
  /** Electrons in a second. */
  rate: number;
};
export type ElectronState = {
  /** Where each electron hit: across and up, as shares of the half width of the screen. */
  hits: Float64Array;
  count: number;
  /** Time until the next one, s, and where it will hit. */
  next: number;
  stripes: number;
};
/** The chance to hit a place, from 0 to 1. Watched electrons go through one slit or the other, and make no stripes. */
export function chance(x: number, { volts, open, watch }: Readonly<ElectronParams>): number {
  const wave = waveOfElectron(volts);
  const one = { apart: TINY.apart, wave, open: 1 };
  if (open < 2) return 4 * brightness(x, one, TINY.slit, TINY.screen);
  if (watch) return 4 * brightness(x, one, TINY.slit, TINY.screen);
  return brightness(x, { ...one, open: 2 }, TINY.slit, TINY.screen);
}

/** Electrons that go through two slits one at a time. Each hits one place. Where, only chance decides, by the wave's size. */
export class ElectronSolver extends StateSolver<ElectronParams, ElectronState> {
  readonly dt = 1 / 120;

  protected begin(): ElectronState {
    return { hits: new Float64Array(MOST * 2), count: 0, next: 0, stripes: 0 };
  }
  protected override changed(): void {
    const { p, s } = this;
    s.stripes = p.open > 1 && !p.watch ? (waveOfElectron(p.volts) * TINY.screen) / TINY.apart : 0;
  }
  step(): void {
    const { s, p, dt } = this;
    s.next -= dt;
    while (s.next <= 0 && s.count < MOST) {
      s.next += -Math.log(1 - this.dice.next()) / p.rate;
      let x = 0;
      do x = this.dice.between(-1, 1);
      while (this.dice.next() > chance(x * CATCH, p));
      s.hits[s.count * 2] = x;
      s.hits[s.count * 2 + 1] = this.dice.between(-1, 1);
      s.count++;
    }
  }
}
