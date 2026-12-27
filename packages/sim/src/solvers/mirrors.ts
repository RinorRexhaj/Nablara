import type { Vec3 } from '../solver.ts';
import { StateSolver } from '../state.ts';

/** A flat mirror through the origin that stands upright. Its glass goes this way, in radians from x toward z. */
export function mirrorPoint([x, y, z]: Readonly<Vec3>, along: number): Vec3 {
  const [cos, sin] = [Math.cos(2 * along), Math.sin(2 * along)];
  return [x * cos + z * sin, y, x * sin - z * cos];
}

/**
 * The images in two upright mirrors that meet at the origin, one along `first` and one along `second`. Each image is a list of
 * the mirrors that it was made by, one after the other. An odd number of them swaps left and right.
 */
export function images(first: number, second: number): number[][] {
  const wedge = Math.abs(second - first);
  if (wedge > Math.PI - 1e-6) return [[first]];
  const count = Math.round((2 * Math.PI) / wedge) - 1;
  const all: number[][] = [];
  for (let n = 1; all.length < count; n++) {
    const from = (start: number) =>
      Array.from({ length: n }, (_, i) => ((i % 2 === 0) === (start === 0) ? first : second));
    all.push(from(0));
    // When both ways round meet, it is one and the same image.
    if (all.length < count) all.push(from(1));
  }
  return all;
}
export const imageOf = (point: Readonly<Vec3>, by: readonly number[]): Vec3 => {
  let at: Vec3 = [...point];
  for (const along of by) at = mirrorPoint(at, along);
  return at;
};

/**
 * The way of the light from a thing to an eye by some mirrors. The last image, seen straight on, shows where it leaves the last
 * mirror. Then the same is done for the light before that. Null when it would have to miss a mirror.
 */
export function wayOfLight(thing: Readonly<Vec3>, eye: Readonly<Vec3>, by: readonly number[]): Vec3[] | null {
  if (!by.length) return [[...eye], [...thing]];
  const last = by.at(-1) as number;
  const image = imageOf(thing, by);
  // Where the line from the eye to the image crosses the last mirror.
  const [sin, cos] = [Math.sin(last), Math.cos(last)];
  const side = ([x, , z]: Readonly<Vec3>) => z * cos - x * sin;
  const [a, b] = [side(eye), side(image)];
  if (a * b >= 0) return null;
  const share = a / (a - b);
  const hit = eye.map((v, i) => v + ((image[i] as number) - v) * share) as Vec3;
  // Each mirror is only half a plane: it starts at the corner.
  if (by.length && hit[0] * cos + hit[2] * sin < -1e-9 && Math.abs(last) > 1e-9) return null;
  const rest = wayOfLight(thing, hit, by.slice(0, -1));
  return rest && [[...eye], ...rest];
}

export type MirrorParams = {
  /** How far the thing is turned about its upright axis, in radians, and the angle between the mirrors. */
  turn: number;
  wedge: number;
  hand: number;
};
export type MirrorState = { turn: number; wedge: number; raised: number };
/** Turns what stands in front of the mirrors, at the pace of a person. The images follow at once, as light does. */
export class MirrorSolver extends StateSolver<MirrorParams, MirrorState> {
  readonly dt = 1 / 120;
  protected begin({ turn, wedge, hand }: MirrorParams): MirrorState {
    return { turn, wedge, raised: hand };
  }
  step(): void {
    const { s, p, dt } = this;
    const go = (from: number, to: number, rate: number) => from + Math.max(-rate * dt, Math.min(rate * dt, to - from));
    s.turn = go(s.turn, p.turn, 4);
    s.wedge = go(s.wedge, p.wedge, 1.6);
    s.raised = go(s.raised, p.hand, 3);
  }
}

export type CardParams = {
  /** How far the card is turned sideways, as a door turns, and over the top, in radians. 0 is toward you. */
  turn: number;
  over: number;
};
/** Turns a card with a word on it, at the pace of a hand. */
export class CardSolver extends StateSolver<CardParams, CardParams> {
  readonly dt = 1 / 120;
  protected begin(p: CardParams): CardParams {
    return { ...p };
  }
  step(): void {
    const { s, p, dt } = this;
    const go = (from: number, to: number) => from + Math.max(-4 * dt, Math.min(4 * dt, to - from));
    s.turn = go(s.turn, p.turn);
    s.over = go(s.over, p.over);
  }
}
/** Where a point of the card is, for a card that turns about its middle: first over the top, then sideways. */
export function onCard([x, y, z]: Readonly<Vec3>, { turn, over }: Readonly<CardParams>): Vec3 {
  const [a, b] = [y * Math.cos(over) - z * Math.sin(over), y * Math.sin(over) + z * Math.cos(over)];
  return [x * Math.cos(turn) + b * Math.sin(turn), a, b * Math.cos(turn) - x * Math.sin(turn)];
}
/**
 * How a word on the card looks to you in a mirror behind it: whether left and right are swapped, and whether it stands on its
 * head. The mirror swaps only near and far, so both are the same as on the card itself, seen through its glass.
 */
export function wordLooks(p: Readonly<CardParams>): { swapped: boolean; upsideDown: boolean } {
  const [right, up] = [onCard([1, 0, 0], p), onCard([0, 1, 0], p)];
  const seen = right.map((v, i) => (i === 2 ? -v : v)) as Vec3;
  return { swapped: seen[0] < 0, upsideDown: up[1] < 0 };
}
