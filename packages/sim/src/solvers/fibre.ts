import { mirrored } from '../optics.ts';
import { StateSolver } from '../state.ts';

/** How many times slower light is in glass than in empty space, and in what can be around it. */
export const GLASS = 1.5;
export const AROUND = [1, 1.333, 1.47] as const;

export type RodParams = {
  /** The angle between the light in the glass and the axis of the rod, in radians. */
  tilt: number;
  /** What is around the rod: 0 air, 1 water, 2 another glass. */
  around: number;
};
export type RodState = {
  /** The share of the light that each bounce keeps, and that arrives at the end. */
  keeps: number;
  arrives: number;
  bounces: number;
  /** How far the light has come, in lengths of the rod. */
  gone: number;
};
/** The rod: its length and radius, both in the same unit. */
export const ROD = { long: 5, radius: 0.32 };
/** The steepest angle to the axis at which all light stays in, in radians. */
export const stays = (around: number): number => Math.acos((AROUND[around] ?? 1) / GLASS);

/** Light in a glass rod. At each wall it is thrown back: all of it when it comes in flat, and only a part when it is steep. */
export class RodSolver extends StateSolver<RodParams, RodState> {
  readonly dt = 1 / 240;

  protected begin(): RodState {
    return { keeps: 1, arrives: 1, bounces: 0, gone: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    const [across, along] = mirrored(Math.sin(p.tilt), (AROUND[p.around] ?? 1) / GLASS);
    s.keeps = (across + along) / 2;
    // It starts in the middle and needs a half way across before the first bounce.
    s.bounces = Math.floor((ROD.long * Math.tan(p.tilt)) / (2 * ROD.radius) + 0.5);
    s.arrives = s.keeps ** s.bounces;
  }
  step(): void {
    this.s.gone += this.dt * 0.4;
  }
}

/** A cable under the sea, km, and light in its glass: km/s, and how much it loses, in decibels per km. */
export const CABLE = { long: 6000, pace: 204_000, loses: 0.2 };
/** The message, as bits, and the time for each bit in seconds of the slowed-down lab. */
export const MESSAGE = 'HELLO';
export const BITS: readonly number[] = [...MESSAGE].flatMap((letter) =>
  Array.from({ length: 7 }, (_, i) => (letter.charCodeAt(0) >> (6 - i)) & 1),
);
/** Power of a pulse at the start and energy of one packet of its light, W and J. Amplifiers add light of their own. */
const LAUNCH = 1e-3;
const PHOTON = 1.28e-19;
const NOISY = 4;
const BAND = 12.5e9;

export type CableParams = {
  /** How far apart the amplifiers are, km. */
  apart: number;
  /** Power of the light, in milliwatts. */
  power: number;
};
export type CableState = {
  /** How far the first pulse has come, km. */
  gone: number;
  /** What has arrived for each bit, as the size of the light wave: about 1 or about 0. −1 while it is on its way. */
  arrived: number[];
  wrong: number;
  done: number;
};
/** The light of the amplifiers at the end, against the power of a pulse. */
export function noiseAt({ apart, power }: Readonly<CableParams>): number {
  const spans = Math.max(1, Math.round(CABLE.long / apart));
  const gain = 10 ** ((CABLE.loses * CABLE.long) / spans / 10);
  return (spans * NOISY * PHOTON * (gain - 1) * BAND) / (LAUNCH * power);
}
/** Kilometres between one bit and the next. Only for the picture: real bits lie millimetres apart. */
export const BIT = 90;

/** Pulses of light on their way through a cable. Glass weakens them, and each amplifier makes them strong again, and noisy. */
export class CableSolver extends StateSolver<CableParams, CableState> {
  readonly dt = 1 / 20000;

  protected begin(): CableState {
    return { gone: 0, arrived: BITS.map(() => -1), wrong: 0, done: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    s.gone += CABLE.pace * dt;
    const noise = Math.sqrt(noiseAt(p) / 2);
    while (s.done < BITS.length && s.gone - s.done * BIT > CABLE.long) {
      const bit = BITS[s.done] as number;
      // The noise is a wave as well, with any phase. A detector only sees how large the sum of both is.
      const size = Math.hypot(bit + noise * this.dice.normal(), noise * this.dice.normal());
      s.arrived[s.done] = size;
      if (size > 0.5 !== bit > 0.5) s.wrong++;
      s.done++;
    }
  }
}
/** The letters that arrive, with a dot for each one that is still missing. */
export function readMessage(arrived: readonly number[]): string {
  let text = '';
  for (let i = 0; i < arrived.length; i += 7) {
    const bits = arrived.slice(i, i + 7);
    if (bits.some((v) => v < 0)) text += '·';
    else {
      const code = bits.reduce((sum, v) => sum * 2 + (v > 0.5 ? 1 : 0), 0);
      text += code > 32 && code < 127 ? String.fromCharCode(code) : '?';
    }
  }
  return text;
}
