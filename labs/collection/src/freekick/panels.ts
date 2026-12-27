/**
 * What the ball looks like, worked out for any spot on it. The design is our own: twelve panels, joined along seams that swing to
 * and fro, and blades beside some of the seams. The blades are not the same all round, so that one can see the ball turn.
 */

type Spot = readonly [x: number, y: number, z: number];

const dot = (a: Spot, x: number, y: number, z: number) => a[0] * x + a[1] * y + a[2] * z;
const unit = ([x, y, z]: Spot): Spot => {
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
};
const GOLDEN = (1 + Math.sqrt(5)) / 2;
/** The middles of the panels, tipped so that no seam lies along the axle. */
const MIDDLES: readonly Spot[] = [-1, 1]
  .flatMap((a) =>
    [-GOLDEN, GOLDEN].flatMap((b): Spot[] => [
      [0, a, b],
      [a, b, 0],
      [b, 0, a],
    ]),
  )
  .map(([x, y, z]) => {
    const [c, s] = [Math.cos(0.35), Math.sin(0.35)];
    const [px, py] = [c * x - s * y, s * x + c * y];
    return unit([px, c * py - s * z, s * py + c * z]);
  });

/** Half the length of a seam, from its middle to the corner where three panels meet, in shares of the radius. */
const HALF = 0.357;
/** How far a seam swings to each side, how wide a blade gets, and half the width of the groove at a seam. */
const [SWING, BLADE, GROOVE] = [0.07, 0.3, 0.016];
/** Edges of blades are this soft, about one dot of the picture. */
const SOFT = 0.012;
/** The blade beside each seam: 0 is none, 1 a dark one, and 2 a narrower grey one. */
const BLADES = [1, 0, 2, 1, 1, 0, 1, 2, 0, 1, 1, 2, 0];

interface Seam {
  across: Spot;
  along: Spot;
  blade: number;
  side: 1 | -1;
}
/** Between each two panels, by the lower number times twelve and the higher one, so that both sides agree on where it runs. */
const SEAMS: (Seam | undefined)[] = [];
for (const [i, a] of MIDDLES.entries())
  for (const [j, b] of MIDDLES.entries())
    if (i < j && dot(a, ...b) > 0)
      SEAMS[i * 12 + j] = {
        across: unit([a[0] - b[0], a[1] - b[1], a[2] - b[2]]),
        along: unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]),
        blade: BLADES[(i * 5 + j * 3) % BLADES.length] as number,
        side: (i + j) % 2 ? 1 : -1,
      };

export interface Look {
  /** From 0 on a panel to 1 at the bottom of a seam. */
  groove: number;
  /** How much of a dark blade, and of a grey one, is here. */
  dark: number;
  grey: number;
}

const smooth = (share: number) => {
  const s = Math.min(1, Math.max(0, share));
  return s * s * (3 - 2 * s);
};

/** The look at a spot one radius from the middle, written into `out`. */
export function look(x: number, y: number, z: number, out: Look): Look {
  // Only the three nearest panels can matter here.
  let [first, second, third] = [-1, -1, -1];
  let [a, b, c] = [-2, -2, -2];
  for (let i = 0; i < 12; i++) {
    const close = dot(MIDDLES[i] as Spot, x, y, z);
    if (close > a) [third, c, second, b, first, a] = [second, b, first, a, i, close];
    else if (close > b) [third, c, second, b] = [second, b, i, close];
    else if (close > c) [third, c] = [i, close];
  }
  out.dark = out.grey = 0;
  let least = 1;
  for (let n = 0; n < 3; n++) {
    const [p, q] = n === 0 ? [first, second] : n === 1 ? [first, third] : [second, third];
    const seam = SEAMS[Math.min(p, q) * 12 + Math.max(p, q)];
    if (!seam) continue;
    const along = dot(seam.along, x, y, z) / HALF;
    if (Math.abs(along) > 1) continue;
    const off = dot(seam.across, x, y, z) + SWING * Math.sin(Math.PI * along);
    least = Math.min(least, Math.abs(off));
    if (n === 2 || !seam.blade) continue;
    // A blade begins as a point in one corner of the panel and is widest at the next.
    const wide = ((1 + seam.side * along) / 2) ** 1.3 * (seam.blade === 1 ? BLADE : 0.6 * BLADE);
    const deep = off * seam.side;
    const share = smooth(deep / SOFT + 0.5) * smooth((wide - deep) / SOFT + 0.5);
    if (seam.blade === 1) out.dark = Math.max(out.dark, share);
    else out.grey = Math.max(out.grey, share);
  }
  out.groove = 1 - smooth(least / GROOVE);
  return out;
}
