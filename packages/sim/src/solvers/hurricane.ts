import type { Dice } from '../random.ts';
import { StateSolver } from '../state.ts';

/** How fast Earth turns, radians a second. */
export const TURNING = 7.2921e-5;
const DEGREE = Math.PI / 180;
/** How fast the ground turns under the air at a latitude, twice over: f. Positive in the north. */
export const turningAt = (latitude: number): number => 2 * TURNING * Math.sin(latitude * DEGREE);
/** Weight of a cubic metre of warm air, kg. */
export const AIR = 1.15;

/**
 * The shape of a low, as measured in real storms (Holland, 1980). `deep` is how much energy one kilogram of air gains on its
 * way into the middle, J/kg. The pressure in the middle is lower by `deep · AIR`.
 */
export interface Low {
  deep: number;
  /** Where the wind is strongest, m. */
  wide: number;
}
const SHARP = 1.5;
/** Pull toward the middle, m/s². */
export const pullOf = ({ deep, wide }: Low, r: number): number => {
  const x = (wide / r) ** SHARP;
  return (deep * SHARP * x * Math.exp(-x)) / r;
};
/** Energy of one kilogram at a distance, counted from the middle. */
export const energyAt = ({ deep, wide }: Low, r: number): number => deep * Math.exp(-((wide / r) ** SHARP));
/** Speed of a wind that circles at a distance without being pushed in or out. */
export function circling(low: Low, r: number, f: number): number {
  const half = (Math.abs(f) * r) / 2;
  return Math.sqrt(half * half + r * pullOf(low, r)) - half;
}

/** Moves some air for `dt` seconds. `air` holds its place and speed: x, y, u, v. `drag` is in 1/s. */
export function blow(air: Float64Array, at: number, low: Low, f: number, drag: number, dt: number): void {
  let [x, y, u, v] = [air[at] as number, air[at + 1] as number, air[at + 2] as number, air[at + 3] as number];
  const push = () => {
    const r = Math.hypot(x, y) + 1;
    const a = (pullOf(low, r) / r) * (dt / 2);
    u -= a * x;
    v -= a * y;
  };
  // The turning ground only turns the wind, and never changes how fast it is. Half of it comes before the move and half after.
  const [c, s, slower] = [Math.cos((f * dt) / 2), Math.sin((f * dt) / 2), Math.exp((-drag * dt) / 2)];
  const turn = () => {
    [u, v] = [(c * u + s * v) * slower, (c * v - s * u) * slower];
  };
  push();
  turn();
  x += u * dt;
  y += v * dt;
  turn();
  push();
  air[at] = x;
  air[at + 1] = y;
  air[at + 2] = u;
  air[at + 3] = v;
}

/** How much water vapour air can hold over a sea this warm, kg in one kg (`celsius`). */
export const vapour = (celsius: number): number => {
  const pressure = 611.2 * Math.exp((17.67 * celsius) / (celsius + 243.5)) * 0.98;
  return (0.622 * pressure) / (101_000 - 0.378 * pressure);
};

/** Numbers for each piece of air: place, speed and water vapour. */
const EACH = 5;
/** Pieces of air. */
export const AIRS = 420;
/** Air that gets this close to the middle rises, m. */
const EYE = 22e3;
/** New air comes in from here, m. */
export const RIM = 520e3;

export interface Storm {
  time: number;
  /** x, y, u, v and water vapour of each piece of air. */
  air: Float64Array;
  /** How deep the low is, J/kg. */
  deep: number;
  /** Fastest wind around the middle, m/s, averaged over a ring. Negative when it turns the other way, as in the south. */
  wind: number;
  /** The strongest it ever was. */
  peak: number;
  /** Pieces of air that have risen in the middle. */
  risen: number;
}

function scattered(dice: Dice, moist: number): Float64Array {
  const air = new Float64Array(AIRS * EACH);
  for (let i = 0; i < AIRS; i++) {
    const [r, turn] = [Math.sqrt(dice.between(0.012, 1)) * RIM, dice.between(0, 2 * Math.PI)];
    air[i * EACH] = r * Math.cos(turn);
    air[i * EACH + 1] = r * Math.sin(turn);
    air[i * EACH + 4] = moist;
  }
  return air;
}
const RINGS = 12;
/** The fastest mean wind around the middle among some rings, with its sign. */
function fastest(air: Float64Array): number {
  const [sum, count] = [new Float64Array(RINGS), new Float64Array(RINGS)];
  for (let i = 0; i < air.length; i += EACH) {
    const [x, y, u, v] = [air[i] as number, air[i + 1] as number, air[i + 2] as number, air[i + 3] as number];
    const r = Math.hypot(x, y);
    const ring = Math.floor((r - EYE) / 25e3);
    if (ring < 0 || ring >= RINGS) continue;
    sum[ring] = (sum[ring] as number) + (x * v - y * u) / r;
    count[ring] = (count[ring] as number) + 1;
  }
  let best = 0;
  for (let k = 0; k < RINGS; k++) {
    const mean = (sum[k] as number) / Math.max(3, count[k] as number);
    if (Math.abs(mean) > Math.abs(best)) best = mean;
  }
  return best;
}

