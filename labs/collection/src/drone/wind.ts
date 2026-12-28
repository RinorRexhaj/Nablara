import { type Strokes, scatter } from '@nablara/scene/pieces';
import { ROOF } from './index.ts';

const LINES = 54;
const PIECES = 10;
export const PIECES_OF_AIR = LINES * PIECES;
/** A line is the way that its air goes in so many seconds. So it is longer in a stronger wind. */
const SECONDS = 0.55;
/** The piece of air around the drone that is drawn, in units of the scene: behind it, how long, how high and how wide. */
const AIR = { back: 3.2, long: 8.4, high: 2.7, from: -1.7, wide: 2.6 };

const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

/** The air around the drone. The wind blows toward −x. What it does at the house and under the drone is only drawn. */
export class Wind {
  private readonly lines: Strokes;
  private readonly unit: number;

  constructor(lines: Strokes, unit: number) {
    this.lines = lines;
    this.unit = unit;
  }

  /** `passed` is how much air has gone by, m, and `power` how hard the propellers push it down. The drone is at `x`, `y`. */
  draw(x: number, y: number, wind: number, passed: number, power: number): void {
    const { lines, unit } = this;
    lines.wipe();
    const blowing = smooth(wind / 2);
    if (blowing > 0) {
      const piece = (wind * SECONDS) / unit / PIECES;
      for (let i = 0; i < LINES; i++) {
        const round = (scatter(i, 1) * AIR.long - passed / unit - x) % AIR.long;
        const front = ((round + AIR.long) % AIR.long) + x - AIR.back;
        const high = 0.06 + AIR.high * scatter(i, 2) ** 1.15;
        const beside = AIR.from + AIR.wide * scatter(i, 3);
        const swing = 6.3 * scatter(i, 4);
        const edges = Math.min(1, (front - x + AIR.back) / 0.6, (x + AIR.long - AIR.back - front) / 0.6);
        let [ax, ay, az] = [0, 0, 0];
        for (let k = 0; k <= PIECES; k++) {
          const px = front + k * piece;
          const sway = 0.025 * Math.sin(2.1 * px + (0.5 * passed) / unit + swing);
          const py = under(px, over(px, high + sway, beside, unit), beside, x, y, power, wind);
          const pz = beside + 0.6 * sway;
          if (k) {
            const share = (k - 0.5) / PIECES;
            const ends = Math.min(1, share * 4, (1 - share) * 2.2);
            lines.line(ax, ay, az, px, py, pz, Math.max(0, 0.85 * ends * edges * blowing));
          }
          [ax, ay, az] = [px, py, pz];
        }
      }
    }
    lines.done();
  }
}

/** Over the house the air goes higher, and comes down again behind it. */
function over(x: number, y: number, z: number, unit: number): number {
  const [from, to, high] = [(ROOF.along - ROOF.half) / unit, (ROOF.along + ROOF.half) / unit, ROOF.high / unit + 0.05];
  const near = smooth((x - from + 0.9) / 0.8) * smooth((to + 0.7 - x) / 0.6) * smooth((1.0 - Math.abs(z)) / 0.3);
  const top = 2.4;
  return y > top ? y : y + near * high * (1 - y / top);
}

/** Behind the propellers the air is on its way down, because they push it there. */
function under(x: number, y: number, z: number, dx: number, dy: number, power: number, wind: number): number {
  const behind = smooth((dx + 0.12 - x) / 0.5);
  const near = Math.exp(-((z / 0.17) ** 2) - ((y - dy) / 0.22) ** 2);
  return Math.max(0.03, y - 0.3 * power * Math.min(1, 6 / (wind + 3)) * behind * near);
}
