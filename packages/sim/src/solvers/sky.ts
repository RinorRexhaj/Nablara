import { eye, SPECTRUM, sunlight, sunSeen } from '../colour.ts';
import { StateSolver } from '../state.ts';
import { Thrown, upright } from './scatter.ts';

/** How much bluer light is scattered than redder light, for things far smaller than its waves: as 1 / wavelength⁴. */
export const scattered = (nm: number): number => (550 / nm) ** 4;

/** A glass tank of water with a little milk in it, m, and a lamp at its left end. */
export const TANK = { long: 1, half: 0.16 };
const PARTS = 420;
/** Light goes this far in one second of the lab, m. */
const PACE = 0.75;
/** One drop of milk scatters this share of green light in a metre. */
const DROP = 0.09;

export type TankParams = {
  /** Drops of milk. */
  milk: number;
};
export type TankState = {
  /** Little packets of light: where they are, where they go, and their wavelengths. */
  at: Float64Array;
  way: Float64Array;
  nm: Float64Array;
  /** How often each was scattered. */
  turns: Float64Array;
  /** Packets that came out at the end, and through the sides: blue ones (under 490 nm) and red ones (over 600 nm). */
  endBlue: number;
  endRed: number;
  sideBlue: number;
  sideRed: number;
};
/** The share of light of one colour that crosses the whole tank without being scattered. */
export const straight = (milk: number, nm: number, long = TANK.long): number =>
  Math.exp(-DROP * milk * scattered(nm) * long);

/** White light in milky water. Tiny drops of fat throw it to all sides, blue light far more often than red light. */
export class TankSolver extends StateSolver<TankParams, TankState> {
  readonly dt = 1 / 60;

  protected begin(): TankState {
    const s: TankState = {
      at: new Float64Array(PARTS * 3),
      way: new Float64Array(PARTS * 3),
      nm: new Float64Array(PARTS),
      turns: new Float64Array(PARTS),
      endBlue: 0,
      endRed: 0,
      sideBlue: 0,
      sideRed: 0,
    };
    for (let i = 0; i < PARTS; i++) this.shine(s, i, this.dice.between(0, TANK.long));
    return s;
  }

  /** A fresh packet from the lamp. */
  private shine(s: TankState, i: number, x: number): void {
    const [y, z] = [this.dice.between(-0.25, 0.25), this.dice.between(-0.25, 0.25)];
    s.at.set([x, y * TANK.half, z * TANK.half], i * 3);
    s.way.set([1, 0, 0], i * 3);
    s.nm[i] = this.dice.between(400, 700);
    s.turns[i] = 0;
  }

  step(): void {
    const { s, p, dt } = this;
    const go = PACE * dt;
    for (let i = 0; i < PARTS; i++) {
      const nm = s.nm[i] as number;
      if (this.dice.next() < 1 - Math.exp(-DROP * p.milk * scattered(nm) * go)) {
        // Tiny drops throw as much light forward as back, and less to the sides: 1 + cos².
        let cosine = 0;
        do cosine = this.dice.between(-1, 1);
        while (this.dice.next() * 2 > 1 + cosine * cosine);
        const [x, y, z] = [s.way[i * 3] as number, s.way[i * 3 + 1] as number, s.way[i * 3 + 2] as number];
        const side = Math.abs(x) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        const [a, b, c] = [
          y * (side[2] ?? 0) - z * (side[1] ?? 0),
          z * (side[0] ?? 0) - x * (side[2] ?? 0),
          x * (side[1] ?? 0) - y * (side[0] ?? 0),
        ];
        const size = Math.hypot(a, b, c);
        const [u, v, w] = [a / size, b / size, c / size];
        const [d, e, f] = [y * w - z * v, z * u - x * w, x * v - y * u];
        const around = this.dice.between(0, 2 * Math.PI);
        const sine = Math.sqrt(1 - cosine * cosine);
        const [cos, sin] = [Math.cos(around) * sine, Math.sin(around) * sine];
        s.way.set(
          [x * cosine + u * cos + d * sin, y * cosine + v * cos + e * sin, z * cosine + w * cos + f * sin],
          i * 3,
        );
        s.turns[i] = (s.turns[i] as number) + 1;
      }
      for (let k = i * 3; k < i * 3 + 3; k++) s.at[k] = (s.at[k] as number) + (s.way[k] as number) * go;
      const [x, y, z] = [s.at[i * 3] as number, s.at[i * 3 + 1] as number, s.at[i * 3 + 2] as number];
      const beside = Math.abs(y) > TANK.half || Math.abs(z) > TANK.half;
      if (x < TANK.long && x > 0 && !beside) continue;
      const [blue, red] = [nm < 490, nm > 600];
      if (x >= TANK.long && !beside) {
        if (blue) s.endBlue++;
        if (red) s.endRed++;
      } else {
        if (blue) s.sideBlue++;
        if (red) s.sideRed++;
      }
      this.shine(s, i, 0);
    }
  }
}