export type LowParams = {
  latitude: number;
  /** How fast the planet turns, compared with Earth. */
  turning: number;
};
/** A low that nothing keeps alive. Air rushes in from all sides, and what gets to the middle fills it. */
export class LowSolver extends StateSolver<LowParams, Storm> {
  readonly dt = 60;
  static readonly START = 1500;
  static readonly WIDE = 90e3;
  protected begin(): Storm {
    return { time: 0, air: scattered(this.dice, 0), deep: LowSolver.START, wind: 0, peak: 0, risen: 0 };
  }
  step(): void {
    const { s } = this;
    const f = turningAt(this.p.latitude) * this.p.turning;
    const low = { deep: s.deep, wide: LowSolver.WIDE };
    for (let i = 0; i < AIRS; i++) {
      const at = i * EACH;
      // Air that has risen is gone.
      if (s.air[at + 4]) continue;
      blow(s.air, at, low, f, 1.2e-5, this.dt);
      if (Math.hypot(s.air[at] as number, s.air[at + 1] as number) > EYE) continue;
      s.air.set([0, 0, 0, 0, 1], at);
      s.risen++;
    }
    s.deep = LowSolver.START * Math.max(0, 1 - s.risen / (AIRS * 0.45));
    s.time += this.dt;
    s.wind += (fastest(s.air) - s.wind) * 0.02;
    s.peak = Math.max(s.peak, Math.abs(s.wind));
  }
}

export type SeaParams = {
  latitude: number;
  /** Temperature of the sea, °C. */
  sea: number;
  /** 1 while the storm is over land: no water vapour, and a rough ground. */
  land: number;
};
/** Water vapour in the air that comes in from outside, and how much rising air must bring to warm the middle. */
const [COMES, NEEDED] = [0.0155, 0.0185];
/** How deep the low gets for each kilogram of water vapour in a kilogram of air above that, J/kg. */
const DEPTH = 1.2e6;
/** Share of the warm air in the middle that one piece of rising air replaces. */
const SHARE = 1 / 230;
/** Thickness of the air near the sea that the wind drags along, m. */
const THICK = 1000;
/** Speed at which warmth spreads out sideways through the air when nothing turns, m/s, and the size of the storm, m. */
const [SPREADS, SIZE] = [45, 250e3];
/**
 * How much of the warmth stays in the middle, from 0 to 1. Air that turns fast around the middle holds it together, and
 * the turning of the ground counts too. `spin` is how often it turns, in radians a second.
 */
export const heldTogether = (spin: number): number => 1 / (1 + (SPREADS / (Math.abs(spin) * SIZE + 1e-9)) ** 2);

/** A low over the warm sea. The air that rises in the middle brings heat, and a warmer middle means a deeper low. */
export class SeaSolver extends StateSolver<SeaParams, Storm> {
  readonly dt = 120;
  static readonly START = 700;
  static readonly WIDE = 50e3;
  protected begin({ latitude }: Readonly<SeaParams>): Storm {
    const air = scattered(this.dice, COMES);
    // The air has come in from farther out already. It turns as fast as the ground there made it turn.
    const f = turningAt(latitude);
    for (let i = 0; i < air.length; i += EACH) {
      const [x, y] = [air[i] as number, air[i + 1] as number];
      const turn = 1.9 * f * Math.exp(-((Math.hypot(x, y) / 260e3) ** 2));
      air[i + 2] = -turn * y;
      air[i + 3] = turn * x;
      air[i + 4] = COMES + 0.004 * this.dice.next();
    }
    return { time: 0, air, deep: SeaSolver.START, wind: 0, peak: 0, risen: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    const f = turningAt(p.latitude);
    const low = { deep: s.deep, wide: SeaSolver.WIDE };
    const holds = vapour(p.sea);
    // How fast the air turns around the middle, at about a hundred kilometres.
    let [spin, count] = [0, 1];
    for (let i = 0; i < s.air.length; i += EACH) {
      const [x, y] = [s.air[i] as number, s.air[i + 1] as number];
      const r2 = x * x + y * y;
      if (r2 < 60e3 ** 2 || r2 > 160e3 ** 2) continue;
      spin += (x * (s.air[i + 3] as number) - y * (s.air[i + 2] as number)) / r2;
      count++;
    }
    const held = heldTogether(f + (2 * spin) / count);
    for (let i = 0; i < AIRS; i++) {
      const at = i * EACH;
      const speed = Math.hypot(s.air[at + 2] as number, s.air[at + 3] as number);
      // Wind drags along the sea, and takes up water vapour from it. Both grow with its speed.
      const rough = p.land ? 6e-3 : 1.6e-3;
      blow(s.air, at, low, f, (rough * speed) / THICK, dt);
      const wet = s.air[at + 4] as number;
      if (!p.land) s.air[at + 4] = wet + (holds - wet) * (1 - Math.exp((-1.9e-3 * (speed + 2) * dt) / THICK));
      const r = Math.hypot(s.air[at] as number, s.air[at + 1] as number);
      if (r > EYE && r < RIM * 1.15) continue;
      if (r <= EYE) {
        s.risen++;
        const warm = DEPTH * Math.max(0, (p.land ? COMES : wet) - NEEDED) * held;
        s.deep += (warm - s.deep) * SHARE;
      }
      const turn = this.dice.between(0, 2 * Math.PI);
      const out = this.dice.between(0.85, 1) * RIM;
      // New air has come from farther out, so it circles already: as fast as the ground there turned, or as the low can hold.
      const swirl = Math.sign(f) * Math.min(circling(low, out, f), 0.35 * Math.abs(f) * out);
      const [c, z] = [Math.cos(turn), Math.sin(turn)];
      s.air.set([out * c, out * z, -swirl * z, swirl * c, COMES], at);
    }
    s.time += dt;
    s.wind += (fastest(s.air) - s.wind) * 0.03;
    s.peak = Math.max(s.peak, Math.abs(s.wind));
  }
}
