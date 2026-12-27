import { eye, SPECTRUM, sunlight, sunSeen } from '../colour.ts';
import { StateSolver } from '../state.ts';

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

/** The picture of the sky: rows from the horizon up, and columns all around. The sun is over column 0. */
export const SKY = { rows: 14, columns: 32 };
export const rowHeight = (row: number): number => ((row / (SKY.rows - 1)) ** 1.5 * Math.PI) / 2;

export type SkyParams = {
  /** Height of the sun, in radians. */
  sun: number;
  /** How much air there is: 1 on Earth, 0 on the Moon. */
  air: number;
};
export type SkyState = {
  /** The colour of the sky: red, green and blue for each place. */
  colour: Float64Array;
  /** The colour of the sun, and the share of its light that arrives. */
  sun: number[];
  arrives: number;
};

/** The colour of the sky: sunlight that the air has scattered once, added up along each line of sight. */
export class SkySolver extends StateSolver<SkyParams, SkyState> {
  readonly dt = 1 / 60;

  protected begin(): SkyState {
    return { colour: new Float64Array(SKY.rows * SKY.columns * 3), sun: [1, 1, 1], arrives: 1 };
  }

  protected override changed(): void {
    const { s, p } = this;
    const sine = Math.sin(p.sun);
    const straightOn = p.air * airOnWay(0, sine, 60);
    s.sun = p.sun < -0.004 ? [0, 0, 0] : sunSeen((nm) => Math.exp(-airTakes(nm) * straightOn));
    let [here, all] = [0, 0];
    for (const nm of SPECTRUM) {
      const weight = sunlight(nm) * eye(nm)[1];
      here += weight * Math.exp(-airTakes(nm) * straightOn);
      all += weight;
    }
    s.arrives = p.sun < -0.004 ? 0 : here / all;
    const { rows, columns } = SKY;
    for (let row = 0; row < rows; row++) {
      const up = Math.max(0.004, Math.sin(rowHeight(row)));
      const flat = Math.sqrt(1 - up * up);
      // Where the line of sight goes, and how much air lies on it and between each point and the sun.
      const steps = 14;
      const out = -EARTH * up + Math.sqrt((EARTH * up) ** 2 + (EARTH + TOP) ** 2 - EARTH ** 2);
      for (let column = 0; column <= columns / 2; column++) {
        const around = (2 * Math.PI * column) / columns;
        const cosine = up * sine + flat * Math.cos(around) * Math.cos(p.sun);
        const sums = new Float64Array(SPECTRUM.length);
        let before = 0;
        for (let i = 0; i < steps && p.air > 0; i++) {
          const [from, to] = [(i / steps) ** 2 * out, ((i + 1) / steps) ** 2 * out];
          const d = (from + to) / 2;
          const r = Math.sqrt(EARTH ** 2 + d * d + 2 * EARTH * d * up);
          const [x, y] = [d * flat * Math.cos(around), EARTH + d * up];
          const sunUp = (x * Math.cos(p.sun) + y * sine) / r;
          const dense = (p.air * Math.exp(-(r - EARTH) / THIN) * (to - from)) / THIN;
          const toSun = p.air * airOnWay(r - EARTH, sunUp, 8);
          const way = before + dense / 2 + toSun;
          before += dense;
          if (way === Infinity) continue;
          for (const [n, nm] of SPECTRUM.entries())
            sums[n] = (sums[n] as number) + airTakes(nm) * dense * Math.exp(-airTakes(nm) * way);
        }
        const side = 0.75 * (1 + cosine * cosine);
        const rgb = sunSeen((nm) => (sums[(nm - 400) / 20] as number) * side);
        s.colour.set(rgb, (row * columns + column) * 3);
        s.colour.set(rgb, (row * columns + ((columns - column) % columns)) * 3);
      }
    }
  }
  step(): void {}
}
