import { Dice } from '../random.ts';

const G = 9.81;

/**
 * How the energy of the waves is spread over their frequencies, m² for each radian per second. That is the spectrum measured in the North
 * Sea in 1973 (JONSWAP): the wind has blown over `fetch` metres of open water. `omega` is 2π over the time from crest to crest. `sharp`
 * is how far the peak stands out. With 1 the whole has an exact integral.
 * The same study also gives the energy as a formula of its own, and that is about 40% less than this spectrum holds. So the height of
 * the waves is known to about a quarter.
 */
export function energyAt(omega: number, wind: number, fetch: number, sharp = 3.3): number {
  const top = commonest(wind, fetch);
  const wide = omega <= top ? 0.07 : 0.09;
  const peak = sharp ** Math.exp(-((omega - top) ** 2) / (2 * (wide * top) ** 2));
  const strong = strength(wind, fetch);
  return ((strong * G ** 2) / omega ** 5) * Math.exp(-1.25 * (top / omega) ** 4) * peak;
}
const strength = (wind: number, fetch: number) => 0.076 * (wind ** 2 / (fetch * G)) ** 0.22;
/** The energy of all waves for a peak that doesn't stand out, m²: the exact integral of the spectrum. */
export const exactEnergy = (wind: number, fetch: number): number =>
  (strength(wind, fetch) * G ** 2) / (5 * commonest(wind, fetch) ** 4);
/** The frequency of the waves that hold most of the energy, radians per second. */
export const commonest = (wind: number, fetch: number): number => 22 * (G ** 2 / (wind * fetch)) ** (1 / 3);

/** In deep water long waves run faster: ω² = g k. How fast a crest runs, m/s, for a distance from crest to crest in metres. */
export const speedOf = (length: number): number => Math.sqrt((G * length) / (2 * Math.PI));

/** How steep the sea is on the whole: the mean square of its slope, with all small ripples. Cox and Munk, 1954, from the Sun's glitter. */
export const roughness = (wind: number): number => 0.003 + 0.00512 * wind;

/** One wave that goes on for ever: size and place in metres, and `kx`, `ky` in radians per metre. */
export interface Wave {
  /** Half of the height from trough to crest. */
  size: number;
  /** Which way it runs, and how close its crests are. The wind blows toward −y, as in the solver of the sailing boat. */
  kx: number;
  ky: number;
  /** Radians per second. */
  omega: number;
  phase: number;
}

export interface SeaState {
  /** m/s, 10 m up. */
  wind: number;
  /** How far the wind has blown over open water, m. */
  fetch: number;
  /** The shortest and the longest wave wanted, from crest to crest, m. */
  from: number;
  to: number;
  many: number;
}

/** The energy between two frequencies, m². */
export function energyBetween(
  low: number,
  high: number,
  wind: number,
  fetch: number,
  pieces = 64,
  sharp?: number,
): number {
  const step = (high - low) / pieces;
  let sum = 0;
  for (let i = 0; i < pieces; i++) sum += energyAt(low + (i + 0.5) * step, wind, fetch, sharp);
  return sum * step;
}

/**
 * Waves that together have the energy which the spectrum gives to those lengths. Each stands for a piece of the spectrum. Their directions
 * lie round the wind's, the short ones further off, and all of it is the same for the same seed.
 */
export function wavesOf({ wind, fetch, from, to, many }: SeaState, seed: number): Wave[] {
  const dice = new Dice(seed);
  const [low, high] = [to, from].map((length) => Math.sqrt((2 * Math.PI * G) / length)) as [number, number];
  const top = commonest(wind, fetch);
  return Array.from({ length: many }, (_, i) => {
    const [a, b] = [i, i + 1].map((n) => low * (high / low) ** (n / many)) as [number, number];
    const omega = a + (b - a) * dice.next();
    const k = omega ** 2 / G;
    // Neighbours lean to different sides, so that crests are short from the start.
    const wide = 0.32 + 0.28 * Math.min(1, Math.max(0, omega / top - 1));
    const off = wide * (i % 2 ? 1 : -1) * dice.between(0.15, 1.5);
    return {
      size: Math.sqrt(2 * energyBetween(a, b, wind, fetch)),
      kx: k * Math.sin(off),
      ky: -k * Math.cos(off),
      omega,
      phase: dice.between(0, 2 * Math.PI),
    };
  });
}

/** How high the water stands at a place, and how it slopes there toward +x and +y. */
export function waterAt(
  waves: readonly Wave[],
  x: number,
  y: number,
  time: number,
): [up: number, x: number, y: number] {
  let [up, sx, sy] = [0, 0, 0];
  for (const { size, kx, ky, omega, phase } of waves) {
    const at = kx * x + ky * y - omega * time + phase;
    up += size * Math.cos(at);
    const slope = -size * Math.sin(at);
    sx += slope * kx;
    sy += slope * ky;
  }
  return [up, sx, sy];
}
