/*
 * A star that falls into a black hole and is drawn out into a long, thin stream. Lengths are in radii of the hole, times in what light needs
 * for one of them. Each grain of the star falls freely, on Einstein's exact way around a hole that doesn't turn: in its own time, a pull of
 * 0.5/r² toward the middle and 1.5 L²/r⁴ more, with the turn L that it keeps. Its clock is slower than one far away, by (1 − 1/r)/E.
 */

/** The star is made of strands from end to end, in the direction in which the hole pulls it apart. */
export const [STRANDS, GRAINS] = [60, 40];
/** Numbers for each grain: its place and its speed by its own clock. The first grain is the middle of the star. */
export const EACH = 6;
/**
 * A red giant, a hundred times as wide as the Sun. M87 is full of old stars like it. Its own pull holds it together until the hole's pull on
 * its two sides differs too much: at its radius times the cube root of how many times heavier the hole is.
 */
const GIANT_STAR = { radius: 6.96e7, hole: 6.5e9, horizon: 1.92e10 };
export const TORN = (GIANT_STAR.radius * Math.cbrt(GIANT_STAR.hole)) / GIANT_STAR.horizon;
/**
 * It is drawn this large, because nobody would see its true size. Until it reaches the hole, it is stretched about as much as a small one. But a
 * large one reaches so far to the side that a part of it misses the hole. On this way, a star of the true size falls in whole.
 */
export const RADIUS = 0.26;
export const LARGER = RADIUS / (GIANT_STAR.radius / GIANT_STAR.horizon);
/** Where it comes into the picture, and how much it turns around the hole. With 2 or more, it would get away again. */
const [START, TURN] = [12, 1.97];
/** Its way lies in the plane of these two directions: right, up, and toward the eye. */
const OUT = [0.9, 0.42, 0.12] as const;
const SIDE = [-0.4, 0.88, -0.26] as const;
/** Where two grains in a row are farther apart than this, the stream is broken: hardly anything is left there. */
export const BROKEN = 1.5;
/** Closer than this, light is so weak and late that nothing is seen any more. */
export const GONE = 1.02;

export interface Star {
  /** 0 when there is none, 1 while its own pull holds it together, 2 when it is torn apart. */
  star: number;
  /** x, y, z and speeds: of its middle, and then of each grain, strand by strand. */
  grains: Float64Array;
  /** How many times as long as at first the stream has become, without the places where it is broken. */
  long: number;
  /** The share of the star that has reached the hole. */
  lost: number;
}
export const noStar = (): Star => ({
  star: 0,
  grains: new Float64Array((1 + STRANDS * GRAINS) * EACH),
  long: 1,
  lost: 0,
});

const at = (list: ArrayLike<number>, i: number) => list[i] as number;
const turnOf = (g: ArrayLike<number>, i: number): number =>
  Math.hypot(
    at(g, i + 1) * at(g, i + 5) - at(g, i + 2) * at(g, i + 4),
    at(g, i + 2) * at(g, i + 3) - at(g, i) * at(g, i + 5),
    at(g, i) * at(g, i + 4) - at(g, i + 1) * at(g, i + 3),
  );
/** Energy of a grain with its own mass as one. It keeps it all the way down. */
export function energyOf(g: ArrayLike<number>, i: number): number {
  const r = Math.hypot(at(g, i), at(g, i + 1), at(g, i + 2));
  const out = (at(g, i) * at(g, i + 3) + at(g, i + 1) * at(g, i + 4) + at(g, i + 2) * at(g, i + 5)) / r;
  return Math.sqrt(out ** 2 + (1 - 1 / r) * (1 + (turnOf(g, i) / r) ** 2));
}

/** Moves one grain on by `h` of the time far away, by the way of Runge and Kutta. */
export function fall(g: Float64Array, i: number, h: number): void {
  const [energy, turn2] = [energyOf(g, i), turnOf(g, i) ** 2];
  const q = [0, 1, 2, 3, 4, 5].map((k) => at(g, i + k));
  const slope = (s: readonly number[]) => {
    const r = Math.max(GONE, Math.hypot(at(s, 0), at(s, 1), at(s, 2)));
    const clock = (1 - 1 / r) / energy;
    const pull = (-(0.5 + (1.5 * turn2) / r ** 2) / r ** 3) * clock;
    return [at(s, 3) * clock, at(s, 4) * clock, at(s, 5) * clock, at(s, 0) * pull, at(s, 1) * pull, at(s, 2) * pull];
  };
  const on = (k: readonly number[], part: number) => q.map((v, n) => v + at(k, n) * part);
  const a = slope(q);
  const b = slope(on(a, h / 2));
  const c = slope(on(b, h / 2));
  const d = slope(on(c, h));
  for (let k = 0; k < EACH; k++) g[i + k] = at(q, k) + (h / 6) * (at(a, k) + 2 * at(b, k) + 2 * at(c, k) + at(d, k));
}

