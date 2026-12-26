import { StateSolver } from '../state.ts';

const G = 9.81;

export type LoopParams = {
  /** Height of the start above the bottom of the loop, m. */
  height: number;
  /** 0 for a round loop. 1 for one that is wide at the bottom and tight at the top. */
  drop: number;
  /** Height of the loop, m. */
  loop: number;
};
export type LoopState = {
  /** How far along the track it is, m, and its speed, m/s. */
  along: number;
  speed: number;
  /** Where it is, m: x forward, y up, z to the side. */
  at: number[];
  going: number[];
  /** Which way its own "up" points. */
  up: number[];
  /** How hard the track pushes, in times its own weight. */
  feel: number;
  /** The hardest push so far, and the weakest one inside the loop. */
  most: number;
  least: number;
  /** 0 before the loop, 1 inside, 2 once it is through, 3 when it fell off, 4 when it ran back. */
  stage: number;
};

/** Points along a track, each a fixed distance from the last. */
export interface Track {
  gap: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  /** Which way it goes: 0 is level, π/2 straight up. */
  slope: Float64Array;
  /** How fast that changes, 1/m. */
  bend: Float64Array;
  /** Where the loop starts and ends. */
  from: number;
  to: number;
}

/** A hill, a level piece, a loop and a level piece. The loop leans sideways, so that its ends pass each other. */
export function layTrack({ height, drop, loop }: LoopParams): Track {
  const gap = loop / 400;
  const bends: number[] = [];
  const add = (length: number, bend: (share: number) => number) => {
    const n = Math.max(2, Math.round(length / gap));
    for (let i = 0; i < n; i++) bends.push(bend((i + 0.5) / n));
  };
  // Down a slope of 45° that begins and ends in a gentle bend.
  const angle = Math.PI / 4;
  const bow = loop * 0.8;
  const bowDrop = 2 * bow * (1 - Math.cos(angle));
  const straight = Math.max(0, (height - bowDrop) / Math.sin(angle));
  const share = Math.min(1, height / bowDrop);
  const small = Math.acos(1 - (1 - Math.cos(angle)) * share);
  add(loop * 0.15, () => 0);
  add(bow * small, () => -1 / bow);
  add(straight, () => 0);
  add(bow * small, () => 1 / bow);
  add(loop * 0.7, () => 0);
  const from = bends.length;
  // The loop turns once all the way round. Its height is set below by its size.
  const shape = (at: number) => 1 - drop + drop * (0.24 + 2.6 * Math.sin(Math.PI * at) ** 4);
  const steps = 800;
  let [turn, rise, high, sum] = [0, 0, 0, 0];
  for (let i = 0; i < steps; i++) sum += shape((i + 0.5) / steps) / steps;
  for (let i = 0; i < steps; i++) {
    turn += ((2 * Math.PI) / sum) * (shape((i + 0.5) / steps) / steps);
    rise += Math.sin(turn) / steps;
    high = Math.max(high, rise);
  }
  const length = loop / high;
  add(length, (at) => ((2 * Math.PI) / sum / length) * shape(at));
  const to = bends.length;
  add(loop * 1.6, () => 0);

  const n = bends.length + 1;
  const [x, y, z, slope, bend] = Array.from({ length: 5 }, () => new Float64Array(n)) as [
    Float64Array,
    Float64Array,
    Float64Array,
    Float64Array,
    Float64Array,
  ];
  for (let i = 0; i < n; i++) {
    const inside = Math.min(1, Math.max(0, (i - from) / (to - from)));
    z[i] = loop * 0.16 * (1 - Math.cos(Math.PI * inside));
    bend[i] = bends[Math.min(i, n - 2)] as number;
    if (!i) continue;
    slope[i] = (slope[i - 1] as number) + (bends[i - 1] as number) * gap;
    const middle = ((slope[i] as number) + (slope[i - 1] as number)) / 2;
    x[i] = (x[i - 1] as number) + Math.cos(middle) * gap;
    y[i] = (y[i - 1] as number) + Math.sin(middle) * gap;
  }
  // The bottom of the loop is at height 0, and the loop stands in the middle of the picture.
  const loopX = x.subarray(from, to);
  const [left, bottom] = [(Math.min(...loopX) + Math.max(...loopX)) / 2, y[from] as number];
  for (let i = 0; i < n; i++) {
    x[i] = (x[i] as number) - left;
    y[i] = (y[i] as number) - bottom;
  }
  return { gap, x, y, z, slope, bend, from: from * gap, to: to * gap };
}

/** Something that slides down a hill and through a loop without rubbing. The track can only push, so it can fall off. */
export class LoopSolver extends StateSolver<LoopParams, LoopState> {
  readonly dt: number;
  track!: Track;

  /** A toy needs shorter steps than a roller coaster, because everything happens sooner. */
  constructor(dt: number) {
    super();
    this.dt = dt;
  }

  protected override prepare(): void {
    this.track = layTrack(this.p);
  }

  protected begin(): LoopState {
    const s = {
      along: 0,
      speed: 0,
      at: [0, 0, 0],
      going: [0, 0, 0],
      up: [0, 1, 0],
      feel: 1,
      most: 1,
      least: 99,
      stage: 0,
    };
    // Just over the edge, or it would never start.
    s.along = this.p.loop * 0.15 + this.p.loop * 0.06;
    this.s = s;
    this.place();
    return s;
  }

  step(): void {
    const { s, dt, track } = this;
    if (s.stage === 3) {
      const [, y = 0] = s.going;
      s.going[1] = y - G * dt;
      for (const i of [0, 1, 2])
        s.at[i] = (s.at[i] as number) + ((s.going[i] as number) + (i === 1 ? (G * dt) / 2 : 0)) * dt;
      s.at[1] = Math.max(0, s.at[1] as number);
      s.feel = 0;
      return;
    }
    if (s.along >= (track.x.length - 2) * track.gap || s.stage === 4) return;
    s.speed -= (G * Math.sin(this.on('slope')) * dt) / 2;
    s.along = Math.max(0, s.along + s.speed * dt);
    s.speed -= (G * Math.sin(this.on('slope')) * dt) / 2;
    this.place();
    const inside = s.along > track.from && s.along < track.to;
    s.most = Math.max(s.most, s.feel);
    if (inside) {
      s.stage = 1;
      s.least = Math.min(s.least, s.feel);
      if (s.feel < 0) s.stage = 3;
    } else if (s.along >= track.to) s.stage = 2;
    else if (s.speed < 0) s.stage = 4;
  }

  override invariants(): Record<string, number> {
    return { energy: Math.hypot(...this.s.going) ** 2 / 2 + G * (this.s.at[1] as number) };
  }

  /** Between two points of the track. */
  private on(what: 'x' | 'y' | 'z' | 'slope' | 'bend'): number {
    const { track, s } = this;
    const list = track[what];
    const place = Math.min(list.length - 1.001, s.along / track.gap);
    const i = Math.floor(place);
    const from = list[i] as number;
    return from + ((list[i + 1] as number) - from) * (place - i);
  }

  private place(): void {
    const { s } = this;
    const [slope, bend] = [this.on('slope'), this.on('bend')];
    s.at = [this.on('x'), this.on('y'), this.on('z')];
    s.going = [s.speed * Math.cos(slope), s.speed * Math.sin(slope), 0];
    s.up = [-Math.sin(slope), Math.cos(slope), 0];
    s.feel = (s.speed ** 2 * bend) / G + Math.cos(slope);
  }
}
