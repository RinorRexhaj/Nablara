import { StateSolver } from '../state.ts';

const LIGHT = 299_792_458;
/** The waves of an oven, Hz and m. */
export const OVEN_WAVES = 2.45e9;
export const OVEN_LENGTH = LIGHT / OVEN_WAVES;

export type EchoParams = {
  /** The share of each wave that the wall throws back, and the wavelength, m. */
  back: number;
  wave: number;
};
export type EchoState = {
  /** Where the waves are in their swing, in radians. */
  phase: number;
};
/** A wave that meets its own echo. */
export class EchoSolver extends StateSolver<EchoParams, EchoState> {
  readonly dt = 1 / 240;
  protected begin(): EchoState {
    return { phase: 0 };
  }
  step(): void {
    this.s.phase += 2 * Math.PI * this.dt;
  }
}
/** The wave toward the wall, and its echo, at a distance from the wall. Metal turns the wave upside down. */
export function waveAndEcho(far: number, { back, wave }: Readonly<EchoParams>, phase: number): [number, number] {
  const k = (2 * Math.PI) / wave;
  return [Math.sin(phase + k * far), -back * Math.sin(phase - k * far)];
}
/** How far both together swing at a distance from the wall. */
export function swingAt(far: number, { back, wave }: Readonly<EchoParams>): number {
  return Math.sqrt(1 + back ** 2 - 2 * back * Math.cos((4 * Math.PI * far) / wave));
}

/** The plate: cells on each side, its half width, m, and how thick the food is, m. */
export const PLATE = { cells: 44, half: 0.135, food: 0.12, thick: 0.02 };
const BOX = 0.33;
/** Food is mostly water: J/(kg K), kg/m³, and how fast heat spreads in it, m²/s. */
const HOLDS = 3600;
const DENSE = 1000;
const SPREADS = 1.4e-7;
/** One turn of the plate takes this long, s. */
export const PLATE_TURN = 10;
const START_HEAT = 20;

/** The three standing waves of this oven: half waves across and deep, and how strong each is. */
const WAVES = [
  [4, 3, 1],
  [3, 4, 0.75],
  [5, 1, 0.6],
] as const;
/** How strong the waves are at a place in the oven, m from its middle. Where they always cancel, it is 0. */
export function ovenWaves(x: number, z: number): number {
  let sum = 0;
  for (const [across, deep, much] of WAVES)
    sum += much * Math.sin(across * Math.PI * (x / BOX + 0.5)) * Math.sin(deep * Math.PI * (z / BOX + 0.5));
  return sum ** 2;
}

export type OvenParams = {
  /** 1 while the plate turns. */
  turning: number;
  /** Power that goes into the food, W. */
  power: number;
};
export type OvenState = {
  /** Temperature of each spot of the food, °C. */
  heat: Float64Array;
  /** How far the plate has turned, in radians. */
  turn: number;
  time: number;
  hottest: number;
  coldest: number;
  mean: number;
};
export const cellAt = (i: number): number => ((i + 0.5) / PLATE.cells - 0.5) * 2 * PLATE.half;
/** The cells with food in them. */
const FOOD: readonly number[] = Array.from({ length: PLATE.cells ** 2 }, (_, k) => k).filter(
  (k) => Math.hypot(cellAt(k % PLATE.cells), cellAt(Math.floor(k / PLATE.cells))) < PLATE.food,
);

/** Food in a microwave oven. Each spot gets heat where the waves are strong, and passes some on to its neighbours. */
export class OvenSolver extends StateSolver<OvenParams, OvenState> {
  readonly dt = 0.25;
  private readonly gets = new Float64Array(PLATE.cells ** 2);

  protected begin(): OvenState {
    const heat = new Float64Array(PLATE.cells ** 2).fill(START_HEAT);
    return { heat, turn: 0, time: 0, hottest: START_HEAT, coldest: START_HEAT, mean: START_HEAT };
  }

  step(): void {
    const { s, p, dt, gets } = this;
    const n = PLATE.cells;
    s.time += dt;
    if (p.turning) s.turn += (2 * Math.PI * dt) / PLATE_TURN;
    const [cos, sin] = [Math.cos(s.turn), Math.sin(s.turn)];
    let all = 0;
    for (const k of FOOD) {
      const [x, z] = [cellAt(k % n), cellAt(Math.floor(k / n))];
      const here = ovenWaves(x * cos - z * sin, x * sin + z * cos);
      gets[k] = here;
      all += here;
    }
    // Warmth of one cell: J for each degree.
    const cell = ((2 * PLATE.half) / n) ** 2 * PLATE.thick * DENSE * HOLDS;
    const each = (p.power * dt) / all / cell;
    const spread = (SPREADS * dt) / ((2 * PLATE.half) / n) ** 2;
    const before = s.heat.slice();
    let [hot, cold, sum] = [-Infinity, Infinity, 0];
    for (const k of FOOD) {
      const here = before[k] as number;
      let flow = 0;
      for (const next of [k - 1, k + 1, k - n, k + n])
        if (Math.hypot(cellAt(next % n), cellAt(Math.floor(next / n))) < PLATE.food)
          flow += (before[next] as number) - here;
      // Water can't get hotter than 100 °C. What comes on top of that leaves as steam.
      const now = Math.min(100, here + spread * flow + each * (gets[k] as number));
      s.heat[k] = now;
      sum += now;
      hot = Math.max(hot, now);
      cold = Math.min(cold, now);
    }
    s.hottest = hot;
    s.coldest = cold;
    s.mean = sum / FOOD.length;
  }

