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
  /** How far along the track it is, m, with every round added on, and its speed, m/s. */
  along: number;
  speed: number;
  /** Where it is, m: x forward, y up, z to the side. */
  at: number[];
  going: number[];
  /** Which way its own "up" points. */
  up: number[];
  /** How hard the track pushes, in times its own weight. */
  feel: number;
  /** The hardest push on the hill and in the loop so far, and the weakest one inside the loop. */
  most: number;
  least: number;
  /** 0 before the loop, 1 inside, 2 once it is through, 3 when it fell off, 4 when it ran back, 5 on its way back up. */
  stage: number;
  /** Rounds that are complete. */
  lap: number;
  /** For each kilogram: what the chain has put in, and what the brakes have turned into heat, J. */
  chain: number;
  heat: number;
};

/** Points along a closed track, each a fixed distance from the last. The last point is the first one again. */
export interface Track {
  gap: number;
  /** Once round, m. */
  long: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  /** Which way it goes up: 0 is level, π/2 straight up. And how fast that changes, 1/m. */
  slope: Float64Array;
  bend: Float64Array;
  /** Which way it goes as seen from above: 0 is forward, and minus a quarter turn is to the back. How fast that changes, 1/m. */
  heading: Float64Array;
  turn: Float64Array;
  /** How far the rails lean over in a curve, in radians. */
  lean: Float64Array;
  /** Where the loop starts and ends. */
  from: number;
  to: number;
  /** Where the brakes end, and where the chain pulls it up. */
  braked: number;
  lift: number;
  crest: number;
  /** Where it is let go: a little over the edge, or it would never start. */
  start: number;
  /** The speed that the brakes leave, and the chain holds, m/s. */
  slow: number;
}

/** How hard the brakes hold it, in times its weight, and how steep the chain goes up. */
const BRAKES = 1.3;
const LIFT = (33 * Math.PI) / 180;
/** From the middle of the front track to that of the back one, in loops. */
const APART = 0.85;
/** How far the loop leans to the side in all, in loops. */
const ASIDE = 0.32;

/** How the bend of a half turn grows and fades, so that nobody is thrown to the side. Its mean is 1. */
const ease = (at: number) => {
  const ramp = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  return (ramp(at / 0.3) * ramp((1 - at) / 0.3)) / 0.7;
};
/** How far to the side such a half turn goes, for each metre of its length. */
const SIDEWAYS = (() => {
  let [turned, side] = [0, 0];
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const step = (Math.PI * ease((i + 0.5) / n)) / n;
    side += Math.sin(turned + step / 2) / n;
    turned += step;
  }
  return side;
})();

/**
 * One round: a hill, a level piece, a loop, brakes, a half turn to the back, a level piece, a chain up, and a half turn at the
 * top. The loop leans sideways, so that its ends pass each other. The curves lean over just as much as the ride needs there.
 */