/** How much of straight-down light the whole air scatters away. By Hansen and Travis, for clear air at sea level. */
export function airTakes(nm: number): number {
  const um = nm / 1000;
  return (0.008569 / um ** 4) * (1 + 0.0113 / um ** 2 + 0.00013 / um ** 4);
}
const EARTH = 6371;
/** The air gets thinner by a factor of e every so many kilometres, and ends here for this purpose. */
const THIN = 8;
const TOP = 70;
/** How much air lies on the way out from a height, in a direction, against straight up from the ground. */
export function airOnWay(height: number, sine: number, steps = 24): number {
  const r = EARTH + height;
  // Into the ground there is no way out.
  if (sine < 0 && r * Math.sqrt(1 - sine * sine) < EARTH) return Infinity;
  const out = -r * sine + Math.sqrt((r * sine) ** 2 + (EARTH + TOP) ** 2 - r * r);
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    // Short steps where the air is thick.
    const [from, to] = [(i / steps) ** 2 * out, ((i + 1) / steps) ** 2 * out];
    const d = (from + to) / 2;
    const h = Math.sqrt(r * r + d * d + 2 * r * d * sine) - EARTH;
    sum += Math.exp(-h / THIN) * (to - from);
  }
  return sum / THIN;
}

/**
 * How strongly one molecule of ozone swallows light of each wavelength in `SPECTRUM`, in 10⁻²¹ cm². Measured by Serdyuchenko and others at
 * 223 K, as cold as it is where the ozone is, and averaged over 20 nm.
 */
const SWALLOWS = [0.0102, 0.0406, 0.12, 0.29, 0.622, 1.18, 1.86, 2.92, 3.88, 4.53, 4.86, 4.02, 2.94, 2.04, 1.34, 0.839];
/** Molecules of ozone over each square centimetre, in 10²¹. That is 300 Dobson units, about the mean of the whole Earth. */
export const OZONE = 300 * 2.687e-5;
/** How much of straight-down light the ozone swallows, as −ln of what is left. */
export const ozoneTakes = (n: number, much = OZONE): number => (SWALLOWS[n] ?? 0) * much;
/** Where the ozone is, km: none under the first and over the last height, and most at the middle one, as Bruneton has it. */
const LAYER = [10, 25, 40] as const;
/** The share of the ozone in one km at a height. */
function ozoneAt(height: number): number {
  const [low, most, high] = LAYER;
  const share = height < most ? (height - low) / (most - low) : (high - height) / (high - most);
  return (Math.max(0, share) * 2) / (high - low);
}
/** The share of the ozone that lies under a height. */
function ozoneUnder(height: number): number {
  const [low, most, high] = LAYER;
  const h = Math.min(high, Math.max(low, height));
  return h < most
    ? (h - low) ** 2 / ((high - low) * (most - low))
    : 1 - (high - h) ** 2 / ((high - low) * (high - most));
}

/** The picture of the sky: rows from the horizon up, and columns all around. The sun is over column 0. */
export const SKY = { rows: 14, columns: 32 };
export const rowHeight = (row: number): number => ((row / (SKY.rows - 1)) ** 1.5 * Math.PI) / 2;

export type SkyParams = {
  /** Height of the sun, in radians. */
  sun: number;
  /** How much air there is: 1 on Earth, 0 on the Moon. */
  air: number;
  /** Where along the horizon the sun stands, in radians. All around it looks the same from there, so this changes no colour. */
  round?: number;
};
export type SkyState = {
  /** The colour of the sky: red, green and blue for each place. */
  colour: Float64Array;
  /** The colour of the sun, and the share of its light that arrives. */
  sun: number[];
  arrives: number;
};

/** The air in layers, for light that is thrown about more than once: where they begin and end, km. */
const FLOORS = [0, 1, 2, 3.5, 5, 7, 9, 11, 13.5, 16, 19, 22, 26, 31, 37, 45, TOP];
const LAYERS = FLOORS.length - 1;
const MIDDLES = Array.from({ length: LAYERS }, (_, i) => ((FLOORS[i] as number) + (FLOORS[i + 1] as number)) / 2);
/** For these heights of the sun it is worked out, in degrees, and between them it is blended. */
const HEIGHTS = [-14, -11, -8.5, -6.5, -5, -3.5, -2, -1, 0, 1, 2, 3.5, 5, 8, 12, 18, 26, 36, 50, 70, 90];
const DEGREE = Math.PI / 180;

