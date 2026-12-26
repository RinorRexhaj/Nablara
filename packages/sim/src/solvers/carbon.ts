import { StateSolver } from '../state.ts';

/** One layer of atoms to the next, and one place where it fits to the next, m. */
export const KINDS = [
  // Graphite: strong sheets that hardly hold on to each other (C44 = 5.0 GPa).
  { stiff: 5e9, apart: 3.35e-10, step: 2.46e-10, bond: 1.42e-10, bonds: 3 },
  // Diamond: each layer is bonded to the next one. From its measured constants, (C11 − C12 + C44) / 3 = 510 GPa.
  { stiff: 510e9, apart: 2.06e-10, step: 2.52e-10, bond: 1.54e-10, bonds: 4 },
] as const;
export const LAYERS = 6;
/** Mass of a layer for each square metre, kg. */
const HEAVY = 7.6e-7;

/** The strongest push sideways that layers can take before they jump to the next place, Pa (Frenkel's rule). */
export const gives = (kind: number): number => {
  const { stiff, step, apart } = KINDS[kind] ?? KINDS[0];
  return (stiff * step) / (2 * Math.PI * apart);
};

export type StackParams = {
  /** 0 is graphite and 1 is diamond. */
  kind: number;
  /** The push sideways on the top layer, Pa. */
  push: number;
};
export type StackState = {
  time: number;
  /** How far each layer has moved, m, and its speed, m/s. The lowest one is held. */
  moved: number[];
  speed: number[];
};
/** Layers of atoms, one on top of the other. Each one sits in the hollows of the one below. */
export class StackSolver extends StateSolver<StackParams, StackState> {
  readonly dt = 2e-15;
  protected begin(): StackState {
    return { time: 0, moved: new Array<number>(LAYERS).fill(0), speed: new Array<number>(LAYERS).fill(0) };
  }
  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    const { step } = KINDS[p.kind] ?? KINDS[0];
    const most = gives(p.kind);
    const hold = (i: number) => most * Math.sin((2 * Math.PI * ((s.moved[i] ?? 0) - (s.moved[i - 1] ?? 0))) / step);
    const pulls: number[] = [0];
    for (let i = 1; i < LAYERS; i++) pulls.push((i + 1 < LAYERS ? hold(i + 1) : p.push) - hold(i));
    // The shaking dies out within about one swing and leaves heat, so no layer jumps by momentum alone.
    const calm = Math.exp(-1.2 * Math.sqrt((2 * Math.PI * most) / (step * HEAVY)) * dt);
    for (let i = 1; i < LAYERS; i++) {
      s.speed[i] = ((s.speed[i] as number) + ((pulls[i] as number) / HEAVY) * dt) * calm;
      s.moved[i] = (s.moved[i] as number) + (s.speed[i] as number) * dt;
    }
  }
}

/** One layer of carbon atoms swallows this share of the light that goes through it: π times the fine-structure constant. */
export const SWALLOWS = Math.PI / 137.036;
export const THICK = 3.35e-10;
/** The sheet of paper: cells, and the size of one, m. */
export const SHEET = { columns: 200, rows: 96, cell: 1.25e-4 };
const TIP = 4.2e-4;
/** Pushed this hard, N, the tip touches the paper everywhere. */
const FULL = 2.5;
const FAST = 0.022;
/** The line that the pencil draws: it goes to and fro this often, and this far, m. */
const TURNS = 7;
const WIDE = 0.0215;
const DEEP = 0.0036;
/** Where the pencil is after a share of its way, m from the middle of the sheet. */
export function scribble(share: number): [x: number, z: number] {
  return [(share - 0.5) * WIDE, DEEP * Math.sin(2 * Math.PI * TURNS * share)];
}
/** How high the paper's fibres stand at a cell, from 0 to 1. The same sheet each time. */
export function fibre(i: number, j: number): number {
  const wave = (x: number, z: number) => 0.5 + 0.5 * Math.sin(x) * Math.sin(z);
  const [a, b] = [0.82 * i + 0.37 * j, 0.71 * j - 0.44 * i];
  const spot = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return 0.42 * wave(a, b) + 0.26 * wave(a * 2.3 + 1, b * 1.9) + 0.32 * (spot - Math.floor(spot));
}
/** All heights in order, to know how much of the paper stands above a height. */
const HEIGHTS = Float64Array.from({ length: SHEET.columns * SHEET.rows }, (_, k) =>
  fibre(k % SHEET.columns, Math.floor(k / SHEET.columns)),
).sort();