  /** Heat in the food above the start, J. */
  stored(): number {
    const cell = ((2 * PLATE.half) / PLATE.cells) ** 2 * PLATE.thick * DENSE * HOLDS;
    return FOOD.reduce((sum, k) => sum + ((this.s.heat[k] as number) - START_HEAT) * cell, 0);
  }
}

export type AntennaParams = {
  /** How far the antenna leans over toward the phone, in radians, and how far away the phone is, m. */
  lean: number;
  away: number;
};
export type AntennaState = {
  phase: number;
  /** What the phone gets, against an upright antenna one metre away. */
  gets: number;
};
/** The power that a short antenna sends in a direction, against its best one. `cosine` is to its axis: nothing goes off its ends. */
export const sentTo = (cosine: number): number => 1 - cosine * cosine;
/** An antenna and a phone beside it. */
export class AntennaSolver extends StateSolver<AntennaParams, AntennaState> {
  readonly dt = 1 / 240;
  protected begin(): AntennaState {
    return { phase: 0, gets: 0 };
  }
  protected override changed(): void {
    this.s.gets = sentTo(Math.sin(this.p.lean)) / this.p.away ** 2;
  }
  step(): void {
    this.s.phase += 2 * Math.PI * this.dt;
  }
}

/** The flat: half its width and depth, m, the walls, each from one corner to the other, and its rooms. */
export const FLAT = { x: 6, z: 4.5 };
export type Wall = readonly [fromX: number, fromZ: number, toX: number, toZ: number];
/** Inner walls, with gaps for the doors. */
export const WALLS: readonly Wall[] = [
  [-6, 0.5, -3.4, 0.5],
  [-2.5, 0.5, 1.2, 0.5],
  [2.1, 0.5, 6, 0.5],
  [-2, -4.5, -2, -1.4],
  [-2, -0.5, -2, 0.5],
  [2.5, -4.5, 2.5, -1.4],
  [2.5, -0.5, 2.5, 0.5],
  [0.4, 0.5, 0.4, 1.4],
  [0.4, 2.3, 0.4, 4.5],
];
export const ROOMS: readonly { name: string; from: readonly [number, number]; to: readonly [number, number] }[] = [
  { name: 'Bedroom', from: [-6, -4.5], to: [-2, 0.5] },
  { name: 'Bathroom', from: [-2, -4.5], to: [2.5, 0.5] },
  { name: 'Study', from: [2.5, -4.5], to: [6, 0.5] },
  { name: 'Living room', from: [-6, 0.5], to: [0.4, 4.5] },
  { name: 'Kitchen', from: [0.4, 0.5], to: [6, 4.5] },
];
/** What one wall takes away, in decibels: plasterboard, brick and concrete with steel in it. */
export const TAKES = [3, 8, 15] as const;
/** Power of a router, dBm, what is left of it 1 m away, and what a phone needs for a video. */
const SENDS = 20;
const FIRST = 20 * Math.log10((4 * Math.PI * 2.44e9) / LIGHT);
export const ENOUGH = -67;
/** The router stands this much higher or lower than the phone, m. */
const ABOVE = 0.6;
export const MAP = { columns: 60, rows: 45 };

/** Do two lines cross? Each is given by its ends. */
function crosses(ax: number, az: number, bx: number, bz: number, [cx, cz, dx, dz]: Wall): boolean {
  const side = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) =>
    Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px));
  return (
    side(ax, az, bx, bz, cx, cz) !== side(ax, az, bx, bz, dx, dz) &&
    side(cx, cz, dx, dz, ax, az) !== side(cx, cz, dx, dz, bx, bz)
  );
}
export type HomeParams = {
  /** Where the router stands, m from the middle, and what the walls are made of: 0, 1 or 2. */
  x: number;
  z: number;
  walls: number;
};
/** How strong the signal is at a place, dBm: it spreads out, and each wall on the straight way takes some. */
export function signalAt(x: number, z: number, p: Readonly<HomeParams>): number {
  const crossed = WALLS.reduce((sum, wall) => sum + (crosses(p.x, p.z, x, z, wall) ? 1 : 0), 0);
  const far = Math.hypot(x - p.x, z - p.z, ABOVE);
  return SENDS - FIRST - 20 * Math.log10(far) - crossed * (TAKES[p.walls] ?? 0);
}
export type HomeState = {
  signal: Float64Array;
  /** The share of each room where it is enough. */
  rooms: number[];
  weakest: number;
};
/** The signal everywhere in a flat. */
export class HomeSolver extends StateSolver<HomeParams, HomeState> {
  readonly dt = 1 / 60;
  protected begin(): HomeState {
    return { signal: new Float64Array(MAP.columns * MAP.rows), rooms: ROOMS.map(() => 0), weakest: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    const good = ROOMS.map(() => 0);
    const all = ROOMS.map(() => 0);
    s.weakest = Infinity;
    for (let j = 0; j < MAP.rows; j++)
      for (let i = 0; i < MAP.columns; i++) {
        const [x, z] = [((i + 0.5) / MAP.columns - 0.5) * 2 * FLAT.x, ((j + 0.5) / MAP.rows - 0.5) * 2 * FLAT.z];
        const here = signalAt(x, z, p);
        s.signal[j * MAP.columns + i] = here;
        s.weakest = Math.min(s.weakest, here);
        const room = ROOMS.findIndex(({ from, to }) => x > from[0] && x < to[0] && z > from[1] && z < to[1]);
        if (room < 0) continue;
        all[room] = (all[room] as number) + 1;
        if (here >= ENOUGH) good[room] = (good[room] as number) + 1;
      }
    s.rooms = good.map((n, i) => n / (all[i] as number));
  }
  step(): void {}
}