/** What lies on the way to the sun from a height: air and ozone, against straight up from the ground. */
function toSun(height: number, sine: number, steps: number, out: { air: number; ozone: number }): boolean {
  const r = EARTH + height;
  if (sine < 0 && r * Math.sqrt(1 - sine * sine) < EARTH) return false;
  const far = -r * sine + Math.sqrt((r * sine) ** 2 + (EARTH + TOP) ** 2 - r * r);
  // The way is cut into short pieces close by or, for one that first goes down, around its lowest point.
  const low = Math.max(0, -r * sine);
  out.air = 0;
  out.ozone = 0;
  for (const [long, side] of [
    [far - low, 1],
    [low, -1],
  ] as const)
    for (let i = 0; i < steps && long > 0; i++) {
      const [from, to] = [(i / steps) ** 2 * long, ((i + 1) / steps) ** 2 * long];
      const d = low + (side * (from + to)) / 2;
      const h = Math.sqrt(r * r + d * d + 2 * r * d * sine) - EARTH;
      out.air += (Math.exp(-h / THIN) * (to - from)) / THIN;
      out.ozone += ozoneAt(h) * (to - from);
    }
  return true;
}

export interface SkyOptions {
  /** Molecules of ozone over a square centimetre, in 10²¹. */
  ozone?: number;
  /** Without it, light is thrown aside only once. */
  often?: boolean;
}

/**
 * The colour of the sky: sunlight that the air throws aside, added up along each line of sight, less what is lost on the way. The first
 * time counts with the round Earth and the exact pattern. For all further times the air near a place is taken as flat layers.
 */
export class SkySolver extends StateSolver<SkyParams, SkyState> {
  readonly dt = 1 / 60;
  private readonly ozone: number;
  private readonly often: boolean;
  /** Light that was thrown before: for each height of the sun, layer and wavelength its mean and its upright part. For how much air? */
  private readonly before = new Float64Array(HEIGHTS.length * LAYERS * SPECTRUM.length * 2);
  private beforeAir = -1;
  /** For which height of the sun and how much air the state holds. */
  private done = '';

  constructor({ ozone = OZONE, often = true }: SkyOptions = {}) {
    super();
    this.ozone = ozone;
    this.often = often;
  }

  protected begin(): SkyState {
    this.done = '';
    return { colour: new Float64Array(SKY.rows * SKY.columns * 3), sun: [1, 1, 1], arrives: 1 };
  }

  override restore(snapshot: Uint8Array): void {
    super.restore(snapshot);
    this.done = '';
  }

  private throwAbout(air: number): void {
    this.beforeAir = air;
    this.before.fill(0);
    if (!this.often || air <= 0) return;
    const way = { air: 0, ozone: 0 };
    const ways = HEIGHTS.map((degrees) =>
      MIDDLES.map((h) => (toSun(h, Math.sin(degrees * DEGREE), 24, way) ? { ...way } : null)),
    );
    const waves = SPECTRUM.length;
    for (const [n, nm] of SPECTRUM.entries()) {
      const [throws, takes] = [air * airTakes(nm), air * ozoneTakes(n, this.ozone)];
      const share = (i: number, under: (h: number) => number) =>
        under(FLOORS[i + 1] as number) - under(FLOORS[i] as number);
      const layers = new Thrown({
        throws: MIDDLES.map((_, i) => throws * share(i, (h) => -Math.exp(-h / THIN))),
        takes: MIDDLES.map((_, i) => takes * share(i, ozoneUnder)),
      });
      for (const [a, degrees] of HEIGHTS.entries()) {
        const sunlight = (ways[a] ?? []).map((w) => (w ? Math.exp(-throws * w.air - takes * w.ozone) : 0));
        const light = layers.find(sunlight, Math.sin(degrees * DEGREE));
        for (let i = 0; i < LAYERS; i++) {
          const at = ((a * LAYERS + i) * waves + n) * 2;
          this.before[at] = light[i] as number;
          this.before[at + 1] = light[i + LAYERS] as number;
        }
      }
    }
  }

