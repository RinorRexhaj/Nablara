import type { Vec3 } from '../solver.ts';
import { StateSolver } from '../state.ts';

/** Coulomb's constant, N m²/C². */
const K = 8.988e9;
/** The hollow ball, m, and how many of its free electrons are followed. */
export const SHELL = 0.1;
export const ELECTRONS = 520;
/** The charge that they carry together, C. */
const FREE = 6e-6;

export type ShellParams = {
  /** Charge of the ball outside, C, and how far its middle is from the middle of the shell, m. */
  charge: number;
  away: number;
  /** 1 when the shell is made of metal, 0 for plastic. */
  metal: number;
};
export type ShellState = {
  /** Where each electron sits, as a unit vector: x, y, z, x, y, z. */
  at: Float64Array;
  /** The field in the middle of the shell, V/m, and what it would be there without the shell. */
  inside: number;
  without: number;
  /** How fast the electrons still move: 0 when all have come to rest. */
  busy: number;
};

/**
 * A hollow ball next to a charge. In metal, electrons run along the skin as long as anything pushes them. When they have come
 * to rest, nothing pushes inside any more. The charge that they leave behind is spread evenly, and pushes only from outside.
 */
export class ShellSolver extends StateSolver<ShellParams, ShellState> {
  readonly dt = 1 / 60;
  private readonly push = new Float64Array(ELECTRONS * 3);

  protected begin(p: ShellParams): ShellState {
    // Spread evenly, along a spiral.
    const at = new Float64Array(ELECTRONS * 3);
    for (let i = 0; i < ELECTRONS; i++) {
      const y = 1 - (2 * (i + 0.5)) / ELECTRONS;
      const around = i * Math.PI * (3 - Math.sqrt(5));
      const out = Math.sqrt(1 - y * y);
      at.set([out * Math.cos(around), y, out * Math.sin(around)], i * 3);
    }
    const without = (K * Math.abs(p.charge)) / p.away ** 2;
    return { at, inside: without, without, busy: 0 };
  }

  protected override changed(): void {
    this.s.without = (K * Math.abs(this.p.charge)) / this.p.away ** 2;
    this.s.inside = Math.hypot(...this.field([0, 0, 0]));
  }

  /** The field at a place, V/m, for places given in radii of the shell. */
  field(place: Readonly<Vec3>): Vec3 {
    return shellField(place, this.p, this.s);
  }

  step(): void {
    const { s, p } = this;
    const { at } = s;
    if (p.metal) {
      const push = this.push.fill(0);
      const each = FREE / ELECTRONS;
      const far = p.away / SHELL;
      for (let i = 0; i < at.length; i += 3) {
        const [x, y, z] = [at[i] as number, at[i + 1] as number, at[i + 2] as number];
        let [u, v, w] = [0, 0, 0];
        for (let j = 0; j < i; j += 3) {
          const dx = x - (at[j] as number);
          const dy = y - (at[j + 1] as number);
          const dz = z - (at[j + 2] as number);
          const square = dx * dx + dy * dy + dz * dz + 1e-4;
          const pull = each / (square * Math.sqrt(square));
          u += pull * dx;
          v += pull * dy;
          w += pull * dz;
          push[j] = (push[j] as number) - pull * dx;
          push[j + 1] = (push[j + 1] as number) - pull * dy;
          push[j + 2] = (push[j + 2] as number) - pull * dz;
        }
        const dx = x - far;
        const pull = -p.charge / (dx * dx + y * y + z * z) ** 1.5;
        push[i] = (push[i] as number) + u + pull * dx;
        push[i + 1] = (push[i + 1] as number) + v + pull * y;
        push[i + 2] = (push[i + 2] as number) + w + pull * z;
      }
      s.busy = 0;
      for (let i = 0; i < ELECTRONS; i++) {
        const [x, y, z] = [at[i * 3] as number, at[i * 3 + 1] as number, at[i * 3 + 2] as number];
        const [u, v, w] = [push[i * 3] as number, push[i * 3 + 1] as number, push[i * 3 + 2] as number];
        // They can't leave the skin, so only the push along it counts.
        const out = u * x + v * y + w * z;
        const go: Vec3 = [(u - out * x) * PACE, (v - out * y) * PACE, (w - out * z) * PACE];
        const size = Math.hypot(...go);
        const most = Math.min(1, 0.05 / (size || 1));
        const [a, b, c] = [x + go[0] * most, y + go[1] * most, z + go[2] * most];
        const r = Math.hypot(a, b, c);
        at[i * 3] = a / r;
        at[i * 3 + 1] = b / r;
        at[i * 3 + 2] = c / r;
        s.busy = Math.max(s.busy, Math.min(size, 0.05) / this.dt);
      }
    }
    s.inside = Math.hypot(...this.field([0, 0, 0]));
  }
}
/** The field at a place, V/m, for places given in radii of the shell. The charged ball is on the right. */
export function shellField(
  place: Readonly<Vec3>,
  { charge, away }: Readonly<ShellParams>,
  { at }: Readonly<ShellState>,
): Vec3 {
  const sum: Vec3 = [0, 0, 0];
  const add = (q: number, x: number, y: number, z: number) => {
    const [dx, dy, dz] = [place[0] - x, place[1] - y, place[2] - z];
    const r = Math.max(0.05, Math.hypot(dx, dy, dz));
    const push = q / r ** 3;
    sum[0] += push * dx;
    sum[1] += push * dy;
    sum[2] += push * dz;
  };
  const each = -FREE / ELECTRONS;
  for (let i = 0; i < at.length; i += 3) add(each, at[i] as number, at[i + 1] as number, at[i + 2] as number);
  add(charge, away / SHELL, 0, 0);
  // What the electrons left behind: from outside it acts as if it all sat in the middle.
  if (Math.hypot(...place) > 1) add(FREE, 0, 0, 0);
  const scale = K / SHELL ** 2;
  return [sum[0] * scale, sum[1] * scale, sum[2] * scale];
}
/** How far an electron goes in one step for each unit of push. It is only a matter of how fast you see it happen. */
const PACE = 1.5e4;