/** Lets a new star in. It comes from far away, where it hardly moved. */
export function letIn(s: Star): void {
  s.star = 1;
  s.long = 1;
  s.lost = 0;
  const side = TURN / START;
  const inward = Math.sqrt(1 - (1 - 1 / START) * (1 + side ** 2));
  const long = [OUT, SIDE].map((v) => Math.hypot(...v)) as [number, number];
  for (let k = 0; k < 3; k++) {
    const [out, along] = [at(OUT, k) / long[0], at(SIDE, k) / long[1]];
    s.grains[k] = out * START;
    s.grains[3 + k] = -inward * out + side * along;
  }
  ball(s);
}
/** All grains around the middle, in a ball whose strands point to the hole. */
function ball(s: Star): void {
  const g = s.grains;
  const way = [0, 1, 2].map((k) => at(g, k));
  const r = Math.hypot(...way);
  const out = way.map((v) => v / r);
  const helper = Math.hypot(at(out, 1), at(out, 0)) > 0.1 ? [-at(out, 1), at(out, 0), 0] : [1, 0, 0];
  const size = Math.hypot(...helper);
  const across = helper.map((v) => v / size);
  const deep = [0, 1, 2].map(
    (k) => at(out, (k + 1) % 3) * at(across, (k + 2) % 3) - at(out, (k + 2) % 3) * at(across, (k + 1) % 3),
  );
  for (let n = 0; n < STRANDS; n++) {
    // As the seeds of a sunflower, so that they fill a circle evenly.
    const [wide, turn] = [RADIUS * Math.sqrt((n + 0.5) / STRANDS), n * 2.39996];
    const half = Math.sqrt(RADIUS ** 2 - wide ** 2);
    for (let j = 0; j < GRAINS; j++) {
      const i = (1 + n * GRAINS + j) * EACH;
      const along = half * ((2 * j) / (GRAINS - 1) - 1);
      for (let k = 0; k < 3; k++) {
        g[i + k] =
          at(way, k) + along * at(out, k) + wide * (Math.cos(turn) * at(across, k) + Math.sin(turn) * at(deep, k));
        g[i + 3 + k] = at(g, 3 + k);
      }
    }
  }
}

/** One step of everything. */
export function moveStar(s: Star, h: number): void {
  if (!s.star) return;
  const g = s.grains;
  if (s.star === 1) {
    fall(g, 0, h);
    ball(s);
    if (Math.hypot(at(g, 0), at(g, 1), at(g, 2)) < TORN) s.star = 2;
    return;
  }
  let [left, lost] = [false, 0];
  for (let i = 0; i < g.length; i += EACH) {
    const r = Math.hypot(at(g, i), at(g, i + 1), at(g, i + 2));
    // What is thrown out has left the picture.
    if (r < GONE) lost++;
    if (r < GONE || r > 30) continue;
    fall(g, i, h);
    if (r < 16) left = true;
  }
  s.lost = lost / (g.length / EACH);
  if (!left) {
    s.star = 0;
    return;
  }
  // The strand through its middle.
  let sum = 0;
  for (let j = 1; j < GRAINS; j++) {
    const [a, b] = [j * EACH, (1 + j) * EACH];
    const piece = Math.hypot(...[0, 1, 2].map((k) => at(g, b + k) - at(g, a + k)));
    if (piece < BROKEN) sum += piece;
  }
  s.long = Math.max(s.long, sum / (2 * RADIUS));
}

/**
 * How much of its energy the light of a grain keeps on its way to an eye at (0, 0, 1), very far away. `aim` is how far beside the middle this
 * light arrives, and `out` its speed away from the hole when it leaves the grain, as in `kept`.
 */
export function keptFrom(g: ArrayLike<number>, i: number, aim: number, out: number): number {
  const [x, y] = [at(g, i), at(g, i + 1)];
  const r = Math.hypot(x, y, at(g, i + 2));
  const outward = (x * at(g, i + 3) + y * at(g, i + 4) + at(g, i + 2) * at(g, i + 5)) / r;
  // Turns of the grain and of the light about the same axis, the one on which the light swings toward the eye.
  const wide = Math.hypot(x, y) || 1;
  const [a, b] = [y / wide, -x / wide];
  const turn =
    a * (y * at(g, i + 5) - at(g, i + 2) * at(g, i + 4)) + b * (at(g, i + 2) * at(g, i + 3) - x * at(g, i + 5));
  return 1 / ((energyOf(g, i) - out * outward) / (1 - 1 / r) - (aim * turn) / r ** 2);
}