  protected override changed(): void {
    const { s, p, before } = this;
    // The whole sky turns with the sun, so it counts from there, and nothing is new when only the direction is.
    const wanted = `${p.sun} ${p.air}`;
    if (this.done === wanted) return;
    this.done = wanted;
    if (this.beforeAir !== p.air) this.throwAbout(p.air);
    const waves = SPECTRUM.length;
    const throws = SPECTRUM.map((nm) => p.air * airTakes(nm));
    const takes = SPECTRUM.map((_, n) => p.air * ozoneTakes(n, this.ozone));
    const sine = Math.sin(p.sun);
    const way = { air: 0, ozone: 0 };
    toSun(0, Math.max(0, sine), 60, way);
    const left = (n: number) => Math.exp(-(throws[n] as number) * way.air - (takes[n] as number) * way.ozone);
    const index = (nm: number) => (nm - 400) / 20;
    s.sun = p.sun < -0.004 ? [0, 0, 0] : sunSeen((nm) => left(index(nm)));
    let [here, all] = [0, 0];
    for (const [n, nm] of SPECTRUM.entries()) {
      const weight = sunlight(nm) * eye(nm)[1];
      here += weight * left(n);
      all += weight;
    }
    s.arrives = p.sun < -0.004 ? 0 : here / all;

    const { rows, columns } = SKY;
    const steps = 14;
    const [sums, lost] = [new Float64Array(waves), new Float64Array(waves)];
    for (let row = 0; row < rows; row++) {
      const up = Math.max(0.004, Math.sin(rowHeight(row)));
      const flat = Math.sqrt(1 - up * up);
      const out = -EARTH * up + Math.sqrt((EARTH * up) ** 2 + (EARTH + TOP) ** 2 - EARTH ** 2);
      for (let column = 0; column <= columns / 2; column++) {
        const around = (2 * Math.PI * column) / columns;
        const cosine = up * sine + flat * Math.cos(around) * Math.cos(p.sun);
        const side = 0.75 * (1 + cosine * cosine);
        sums.fill(0);
        lost.fill(0);
        for (let i = 0; i < steps && p.air > 0; i++) {
          const [from, to] = [(i / steps) ** 2 * out, ((i + 1) / steps) ** 2 * out];
          const d = (from + to) / 2;
          const r = Math.sqrt(EARTH ** 2 + d * d + 2 * EARTH * d * up);
          const h = r - EARTH;
          const [x, y] = [d * flat * Math.cos(around), EARTH + d * up];
          const sunUp = (x * Math.cos(p.sun) + y * sine) / r;
          const [dense, ozone] = [(Math.exp(-h / THIN) * (to - from)) / THIN, ozoneAt(h) * (to - from)];
          const lit = toSun(h, sunUp, 6, way);
          // Where in the table: between two heights of the sun, and between the middles of two layers.
          const degrees = Math.asin(Math.max(-1, Math.min(1, sunUp))) / DEGREE;
          let a = 0;
          while (a < HEIGHTS.length - 2 && degrees > (HEIGHTS[a + 1] as number)) a++;
          let l = 0;
          while (l < LAYERS - 2 && h > (MIDDLES[l + 1] as number)) l++;
          const [a0, a1] = [HEIGHTS[a] as number, HEIGHTS[a + 1] as number];
          const [l0, l1] = [MIDDLES[l] as number, MIDDLES[l + 1] as number];
          const onA = Math.max(0, Math.min(1, (degrees - a0) / (a1 - a0)));
          const onL = Math.max(0, Math.min(1, (h - l0) / (l1 - l0)));
          const lean = 0.5 * upright((d + EARTH * up) / r);
          // The four neighbours in the table, and how much each counts.
          const at = (a * LAYERS + l) * waves * 2;
          const [nextL, nextA] = [waves * 2, LAYERS * waves * 2];
          const [w0, w1] = [(1 - onA) * (1 - onL), (1 - onA) * onL];
          const [w2, w3] = [onA * (1 - onL), onA * onL];
          for (let n = 0; n < waves; n++) {
            const t = throws[n] as number;
            const o = takes[n] as number;
            const swallowed = t * dense + o * ozone;
            const k = at + 2 * n;
            const mean =
              w0 * (before[k] as number) +
              w1 * (before[k + nextL] as number) +
              w2 * (before[k + nextA] as number) +
              w3 * (before[k + nextA + nextL] as number);
            const upward =
              w0 * (before[k + 1] as number) +
              w1 * (before[k + nextL + 1] as number) +
              w2 * (before[k + nextA + 1] as number) +
              w3 * (before[k + nextA + nextL + 1] as number);
            const straight = lit ? side * Math.exp(-t * way.air - o * way.ozone) : 0;
            // A piece of the way can be thick, so what it swallows of its own light counts too.
            const piece = swallowed > 1e-9 ? -Math.expm1(-swallowed) / swallowed : 1;
            const thrown = straight + mean + lean * upward;
            sums[n] = (sums[n] as number) + t * dense * piece * thrown * Math.exp(-(lost[n] as number));
            lost[n] = (lost[n] as number) + swallowed;
          }
        }
        const rgb = sunSeen((nm) => sums[index(nm)] as number);
        s.colour.set(rgb, (row * columns + column) * 3);
        s.colour.set(rgb, (row * columns + ((columns - column) % columns)) * 3);
      }
    }
  }
  step(): void {}
}