export function layTrack({ height, drop, loop }: LoopParams): Track {
  const gap = loop / 400;
  const bends: number[] = [];
  const turns: number[] = [];
  const add = (length: number, bend: (share: number) => number, turn: (share: number) => number = () => 0) => {
    const n = Math.max(2, Math.round(length / gap));
    // A piece has a whole number of steps, so its bend makes up for what its length is off.
    const fit = length / (n * gap);
    for (let i = 0; i < n; i++) {
      bends.push(bend((i + 0.5) / n) * fit);
      turns.push(turn((i + 0.5) / n) * fit);
    }
    return n * gap;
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
  let [turn, rise, high, sum, ahead] = [0, 0, 0, 0, 0];
  for (let i = 0; i < steps; i++) sum += shape((i + 0.5) / steps) / steps;
  for (let i = 0; i < steps; i++) {
    turn += ((2 * Math.PI) / sum) * (shape((i + 0.5) / steps) / steps);
    rise += Math.sin(turn) / steps;
    ahead += Math.cos(turn) / steps;
    high = Math.max(high, rise);
  }
  const length = loop / high;
  add(length, (at) => ((2 * Math.PI) / sum / length) * shape(at));
  const to = bends.length;
  // Brakes take it from the speed of the hill to a slow one.
  const slow = Math.sqrt(0.4 * G * loop);
  const stop = loop * 0.3 + Math.max(0, (2 * G * height - slow ** 2) / (2 * BRAKES * G));
  add(stop, () => 0);
  const braked = bends.length;
  const half = (across: number) => {
    const long = across / SIDEWAYS;
    add(
      long,
      () => 0,
      (at) => (-Math.PI / long) * ease(at),
    );
  };
  half(loop * (APART + ASIDE));
  // The back goes just as far back as the front has gone forward.
  const front = loop * 0.85 + 2 * bow * Math.sin(small) + straight * Math.cos(angle) + ahead * length + stop;
  const [up, climb] = [height - 2 * bow * (1 - Math.cos(LIFT)), 2 * bow * Math.sin(LIFT)];
  const level = add(front - climb - up / Math.tan(LIFT), () => 0);
  const lift = bends.length;
  add(bow * LIFT, () => 1 / bow);
  add(up / Math.sin(LIFT), () => 0);
  add(bow * LIFT, () => -1 / bow);
  const crest = bends.length;
  half(loop * APART);

  const n = bends.length + 1;
  const list = () => new Float64Array(n);
  const [x, y, z, slope, bend, heading, turned, lean] = [
    list(),
    list(),
    list(),
    list(),
    list(),
    list(),
    list(),
    list(),
  ];
  for (let i = 0; i < n; i++) {
    bend[i] = bends[i % (n - 1)] as number;
    turned[i] = turns[i % (n - 1)] as number;
    // In both curves it goes at the slow speed.
    lean[i] = Math.atan((slow ** 2 * (turned[i] as number)) / G);
    if (!i) continue;
    slope[i] = (slope[i - 1] as number) + (bends[i - 1] as number) * gap;
    heading[i] = (heading[i - 1] as number) + (turns[i - 1] as number) * gap;
    const middle = ((slope[i] as number) + (slope[i - 1] as number)) / 2;
    const way = ((heading[i] as number) + (heading[i - 1] as number)) / 2;
    const inside = Math.min(1, Math.max(0, (i - from) / (to - from)));
    const before = Math.min(1, Math.max(0, (i - 1 - from) / (to - from)));
    const aside = ((loop * ASIDE) / 2) * (Math.cos(Math.PI * before) - Math.cos(Math.PI * inside));
    x[i] = (x[i - 1] as number) + Math.cos(middle) * Math.cos(way) * gap;
    y[i] = (y[i - 1] as number) + Math.sin(middle) * gap;
    z[i] = (z[i - 1] as number) + Math.cos(middle) * Math.sin(way) * gap + aside;
  }
  // Whole steps leave a gap of a hair at the end. The back of the track takes it up, a little at each step.
  const back = lift - Math.round(level / gap);
  for (const axis of [x, y, z]) {
    const off = (axis[n - 1] as number) - (axis[0] as number);
    for (let i = back; i < n; i++) axis[i] = (axis[i] as number) - off * Math.min(1, (i - back) / (crest - back));
  }
  // The bottom of the loop is at height 0, and the loop stands in the middle of the picture.
  const loopX = x.subarray(from, to);
  const [left, bottom] = [(Math.min(...loopX) + Math.max(...loopX)) / 2, y[from] as number];
  for (let i = 0; i < n; i++) {
    x[i] = (x[i] as number) - left;
    y[i] = (y[i] as number) - bottom;
  }
  const at = { from: from * gap, to: to * gap, braked: braked * gap, lift: lift * gap, crest: crest * gap };
  return {
    gap,
    long: (n - 1) * gap,
    x,
    y,
    z,
    slope,
    bend,
    heading,
    turn: turned,
    lean,
    ...at,
    start: loop * 0.21,
    slow,
  };
}

export interface Spot {
  at: number[];
  /** Which way the track goes, and which way its rails face. */
  way: number[];
  up: number[];
  slope: number;
  bend: number;
  turn: number;
  lean: number;
}
/** What the track is like at a distance along it, however many rounds that is. */
export function onTrack(track: Track, along: number): Spot {
  const place = (((along % track.long) + track.long) % track.long) / track.gap;
  const i = Math.min(track.x.length - 2, Math.floor(place));
  const on = (list: Float64Array) => {
    const from = list[i] as number;
    return from + ((list[i + 1] as number) - from) * (place - i);
  };
  const [slope, heading, lean] = [on(track.slope), on(track.heading), on(track.lean)];
  const [sin, cos, east, side] = [Math.sin(slope), Math.cos(slope), Math.cos(heading), Math.sin(heading)];
  const [upright, over] = [Math.cos(lean), Math.sin(lean)];
  return {
    at: [on(track.x), on(track.y), on(track.z)],
    way: [cos * east, sin, cos * side],
    up: [-sin * east * upright - side * over, cos * upright, -sin * side * upright + east * over],
    slope,
    bend: on(track.bend),
    turn: on(track.turn),
    lean,
  };
}

/**
 * Something that slides down a hill and through a loop without rubbing. The track can only push, so it can fall off. If it gets
 * through, brakes slow it down, and a chain takes it back up to where it started.
 */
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
    const nothing = { speed: 0, feel: 1, most: 1, least: 99, stage: 0, lap: 0, chain: 0, heat: 0 };
    this.s = { along: this.track.start, at: [0, 0, 0], going: [0, 0, 0], up: [0, 1, 0], ...nothing };
    this.place();
    return this.s;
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
    if (s.stage === 4) return;
    const here = s.along - s.lap * track.long;
    if (here >= track.braked) {
      this.pulled(here);
      return;
    }
    s.speed -= (G * Math.sin(onTrack(track, s.along).slope) * dt) / 2;
    s.along = Math.max(0, s.along + s.speed * dt);
    s.speed -= (G * Math.sin(onTrack(track, s.along).slope) * dt) / 2;
    if (here > track.to && s.speed > track.slow) {
      const slower = Math.max(track.slow, s.speed - BRAKES * G * dt);
      s.heat += (s.speed ** 2 - slower ** 2) / 2;
      s.speed = slower;
    }
    this.place();
    const inside = here > track.from && here < track.to;
    if (here < track.to) s.most = Math.max(s.most, s.feel);
    if (inside) {
      s.stage = 1;
      s.least = Math.min(s.least, s.feel);
      if (s.feel < 0) s.stage = 3;
    } else if (here >= track.to) s.stage = 2;
    else if (s.speed < 0) s.stage = 4;
  }

  /** On the way back it goes as fast as the machine wants. At the end it stands still, just over the edge. */
  private pulled(here: number): void {
    const { s, dt, track } = this;
    const end = track.long + track.start;
    const before = s.speed ** 2 / 2 + G * (onTrack(track, s.along).at[1] as number);
    const last = Math.min(1, (end - here) / (0.6 * (track.start / 0.21)));
    s.speed = track.slow * Math.max(0.03, Math.sqrt(last));
    s.along += s.speed * dt;
    s.stage = here >= track.lift ? 5 : 2;
    if (s.along - s.lap * track.long >= end) {
      s.lap++;
      s.along = s.lap * track.long + track.start;
      s.speed = s.stage = 0;
    }
    s.chain += s.speed ** 2 / 2 + G * (onTrack(track, s.along).at[1] as number) - before;
    this.place();
  }

  /** What it has, without what the chain gave, and with what the brakes took. */
  override invariants(): Record<string, number> {
    const { s } = this;
    return { energy: Math.hypot(...s.going) ** 2 / 2 + G * (s.at[1] as number) - s.chain + s.heat };
  }

  private place(): void {
    const { s } = this;
    const { at, way, up, slope, bend, turn, lean } = onTrack(this.track, s.along);
    s.at = at;
    s.up = up;
    s.going = way.map((v) => v * s.speed);
    // Toward the middle of the bend up or down, and toward the middle of the curve to the side.
    const lift = (s.speed ** 2 * bend) / G + Math.cos(slope);
    const side = (s.speed ** 2 * turn * Math.cos(slope)) / G;
    s.feel = lift * Math.cos(lean) + side * Math.sin(lean);
  }
}
