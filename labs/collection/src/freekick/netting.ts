import { GOAL } from '@nablara/sim/ball-flight';
import { PITCH } from './index.ts';
import { type Link, Strings } from './strings.ts';

/** Between two points of the net that is worked out, m. */
const CELL = 0.244;
/** Seconds from one step of the net to the next: four of the ball's. */
export const STEP = 1 / 125;
/** How often all strings are pulled straight in one step. */
const PULLS = 8;
/** What the net loses of its speed, 1/s, what the air takes as well for each m/s, 1/m, and how it is drawn back to its old folds, 1/s². */
const [TIRES, AIR, KEEPS] = [1.4, 0.8, 4];
/** So near to the middle of the ball a point of the net lies on it, m, and how flat the net is there, m. */
const [TOUCHES, FLAT] = [0.33, 0.45];

const [HALF, HIGH] = [GOAL.width / 2 + GOAL.post, GOAL.height + GOAL.post];
const BACK = PITCH.goal + GOAL.depth;
/** The lowest strings hang just over the grass, and cords of this length tie them to the bar on the ground, m. */
const [LOW, CORD] = [0.03, 0.55];

/** One side of the net. Its points lie in rows, from the ground up or from the bar to the back. */
export interface Side {
  across: number;
  down: number;
  /** Along which line it gives way, 0 x, 1 y or 2 z, and whether out is toward plus or minus there. */
  axis: 0 | 1 | 2;
  out: 1 | -1;
  /** How long it is in both directions, m. */
  size: readonly [number, number];
  /** Which point of the net lies where. Where two sides meet, they share their points. */
  points: Uint16Array;
}

/**
 * The net of the goal, in metres. It hangs in folds from the bars and the posts, and short cords hold it at the ground. The ball takes
 * it along by as much as the physics says, the strings around it are drawn in, and then all of it swings back.
 */
export class Netting {
  /** The back, the roof, and the two ends. */
  readonly sides: readonly [Side, Side, Side, Side];
  readonly strings: Strings;
  /** Something has moved since it was last still. */
  swings = false;
  private ball: readonly number[] = [0, 0, 0];

  constructor() {
    const places: number[][] = [];
    const held: number[] = [];
    const links: Link[] = [];
    const known = new Map<string, number>();
    const side = (
      size: Side['size'],
      axis: Side['axis'],
      out: Side['out'],
      place: (u: number, v: number) => number[],
      hangs: (u: number, v: number) => number,
      tied: (u: number, v: number) => boolean,
      /** How much longer the strings are than the way they span, across and down. */
      loose: readonly [number, number],
    ): Side => {
      const [across, down] = size.map((long) => Math.round(long / CELL)) as [number, number];
      const points = new Uint16Array((across + 1) * (down + 1));
      for (let j = 0, i = 0; j <= down; j++)
        for (let k = 0; k <= across; k++, i++) {
          const [u, v] = [k / across, j / down];
          const at = place(u, v);
          const key = at.map((x) => x.toFixed(4)).join();
          let point = known.get(key);
          if (point === undefined) {
            point = places.length;
            known.set(key, point);
            at[axis] = (at[axis] as number) + out * hangs(u, v);
            places.push(at);
            held.push(0);
            if (axis !== 1 && j === 0) {
              links.push([point, places.length, CORD]);
              places.push([...at]);
              held.push(1);
            }
          }
          if (tied(u, v)) held[point] = 1;
          points[i] = point;
          const tie = (other: number, more: number) => {
            const [a, b] = [places[other] as number[], places[point as number] as number[]];
            links.push([other, point as number, Math.hypot(...a.map((x, c) => x - (b[c] as number))) * (1 + more)]);
          };
          if (k) tie(points[i - 1] as number, loose[0]);
          if (j) tie(points[i - across - 1] as number, loose[1]);
        }
      return { across, down, axis, out, size, points };
    };
    /** From the ground to the bar. */
    const up = (v: number) => LOW + v * (HIGH - LOW);
    const round = (u: number) => Math.min(1, 5 * u, 5 - 5 * u);
    const end = (z: 1 | -1) =>
      side(
        [GOAL.depth, HIGH],
        2,
        z,
        (u, v) => [PITCH.goal + u * GOAL.depth, up(v), z * HALF],
        (u) => fold(u * GOAL.depth, 0.03) * round(u),
        (u, v) => u === 0 || v === 1,
        [0.1, 0],
      );
    // The upright ones hang straight down from where they are tied. The roof sags, as a string does that is a little too long.
    this.sides = [
      side(
        [2 * HALF, HIGH],
        0,
        1,
        (u, v) => [BACK, up(v), (2 * u - 1) * HALF],
        (u) => fold(u * 2 * HALF, 0.05) * round(u),
        (_, v) => v === 1,
        [0.03, 0],
      ),
      side(
        [2 * HALF, GOAL.depth],
        1,
        1,
        (u, v) => [PITCH.goal + v * GOAL.depth, HIGH, (2 * u - 1) * HALF],
        (u, v) => -0.11 * 4 * v * (1 - v) * Math.min(1, 25 * u, 25 - 25 * u),
        (u, v) => u === 0 || u === 1 || v === 0 || v === 1,
        [0.02, 0],
      ),
      end(-1),
      end(1),
    ];
    this.strings = new Strings(new Float32Array(places.flat()), new Uint8Array(held), links);
    // It is hung by hand here. Now it sinks into the place where it stays by itself.
    for (let n = 0; n < 60; n++) {
      this.strings.fall(STEP, 20, 0, 0);
      for (let k = 0; k < PULLS; k++) this.strings.pull(k % 2 === 0);
    }
    this.strings.rest.set(this.strings.at);
    this.calm();
  }