export type PencilParams = {
  /** Share of graphite in the lead. The rest is clay. */
  graphite: number;
  /** How hard it is pressed, N. */
  press: number;
};
export type PencilState = {
  time: number;
  /** Share of the line that is drawn. */
  share: number;
  /** Layers of atoms on each cell of the paper. */
  layers: Float64Array;
  /** Layers that the tip has lost, summed over cells. */
  lost: number;
  /** Of the cells that the tip went over: how many, their mean layers where it touched, and light they swallow. */
  passed: number;
  thick: number;
  dark: number;
};
/** Layers that a lead leaves on a spot that it touches. Clay holds the graphite back. */
export const leaves = (graphite: number): number => 25 * Math.exp((graphite - 0.68) * 6.2);
/** The share of light that comes back from paper under so many layers. It goes through them twice. */
export const comesBack = (layers: number): number => (1 - SWALLOWS) ** (2 * layers);

/** A pencil on paper. Where the tip touches the fibres, layers of graphite rub off and stay. */
export class PencilSolver extends StateSolver<PencilParams, PencilState> {
  readonly dt = 1 / 240;
  protected begin(): PencilState {
    const layers = new Float64Array(SHEET.columns * SHEET.rows).fill(-1);
    return { time: 0, share: 0, layers, lost: 0, passed: 0, thick: 0, dark: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    if (s.share >= 1) return;
    const [fromX, fromZ] = scribble(s.share);
    const steep = Math.hypot(WIDE, 2 * Math.PI * TURNS * DEEP * Math.cos(2 * Math.PI * TURNS * s.share));
    s.share = Math.min(1, s.share + (FAST * dt) / steep);
    const [x, z] = scribble(s.share);
    const way = Math.hypot(x - fromX, z - fromZ);
    // The tip sinks in until enough fibres carry it. Only the high ones touch, unless it is pressed hard.
    const touch = Math.min(1, p.press / FULL);
    const above = HEIGHTS[Math.floor((1 - touch) * (HEIGHTS.length - 1))] as number;
    const each = leaves(p.graphite) * Math.max(1, p.press / FULL) * (way / (1.6 * TIP));
    const { columns, rows, cell } = SHEET;
    const reach = Math.ceil(TIP / cell);
    const [ci, cj] = [Math.floor(x / cell + columns / 2), Math.floor(z / cell + rows / 2)];
    for (let j = cj - reach; j <= cj + reach; j++)
      for (let i = ci - reach; i <= ci + reach; i++) {
        if (i < 0 || j < 0 || i >= columns || j >= rows) continue;
        if (Math.hypot((i + 0.5 - columns / 2) * cell - x, (j + 0.5 - rows / 2) * cell - z) > TIP) continue;
        const k = j * columns + i;
        const had = s.layers[k] as number;
        // −1 stands for paper that the tip has never been over.
        const now = Math.max(0, had) + (fibre(i, j) >= above ? each : 0);
        s.lost += now - Math.max(0, had);
        s.layers[k] = now;
      }
    this.sum();
  }

  private sum(): void {
    const { s } = this;
    let [passed, touched, all, back] = [0, 0, 0, 0];
    for (const v of s.layers) {
      if (v < 0) continue;
      passed++;
      back += comesBack(v);
      if (v > 0) touched++;
      all += v;
    }
    s.passed = passed;
    s.thick = touched ? all / touched : 0;
    s.dark = passed ? 1 - back / passed : 0;
  }
}
