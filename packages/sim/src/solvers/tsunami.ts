import { StateSolver } from '../state.ts';

export const G = 9.81;
/** Speed of a wave that is much longer than the water is deep. */
export const speedAt = (depth: number): number => Math.sqrt(G * Math.max(0, depth));

/** A cut through the sea. `water` is how much water stands in each cell, `flow` how much moves to the right, m²/s. */
export interface Sea {
  water: Float64Array;
  flow: Float64Array;
}
const DRY = 1e-3;
/** The slope inside a cell, from the steps to both neighbours. It is gentle at crests, so that no new ones appear. */
const small = (a: number, b: number): number =>
  a * b <= 0 ? 0 : Math.sign(a) * Math.min(2 * Math.abs(a), 2 * Math.abs(b), Math.abs(a + b) / 2);

/**
 * Room to work in, for one length of channel. `h`, `level` and `u` hold two values for each cell: at its left and right edge.
 * `v` holds how fast the water runs in each cell.
 */
class Room {
  readonly n: number;
  readonly h: Float64Array;
  readonly level: Float64Array;
  readonly u: Float64Array;
  readonly v: Float64Array;
  readonly water: Float64Array;
  readonly flow: Float64Array;
  constructor(n: number) {
    this.n = n;
    const list = () => new Float64Array(2 * n);
    [this.h, this.level, this.u, this.water, this.flow] = [list(), list(), list(), list(), list()];
    this.v = new Float64Array(n);
  }
}

/**
 * Changes of water and flow, from what passes between neighbours: the equations of shallow water with a sea floor of any
 * shape. Water at rest stays at rest, none gets lost, and beaches can fall dry (method of Audusse and others, 2004).
 * At both ends, waves run out of the picture. `from` is 0 or `n`: where in the room the results go.
 *
 * After a delay, many steps run in one frame. So this loop makes no lists on its way, which slows some browsers down.
 */
function changes(
  water: Float64Array,
  flow: Float64Array,
  floor: Float64Array,
  size: number,
  room: Room,
  from: number,
): void {
  const { n, h, level, u, v: speed } = room;
  for (let i = 0; i < n; i++) {
    const here = water[i] as number;
    speed[i] = here > DRY ? (flow[i] as number) / here : 0;
  }
  for (let i = 0; i < n; i++) {
    const here = water[i] as number;
    const bed = floor[i] as number;
    const v = speed[i] as number;
    const left = i > 0 ? i - 1 : 0;
    const right = i + 1 < n ? i + 1 : n - 1;
    const before = water[left] as number;
    const after = water[right] as number;
    // Close to the beach, each cell is flat.
    const smooth = here > 0.5 && before > 0.5 && after > 0.5;
    const top = here + bed;
    const dh = smooth ? small(here - before, after - here) / 2 : 0;
    const dl = smooth ? small(top - before - (floor[left] as number), after + (floor[right] as number) - top) / 2 : 0;
    const du = smooth ? small(v - (speed[left] as number), (speed[right] as number) - v) / 2 : 0;
    const k = 2 * i;
    h[k] = here - dh;
    h[k + 1] = here + dh;
    level[k] = top - dl;
    level[k + 1] = top + dl;
    u[k] = v - du;
    u[k + 1] = v + du;
    // The slope of the floor inside the cell pushes too.
    room.water[from + i] = 0;
    room.flow[from + i] = (G * here * (2 * dh - 2 * dl)) / size;
  }
  for (let i = -1; i < n; i++) {
    const a = i < 0 ? 0 : 2 * i + 1;
    const b = i + 1 < n ? 2 * i + 2 : 2 * n - 1;
    const ah = h[a] as number;
    const bh = h[b] as number;
    const al = level[a] as number;
    const bl = level[b] as number;
    const au = u[a] as number;
    const bu = u[b] as number;
    const top = Math.max(al - ah, bl - bh);
    const ha = Math.max(0, al - top);
    const hb = Math.max(0, bl - top);
    const ca = Math.sqrt(G * ha);
    const cb = Math.sqrt(G * hb);
    const slowest = Math.min(au - ca, bu - cb, 0);
    const fastest = Math.max(au + ca, bu + cb, 0);
    const width = fastest - slowest;
    let mass = 0;
    let push = 0;
    if (width > 1e-9) {
      const qa = ha * au;
      const qb = hb * bu;
      const pa = qa * au + (G * ha * ha) / 2;
      const pb = qb * bu + (G * hb * hb) / 2;
      mass = (fastest * qa - slowest * qb + slowest * fastest * (hb - ha)) / width;
      push = (fastest * pa - slowest * pb + slowest * fastest * (qb - qa)) / width;
    }
    if (i >= 0) {
      const k = from + i;
      room.water[k] = (room.water[k] as number) - mass / size;
      room.flow[k] = (room.flow[k] as number) - (push + (G * (ah * ah - ha * ha)) / 2) / size;
    }
    if (i + 1 < n) {
      const k = from + i + 1;
      room.water[k] = (room.water[k] as number) + mass / size;
      room.flow[k] = (room.flow[k] as number) + (push + (G * (bh * bh - hb * hb)) / 2) / size;
    }
  }
}
const makeSea = (n: number): Sea => ({ water: new Float64Array(n), flow: new Float64Array(n) });
const rooms = new Map<number, { room: Room; half: Sea }>();
/** Moves the sea on by `dt`, in two halves (Heun). `rough` is the drag of the floor, which counts in shallow water. */
export function moveSea(sea: Sea, floor: Float64Array, size: number, dt: number, rough = 0): void {
  const { water, flow } = sea;
  const n = water.length;
  const { room, half } = rooms.get(n) ?? { room: new Room(n), half: makeSea(n) };
  rooms.set(n, { room, half });
  changes(water, flow, floor, size, room, 0);
  for (let i = 0; i < n; i++) {
    half.water[i] = Math.max(0, (water[i] as number) + dt * (room.water[i] as number));
    half.flow[i] = (flow[i] as number) + dt * (room.flow[i] as number);
  }
  changes(half.water, half.flow, floor, size, room, n);
  for (let i = 0; i < n; i++) {
    const h = Math.max(
      0,
      (water[i] as number) + (dt / 2) * ((room.water[i] as number) + (room.water[n + i] as number)),
    );
    const q = (flow[i] as number) + (dt / 2) * ((room.flow[i] as number) + (room.flow[n + i] as number));
    water[i] = h;
    flow[i] = h > DRY ? q / (1 + (rough * dt * Math.abs(q)) / (h * h)) : 0;
  }
}

