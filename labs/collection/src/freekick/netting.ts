import { GOAL } from '@nablara/sim/ball-flight';
import { PITCH } from './index.ts';

/** Between two points of the net that is worked out, m. */
const CELL = 0.244;
/** So far around the ball the net gives way with it, m. */
const AROUND = 0.9;
/** Seconds from one step of the net to the next: four of the ball's. */
export const STEP = 1 / 125;
/** How fast a wave runs through the net, m/s, and how quickly it dies away, 1/s. */
export const [RUNS, TIRES] = [6.5, 2.5];
/** So far from a corner at the back the net is still pulled along by the side that meets it there, m. */
const PULLS = 0.6;

const [HALF, HIGH] = [GOAL.width / 2 + GOAL.post, GOAL.height + GOAL.post];
const BACK = PITCH.goal + GOAL.depth;

/** Which edges of a side hang loose: where a row begins, where it ends, and the lowest row. All others are held by the frame. */
type Loose = readonly [begins: boolean, ends: boolean, lowest: boolean];
const HELD: Loose = [false, false, false];

/** One side of the net, seen as a flat board. Its points lie in rows, and each can move in and out. */
export interface Side {
  across: number;
  down: number;
  /** Along which line it moves, 0 x, 1 y or 2 z, and whether out is toward plus or minus there. */
  axis: 0 | 1 | 2;
  out: 1 | -1;
  loose: Loose;
  /** Where the points are when it is flat, three numbers each. */
  flat: Float32Array;
  /** How long it is in both directions, m. */
  size: readonly [number, number];
  /** How far out it hangs at rest, m. */
  hangs: Float32Array;
  /** How much further out it is now, m, and how fast it moves, m/s. */
  moved: Float32Array;
  speed: Float32Array;
}

/**
 * The net of the goal, in metres. It hangs from the bars and the posts, and down to the ground it is loose. It gives way where the
 * ball pushes it, by as much as the physics says, and swings back. How it swings is worked out as for a stretched skin.
 */
export class Netting {
  /** The back, the roof, and the two ends. Folds run down the upright ones. Gravity pulls the roof down between the bars. */
  readonly sides: readonly [Side, Side, Side, Side] = [
    side([2 * HALF, HIGH], 0, 1, [true, true, true], (u, v) => [BACK, v * HIGH, (2 * u - 1) * HALF], folds(0.05)),
    side(
      [2 * HALF, GOAL.depth],
      1,
      1,
      HELD,
      (u, v) => [PITCH.goal + v * GOAL.depth, HIGH, (2 * u - 1) * HALF],
      () => -0.07,
    ),
    side(
      [GOAL.depth, HIGH],
      2,
      -1,
      [false, true, true],
      (u, v) => [PITCH.goal + u * GOAL.depth, v * HIGH, -HALF],
      folds(0.035),
    ),
    side(
      [GOAL.depth, HIGH],
      2,
      1,
      [false, true, true],
      (u, v) => [PITCH.goal + u * GOAL.depth, v * HIGH, HALF],
      folds(0.035),
    ),
  ];
  /** Something has moved since it was last still. */
  swings = false;

  calm(): void {
    for (const { moved, speed } of this.sides) {
      moved.fill(0);
      speed.fill(0);
    }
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
    let most = 0;
    for (const [i, side] of this.sides.entries()) {
      const deep = past[i] as number;
      // From outside it leans on one side only: the one it is least far through.
      const pushed = near && deep > 0 && (inside || (deep === nearest && deep < 1));
      if (pushed || this.swings) most = Math.max(most, swing(side, ball, pushed ? deep : 0, inside ? 1 : -1));
    }
    this.swings = most > 0.002;
    if (!this.swings && most) this.calm();
  }

  /** Writes down where every point is now, one side after another, three numbers each. */
  place(at: Float32Array): void {
    const [back, , left, right] = this.sides;
    let start = 0;
    for (const side of this.sides) {
      const { across, down, axis, out, flat } = side;
      at.set(flat, start);
      const put = (i: number, c: number, far: number) => {
        at[start + 3 * i + c] = (at[start + 3 * i + c] as number) + far;
      };
      for (let j = 0, i = 0; j <= down; j++)
        for (let k = 0; k <= across; k++, i++) {
          put(i, axis, out * now(side, i));
          // At the two corners at the back, two sides are sewn together and pull each other along.
          if (side === back) {
            put(i, 2, -now(left, (j + 1) * (left.across + 1) - 1) * Math.exp((-k * CELL) / PULLS));
            put(i, 2, now(right, (j + 1) * (right.across + 1) - 1) * Math.exp((-(across - k) * CELL) / PULLS));
          } else if (axis === 2) {
            const corner = j * (back.across + 1) + (side === left ? 0 : back.across);
            put(i, 0, now(back, corner) * (k / across) * Math.exp((-(across - k) * CELL) / PULLS));
          }
        }
      start += flat.length;
    }
  }
}