/** The storm: a grid of squares between a cloud and the ground, and the voltage between them, V. */
export const STORM = { wide: 96, high: 60, cell: 25, volts: 6e7 };
const { wide: W, high: H } = STORM;
/** The plane as squares, seen from the side. Its cabin is hollow. */
const PLANE: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 17 }, (_, i) => [i - 8, 1] as const),
  ...Array.from({ length: 17 }, (_, i) => [i - 8, -1] as const),
  ...[-9, -8, 8, 9].map((x) => [x, 0] as const),
  [-9, 1],
  [-9, 2],
  [-10, 3],
  [-9, 3],
];
const CABIN = Array.from({ length: 15 }, (_, i) => [i - 7, 0] as const);
export const planeCells = (across: number, up: number, part: 'skin' | 'cabin' = 'skin'): number[] =>
  (part === 'skin' ? PLANE : CABIN).map(([x, y]) => (up + y) * W + across + x);

export type StormParams = {
  /** Where the plane flies, in squares from the left, and its height in squares. */
  across: number;
  up: number;
  metal: number;
  /** Counts the strokes that the learner asked for. */
  strike: number;
};
export type StormState = {
  /** The voltage of each square, as a share of all: 0 is the cloud and 1 is the ground. */
  volts: Float64Array;
  /** The squares that the stroke has reached, and the one that each came from. */
  tree: number[];
  from: number[];
  /** 0 nothing yet, 1 it grows, 2 it has reached the ground, 3 it is over and the plane flies on. */
  stage: number;
  /** Light of the stroke, from 1 down to 0. */
  flash: number;
  /** 1 when it went through the plane, and 1 when it went through the cabin. */
  hit: number;
  cabin: number;
  /** The strongest field right outside the plane, and in its cabin, V/m. */
  outside: number;
  within: number;
  strokes: number;
  /** How far the plane has flown over the land, m, and how fast time runs: 1 is real time, and 0 is so slow that it hangs still. */
  flown: number;
  time: number;
};
/** So many squares the stroke gains in one second of the page. That is 100 to 400 times slower than real lightning. */
const GROWS = 80;
/** How fast the plane flies, m/s. */
export const FLIES = 150;

/** Lightning grows step by step, and most likely where the field is strongest. A metal plane has one voltage all over. */
export class StormSolver extends StateSolver<StormParams, StormState> {
  readonly dt = 1 / 60;
  private skin: number[] = [];
  private cabin: number[] = [];
  /** 0 air, 1 the stroke or the cloud, 2 the ground, 3 the plane's metal, 4 air in the cabin. */
  private kind = new Uint8Array(W * H);
  /** The part of the next square that the stroke has already grown. */
  private due = 0;

  protected begin(): StormState {
    const volts = new Float64Array(W * H);
    for (let i = 0; i < volts.length; i++) volts[i] = 1 - Math.floor(i / W) / (H - 1);
    const none = { stage: 0, flash: 0, hit: 0, cabin: 0, outside: 0, within: 0, strokes: 0, flown: 0, time: 1 };
    return { volts, tree: [], from: [], ...none };
  }

  protected override prepare(): void {
    const { across, up } = this.p;
    this.skin = planeCells(Math.round(across), Math.round(up));
    this.cabin = planeCells(Math.round(across), Math.round(up), 'cabin');
    this.mark();
  }
  protected override changed(): void {
    const { s, p } = this;
    if (p.strike > s.strokes) {
      // It starts at the lowest part of the cloud.
      const start = (H - 2) * W + Math.round(W * (0.4 + 0.2 * this.dice.next()));
      s.tree = [start];
      s.from = [start];
      s.stage = 1;
      s.flash = s.hit = s.cabin = 0;
      this.due = 0;
    }
    s.strokes = p.strike;
    this.mark();
    for (let i = 0; i < 160; i++) this.relax(i < 150);
    this.measure();
  }

