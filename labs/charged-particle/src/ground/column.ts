import { seeded } from '@nablara/sim';
import { airAt, type Bump, density, energyAtHeight, type Fall, fall, speedOf } from '@nablara/sim/aurora';

/** The column of air reaches from here to here, km. */
export const [LOWEST, HIGHEST] = [80, 350];
/** Electrons are shown this many times slower than they are: they cross the whole column in a few thousandths of a second. */
export const SLOWER = 200;
/** An electron starts this often, in seconds of watching. */
const EVERY = 0.5;
/** Of the atoms that are bumped before they shine, one in so many is drawn. All the others are drawn. */
export const FEWER = 3;
/** The magnet's lines that the electrons come down along. */
export const LINES = 7;
/** Seconds of watching that a light takes to fade, and that a hit is seen before its atom can go dark. */
export const [FADES, SEEN] = [0.9, 0.3];
/** An atom comes into the picture before it is hit, and stays after its light, s. */
const STAYS = 0.8;
/** Where the electron is, is worked out this often, s. */
const STEP = 1 / 60;
/** Slower than this share of its first speed it isn't shown, or its last kilometre would take forever. */
const CRAWLS = 0.12;

const thin = (height: number) => Math.log(density(airAt(height)));
const [CROWDED, THINNEST] = [thin(LOWEST), thin(HIGHEST)];
/**
 * How far up the column a height is drawn, from 0 to 1. Each step up leaves the same share of the air below, so the crowded
 * part gets as much room as the empty one.
 */
export const shareAt = (height: number): number => (thin(height) - CROWDED) / (THINNEST - CROWDED);
/** The same for every kilometre, and the other way round. */
const SHARES = Float64Array.from({ length: HIGHEST - LOWEST + 1 }, (_, i) => shareAt(LOWEST + i));
export function heightAt(share: number): number {
  const i = Math.min(
    SHARES.length - 2,
    Math.max(
      0,
      SHARES.findLastIndex((one) => one <= share),
    ),
  );
  const [below, above] = [SHARES[i] as number, SHARES[i + 1] as number];
  return LOWEST + i + (share - below) / (above - below);
}

/** An atom that an electron hits. All times are seconds of watching. */
export interface Atom {
  gas: Bump['gas'];
  shines: Bump['shines'];
  /** How far up the column, from 0 to 1. */
  share: number;
  /** When it comes into the picture, is hit, ends its wait and is gone again. */
  comes: number;
  hit: number;
  ends: number;
  goes: number;
  /** Numbers of its own, from 0 up to 1, for its place beside the line. */
  own: readonly [number, number, number];
}

/** An electron on its way down one of the magnet's lines. */
export interface Track {
  line: number;
  start: number;
  /** How far up the column it is after every STEP. The last one is where it stops. */
  shares: Float32Array;
  atoms: Atom[];
}

/** Where on its way an electron is after some seconds: how far up the column. */
export function trackAt({ shares }: Track, seconds: number): number {
  const at = Math.min(shares.length - 1, Math.max(0, seconds / STEP));
  const i = Math.min(shares.length - 2, Math.floor(at));
  const [from, to] = [shares[i] as number, shares[i + 1] as number];
  return from + (to - from) * (at - i);
}
/** Seconds until it stops. */
export const lasts = ({ shares }: Track): number => (shares.length - 1) * STEP;

/** In the picture, all electrons go straight down their line, as fast in it as they are for the height of the whole column. */
function wayOf(one: Fall): Float32Array {
  const [first, stops] = [speedOf(one.energy), Math.max(0, shareAt(Math.max(LOWEST, one.end)))];
  const whole = (HIGHEST - LOWEST) * 1000 * SLOWER; // m of watching
  const shares = [1];
  let share = 1;
  while (share > stops) {
    const speed = Math.max(CRAWLS * first, speedOf(Math.max(0, energyAtHeight(one, heightAt(share)))));
    share = Math.max(stops, share - (speed / whole) * STEP);
    shares.push(share);
  }
  return Float32Array.from(shares.length > 1 ? shares : [1, 1]);
}

/**
 * The air inside the curtain, up close: one electron after another, and what becomes of each atom that it hits. All of it comes
 * from the physics, and is known from the moment that the electron sets off. So the picture at any time can be read from here,
 * and nothing depends on how often it is drawn.
 */
export class Column {
  /** Those that are still in the picture, the oldest first. */
  tracks: Track[] = [];
  private launched = 0;
  /** When the next one sets off. */
  private next = 0;
  private readonly seed: number;
  private readonly faster: number;

  /** `faster`: how many times faster than a real one an atom waits. */
  constructor(seed: number, faster: number) {
    this.seed = seed;
    this.faster = faster;
  }

  /** Lets electrons set off until `time`, at this speed in m/s, and forgets those that nobody can see any more. */
  run(time: number, speed: number): void {
    if (this.next > time) return;
    for (; this.next <= time; this.next += EVERY) this.launch(this.next, speed);
    this.tracks = this.tracks.filter((track) => {
      const seen = track.start + lasts(track) + FADES;
      return track.atoms.reduce((last, { goes }) => Math.max(last, goes), seen) > time;
    });
  }

  /** The air as if electrons of this speed had rained down for a while. */
  fill(time: number, speed: number, seconds = 24): void {
    this.empty(time - seconds);
    this.run(time, speed);
  }

  /** Nothing has set off before `time`. */
  empty(time: number): void {
    this.tracks = [];
    this.next = time + EVERY / 2;
  }

  private launch(start: number, speed: number): void {
    const n = this.launched++;
    const random = seeded(this.seed + n);
    const one = fall(speed, random);
    const track: Track = {
      // Along the curtain in jumps, so that two after another are never side by side.
      line: (n * 3) % LINES,
      start,
      shares: wayOf(one),
      atoms: [],
    };
    let dark = 0;
    for (const { height, gas, shines, wait } of one.bumps) {
      if (height > HIGHEST || height < LOWEST || (!shines && dark++ % FEWER)) continue;
      const share = shareAt(height);
      // An atom in the last kilometre is hit as the electron stops.
      const step = track.shares.findIndex((at) => at <= share);
      const hit = start + STEP * (step < 0 ? track.shares.length - 1 : step);
      const ends = hit + Math.max(shines === 'purple' ? 0 : wait / this.faster, shines ? 0 : SEEN);
      const own = [random(), random(), random()] as const;
      track.atoms.push({ gas, shines, share, comes: start - STAYS, hit, ends, goes: ends + FADES + STAYS, own });
    }
    this.tracks.push(track);
  }
}