/** How far out a point is, m. */
const now = ({ hangs, moved }: Side, i: number) => (hangs[i] as number) + (moved[i] as number);

function side(
  size: Side['size'],
  axis: Side['axis'],
  out: Side['out'],
  loose: Loose,
  place: (u: number, v: number) => number[],
  hang: (along: number) => number,
): Side {
  const [across, down] = size.map((long) => Math.round(long / CELL)) as [number, number];
  const count = (across + 1) * (down + 1);
  const [flat, hangs] = [new Float32Array(count * 3), new Float32Array(count)];
  const [begins, ends, lowest] = loose;
  for (let j = 0, i = 0; j <= down; j++)
    for (let k = 0; k <= across; k++, i++) {
      const [u, v] = [k / across, j / down];
      flat.set(place(u, v), i * 3);
      // Nothing where it is held, and the most far away from there.
      const free = (begins ? 1 : Math.min(1, 4 * u)) * (ends ? 1 : Math.min(1, 4 - 4 * u));
      hangs[i] = hang(u * size[0]) * free * (lowest ? 1 : Math.min(1, 4 * v)) * Math.min(1, 4 - 4 * v);
    }
  const [moved, speed] = [new Float32Array(count), new Float32Array(count)];
  return { across, down, axis, out, loose, flat, size, hangs, moved, speed };
}

/** Loose folds from top to bottom, no two of them alike. */
function folds(deep: number): (along: number) => number {
  return (along) => (deep * (Math.sin(along * 5.1) + 0.7 * Math.sin(along * 8.3 + 1))) / 1.7;
}

/** Moves one side on by a STEP. Returns the most that any point of it is from its rest, or how fast it moves, in tenths of m/s. */
function swing(side: Side, ball: readonly number[], deep: number, way: 1 | -1): number {
  const { across, down, axis, loose, flat, size, hangs, moved, speed } = side;
  const row = across + 1;
  const [a, b] = [(RUNS * across) / size[0], (RUNS * down) / size[1]].map((x) => x * x) as [number, number];
  const [first, last, lowest] = [loose[0] ? 0 : 1, loose[1] ? across : across - 1, loose[2] ? 0 : 1];
  for (let j = lowest; j < down; j++)
    for (let k = first; k <= last; k++) {
      const i = j * row + k;
      const here = moved[i] as number;
      // Past a loose edge there is no net, and nothing pulls from there. So the skin is flat at that edge, as in a mirror.
      const beside = (moved[k ? i - 1 : i + 1] as number) + (moved[k < across ? i + 1 : i - 1] as number);
      const over = (moved[j ? i - row : i + row] as number) + (moved[i + row] as number);
      const pull = a * (beside - 2 * here) + b * (over - 2 * here);
      speed[i] = (speed[i] as number) + (pull - 2 * TIRES * (speed[i] as number)) * STEP;
    }
  let most = 0;
  for (let j = lowest; j < down; j++)
    for (let k = first; k <= last; k++) {
      const i = j * row + k;
      let next = (moved[i] as number) + (speed[i] as number) * STEP;
      if (deep > 0) {
        let apart = 0;
        for (const c of [0, 1, 2]) if (c !== axis) apart += ((flat[3 * i + c] as number) - (ball[c] as number)) ** 2;
        // Where the ball pushes, the net is at least as far out as the ball, or as far in.
        const least = (deep - way * (hangs[i] as number)) * Math.exp(-apart / AROUND ** 2);
        if (least > 0.001 && way * next < least) {
          next = way * least;
          speed[i] = 0; // the ball holds it, so it can't fly on ahead
        }
      }
      moved[i] = next;
      most = Math.max(most, Math.abs(next), 0.1 * Math.abs(speed[i] as number));
    }
  return most;
}