  calm(): void {
    this.strings.calm();
    this.swings = false;
  }

  /** Moves on by one STEP. `ball` is the middle of the ball, and `inside` says whether it came from inside. */
  step(ball: readonly number[], radius: number, inside: boolean): void {
    // How far the ball stands past each side, seen from where it came from.
    const past = this.sides.map(({ axis, out }) => {
      const wall = axis === 0 ? BACK : axis === 1 ? HIGH : HALF;
      const deep = out * (ball[axis] as number) - wall;
      return inside ? deep + radius : radius - deep;
    });
    const nearest = Math.min(...past);
    const [x = 0, y = 0, z = 0] = ball;
    const near =
      x >= PITCH.goal + radius && x < BACK + 1.5 && y < GOAL.height + 1.5 && Math.abs(z) < GOAL.width / 2 + 1.5;
    // From outside it leans on one side only: the one it is least far through.
    const pushed = past.map((deep) => near && deep > 0 && (inside || (deep === nearest && deep < 1)));
    const moved = ball.map((v, c) => v - (this.ball[c] ?? 0));
    this.ball = [...ball];
    if (!this.swings && !pushed.includes(true)) return;
    const { strings } = this;
    strings.fall(STEP, TIRES, AIR, KEEPS);
    for (let n = 0; n < PULLS; n++) {
      strings.pull(n % 2 === 0);
      for (const [i, side] of this.sides.entries())
        if (pushed[i]) take(side, strings, ball, moved, past[i] as number, inside ? 1 : -1, n === 0);
    }
    // The grass holds what lies on it.
    const { at, was, rest, held } = strings;
    let [far, fast] = [0, 0];
    for (let i = 0, k = 0; i < held.length; i++, k += 3) {
      if (held[i]) continue;
      if ((at[k + 1] as number) < 0.01) {
        at[k + 1] = 0.01;
        for (const c of [k, k + 2]) was[c] = (at[c] as number) - 0.5 * ((at[c] as number) - (was[c] as number));
      }
      for (let c = k; c < k + 3; c++) {
        const [here, before] = [at[c] as number, was[c] as number];
        far = Math.max(far, Math.abs(here - (rest[c] as number)));
        fast = Math.max(fast, Math.abs(here - before) / STEP);
      }
    }
    this.swings = far > 0.03 || fast > 0.02;
  }

  /** Writes down where every point is now, one side after another, three numbers each. */
  place(to: Float32Array): void {
    const { at } = this.strings;
    let n = 0;
    for (const { points } of this.sides)
      for (const i of points) for (let c = 0; c < 3; c++) to[n++] = at[3 * i + c] as number;
  }
}

/** Loose folds, no two of them alike: how far out the net is tied, m. */
function fold(along: number, deep: number): number {
  return (deep * (Math.sin(along * 5.1) + 0.7 * Math.sin(along * 8.3 + 1))) / 1.7;
}

/** Whatever lies on the ball is at least as far out as the ball is, or as far in, and goes along with it. */
function take(
  { points, axis, out }: Side,
  { at, was, held }: Strings,
  ball: readonly number[],
  moved: readonly number[],
  deep: number,
  way: 1 | -1,
  first: boolean,
): void {
  const wall = axis === 0 ? BACK : axis === 1 ? HIGH : HALF;
  const [b, c] = [(axis + 1) % 3, (axis + 2) % 3] as [number, number];
  for (const i of points) {
    if (held[i]) continue;
    const k = 3 * i;
    const apart =
      ((at[k + b] as number) - (ball[b] as number)) ** 2 + ((at[k + c] as number) - (ball[c] as number)) ** 2;
    if (apart > TOUCHES ** 2) continue;
    const least = deep + 0.02 - apart / (2 * FLAT);
    if (way * (out * (at[k + axis] as number) - wall) >= least) continue;
    at[k + axis] = out * (wall + way * least);
    if (!first) continue;
    // The strings cling to the ball, so it drags them along sideways, too.
    for (const n of [b, c]) {
      const own = (at[k + n] as number) - (was[k + n] as number);
      at[k + n] = (at[k + n] as number) + 0.4 * ((moved[n] as number) - own);
    }
  }
}