/** What both parts keep: the sea, and what the wave does. */
export interface WaveState {
  time: number;
  water: Float64Array;
  flow: Float64Array;
  /** Where the crest is that runs to the right, m, how high it is, and how fast such a wave goes there, m/s. */
  crest: number;
  high: number;
  speed: number;
}
/** Smooth steps from one depth to the next. `x` counts in metres, and heights above the calm sea are positive. */
const floorOf = (n: number, size: number, points: readonly (readonly [x: number, height: number])[]): Float64Array =>
  Float64Array.from({ length: n }, (_, i) => {
    const x = (i + 0.5) * size;
    const k = points.findIndex(([at]) => at > x);
    const [a, b] = [points[k < 0 ? points.length - 1 : Math.max(0, k - 1)], points[k < 0 ? points.length - 1 : k]];
    if (!a || !b || a === b) return a?.[1] ?? 0;
    const share = (x - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * share * share * (3 - 2 * share);
  });
/** Lets the floor rise under calm water. The water above rises with it. */
function raised(
  floor: Float64Array,
  size: number,
  humps: readonly (readonly [x: number, wide: number, high: number])[],
): Sea {
  const sea = makeSea(floor.length);
  for (let i = 0; i < floor.length; i++) {
    const lift = humps.reduce(
      (sum, [x, wide, high]) => sum + high * Math.exp(-((((i + 0.5) * size - x) / wide) ** 2)),
      0,
    );
    sea.water[i] = Math.max(0, -(floor[i] as number) + (-(floor[i] as number) > 0 ? lift : 0));
  }
  return sea;
}

export type ShelfParams = {
  /** Depth of the open sea and of the shelf before the coast, m. */
  deep: number;
  shelf: number;
};
export interface ShelfState extends WaveState {
  /** The crest's height while it is out at sea, and the highest on the shelf. */
  out: number;
  most: number;
  /** How high the ship is now, m, and the highest it has been. */
  ship: number;
  lifted: number;
}
export const SHELF = { cells: 860, size: 500, quake: 60e3, ship: 150e3, slope: 175e3, edge: 335e3, beach: 372e3 };
/** A quake lifts the open sea by two metres. The wave runs over a ship, and then up a shelf to the coast. */
export class ShelfSolver extends StateSolver<ShelfParams, ShelfState> {
  readonly dt = 1.25;
  floor: Float64Array = new Float64Array(0);

  static floorFor({ deep, shelf }: ShelfParams): Float64Array {
    const { cells, size, slope, edge, beach } = SHELF;
    // Down the slope, the depth falls by the same share on every kilometre.
    return Float64Array.from({ length: cells }, (_, i) => {
      const x = (i + 0.5) * size;
      const share = Math.min(1, Math.max(0, (x - slope) / (edge - slope)));
      if (x < beach) return -deep * (shelf / deep) ** share;
      return Math.min(60, -shelf + ((x - beach) * (shelf + 25)) / 18e3);
    });
  }
  protected override prepare(): void {
    this.floor = ShelfSolver.floorFor(this.p);
  }
  protected begin(): ShelfState {
    const sea = raised(this.floor, SHELF.size, [[SHELF.quake, 26e3, 2]]);
    return { time: 0, ...sea, crest: SHELF.quake, high: 2, speed: 0, out: 0, most: 0, ship: 0, lifted: 0 };
  }
  step(): void {
    const { s, floor } = this;
    moveSea(s, floor, SHELF.size, this.dt, 0.0025);
    s.time += this.dt;
    const level = (i: number) => (s.water[i] as number) + (floor[i] as number);
    // The crest runs on only.
    let best = Math.max(0, Math.round(s.crest / SHELF.size - 0.5) - 1);
    for (let i = best; i < best + 50 && i < SHELF.cells && (s.water[i] as number) > 0.3; i++)
      if (level(i) > level(best)) best = i;
    s.crest = Math.max(s.crest, (best + 0.5) * SHELF.size);
    s.high = Math.max(0, level(best));
    s.speed = speedAt(s.water[best] as number);
    const calm = -(floor[best] as number);
    if (s.crest > SHELF.ship - 20e3 && s.crest < SHELF.ship + 20e3) s.out = Math.max(s.out, s.high);
    if (calm > 0.9 * this.p.shelf && calm < 1.1 * this.p.shelf) s.most = Math.max(s.most, s.high);
    s.ship = level(Math.floor(SHELF.ship / SHELF.size));
    s.lifted = Math.max(s.lifted, s.ship);
  }
}

export type CaptainParams = {
  /** Minutes after the quake when the ship leaves the harbour. */
  leave: number;
  /** Its speed, m/s. */
  speed: number;
};
export interface CaptainState extends WaveState {
  /** Where the ship is, m from the harbour, how high the sea lifts it now, and how fast it climbed at most, m/s. */
  ship: number;
  lift: number;
  /** Depth of the calm sea where the ship met the crest, and how high the crest was there. 0 before. */
  met: number;
  height: number;
  /** The highest water at the harbour. */
  harbour: number;
}
export const JAPAN = { cells: 420, size: 500, harbour: 205e3 };
/** Off north-east Japan: the trench on the left, and the coast of Sanriku on the right. */
const COAST = floorOf(JAPAN.cells, JAPAN.size, [
  [0, -7200],
  [60e3, -3200],
  [130e3, -1200],
  [180e3, -260],
  [198e3, -90],
  [205.5e3, -14],
  [207e3, 6],
  [210e3, 60],
]);
export const coast = (): Float64Array => COAST;
/** After the quake of March 2011, a ship leaves the harbour and sails out toward the wave. */
export class CaptainSolver extends StateSolver<CaptainParams, CaptainState> {
  readonly dt = 1.2;
  protected begin(): CaptainState {
    // A wide lift, and a narrow, high one close to the trench.
    const sea = raised(COAST, JAPAN.size, [
      [95e3, 38e3, 4.2],
      [62e3, 11e3, 5.5],
    ]);
    return {
      time: 0,
      ...sea,
      crest: 95e3,
      high: 5,
      speed: 0,
      ship: JAPAN.harbour,
      lift: 0,
      met: 0,
      height: 0,
      harbour: 0,
    };
  }
  step(): void {
    const { s, p, dt } = this;
    moveSea(s, COAST, JAPAN.size, dt, 0.0025);
    s.time += dt;
    if (s.time > p.leave * 60) s.ship = Math.max(30e3, s.ship - p.speed * dt);
    const level = (i: number) => (s.water[i] as number) + (COAST[i] as number);
    const cell = (x: number) => Math.min(JAPAN.cells - 1, Math.max(0, Math.floor(x / JAPAN.size)));
    let best = cell(s.crest);
    for (let i = best; i < best + 40 && i < JAPAN.cells && (s.water[i] as number) > 0.3; i++)
      if (level(i) > level(best)) best = i;
    s.crest = Math.max(s.crest, (best + 0.5) * JAPAN.size);
    s.high = Math.max(0, level(best));
    s.speed = speedAt(s.water[best] as number);
    s.lift = level(cell(s.ship));
    if (!s.met && s.crest >= s.ship) {
      s.met = -(COAST[cell(s.ship)] as number);
      s.height = Math.max(s.high, s.lift);
    }
    s.harbour = Math.max(s.harbour, level(cell(JAPAN.harbour)));
  }
}