  private mark(): void {
    const { kind } = this;
    kind.fill(0);
    for (let x = 0; x < W; x++) {
      kind[x] = 2;
      kind[(H - 1) * W + x] = 1;
    }
    for (const i of this.cabin) kind[i] = 4;
    if (this.p.metal) for (const i of this.skin) kind[i] = 3;
    for (const i of this.s.tree ?? []) kind[i] = 1;
    // Once the stroke touches the metal, the whole plane is part of it.
    if (this.s.hit && this.p.metal && this.s.stage < 3) for (const i of this.skin) kind[i] = 1;
  }

  /** One round of Laplace's equation: in empty air, each square has the mean voltage of its neighbours. */
  private relax(skinToo = true): void {
    const { kind, skin } = this;
    const { volts } = this.s;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const what = kind[i];
        if (what === 1) volts[i] = 0;
        else if (what === 2) volts[i] = 1;
        else if (what === 0 || what === 4) {
          const left = volts[x ? i - 1 : i + 1] as number;
          const right = volts[x < W - 1 ? i + 1 : i - 1] as number;
          const mean = (left + right + (volts[i - W] as number) + (volts[i + W] as number)) / 4;
          // Going a little too far each time gets there sooner, except in the narrow cabin.
          volts[i] = (volts[i] as number) + (what ? 1 : 1.75) * (mean - (volts[i] as number));
        }
      }
    if (!skinToo || kind[skin[0] ?? 0] !== 3) return;
    // The plane carries no charge of its own, so as much field goes in as comes out.
    let [sum, count] = [0, 0];
    for (const i of skin)
      for (const n of [i - 1, i + 1, i - W, i + W])
        if (kind[n] !== 3) {
          sum += volts[n] as number;
          count++;
        }
    for (const i of skin) volts[i] = sum / count;
  }

  private measure(): void {
    const { s, skin, cabin } = this;
    const field = (i: number) => {
      const steps = [i - 1, i + 1, i - W, i + W].map((n) => Math.abs((s.volts[n] ?? 0) - (s.volts[i] as number)));
      return (Math.max(...steps) * STORM.volts) / STORM.cell;
    };
    s.outside = Math.max(...skin.map(field));
    s.within = Math.max(...cabin.slice(1, -1).map(field));
  }

  step(): void {
    const { s } = this;
    s.flash *= Math.exp(-this.dt / 0.45);
    if (s.stage === 2 && s.flash < 0.015) {
      s.stage = 3;
      s.flash = 0;
      s.tree = [];
      s.from = [];
      this.mark();
    }
    // A stroke is down in about a sixtieth of a second. So that it can be seen, time nearly stops for it.
    const slow = s.stage === 1 || s.stage === 2;
    s.time += ((slow ? 0 : 1) - s.time) * (1 - Math.exp(-this.dt / 0.2));
    s.flown += FLIES * s.time * this.dt;
    if (s.stage === 1) {
      // Each square is one more turn of the same lightning, however fast they come.
      this.due += GROWS * this.dt;
      for (; this.due >= 1 && s.stage === 1; this.due--) {
        this.grow();
        this.follow();
      }
    } else this.follow();
  }

  /** The stroke reaches one more square. */
  private grow(): void {
    const { s, p, kind } = this;
    const inTree = new Set(s.tree);
    const metal = p.metal && s.hit ? new Set(this.skin) : null;
    // Every free square beside the stroke may be next. A stronger field makes it likelier.
    const next: number[] = [];
    const come: number[] = [];
    const odds: number[] = [];
    let all = 0;
    const look = (i: number, from: number) => {
      for (const n of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1]) {
        const x = n % W;
        if (
          Math.abs(x - (i % W)) > 1 ||
          n < 0 ||
          n >= W * (H - 1) ||
          inTree.has(n) ||
          metal?.has(n) ||
          (metal && this.cabin.includes(n))
        )
          continue;
        const chance = (s.volts[n] as number) ** 2.2 / (Math.abs(n - i) > 1 && n % W !== i % W ? 1.4 : 1);
        next.push(n);
        come.push(from);
        odds.push(chance);
        all += chance;
      }
    };
    for (const i of s.tree) look(i, i);
    if (metal) for (const i of this.skin) look(i, i);
    let pick = this.dice.next() * all;
    let n = 0;
    while (n < next.length - 1 && pick > (odds[n] as number)) pick -= odds[n++] as number;
    const cell = next[n];
    if (cell !== undefined) {
      s.tree.push(cell);
      s.from.push(come[n] as number);
      if (kind[cell] === 2) {
        s.stage = 2;
        s.flash = 1;
      } else {
        if (this.skin.includes(cell)) s.hit = 1;
        if (this.cabin.includes(cell)) s.cabin = 1;
        this.mark();
      }
    }
  }

  /** The voltage follows what the stroke has changed. */
  private follow(): void {
    // In the last rounds the plane keeps its voltage, so that the air in its cabin can follow.
    for (let i = 0; i < 14; i++) this.relax(i < 7);
    this.measure();
  }
}
