import { relief, type Strokes, scatter } from '@nablara/scene/pieces';
import { GUSTS_AGAIN, gust, type TurbineParams, type TurbineState } from '@nablara/sim/magnets';
import { DataTexture, LinearFilter, RepeatWrapping } from 'three';

/** Where the wheel is, and how far into the wind and behind the wheel the air is drawn. In units of the scene. */
const WHEEL = 0.16;
const [FROM, STEP, STEPS] = [5.6, 0.1, 140];
const RIBBONS = 46;
const PIECES = 11;
/** A ribbon is the way that its air goes in so many seconds. So slower air has a shorter one. */
const SECONDS = 6;
/** A whirl gets a new point after such a turn of the wheel, and lasts for so many of them. */
const TURN = 0.2;
const POINTS = 54;

export const PIECES_OF_AIR = RIBBONS * PIECES + 3 * POINTS;

/** The air around the turbine. `unit` is how many metres one unit of the scene is. */
export class Wind {
  private readonly lines: Strokes;
  private readonly unit: number;
  /** Where air is that came in at `FROM` and has gone so many steps, each as long as `STEP` would be without a turbine. */
  private readonly way = new Float64Array(STEPS + 1);
  private readonly ribbons = Array.from({ length: RIBBONS }, (_, i) => ({
    from: ((i + 0.8 * scatter(i, 1)) / RIBBONS) * STEPS * STEP,
    // Most of it goes through the wheel, and some goes by, to compare.
    r: i % 4 === 3 ? 1.12 + 0.55 * scatter(i, 2) : Math.sqrt(0.02 + 0.95 * scatter(i, 2)),
    turn: 2.4 * i,
    swing: 6.3 * scatter(i, 3),
  }));
  /** When the blades stood at each point of a whirl: how much air had passed, m, and the turn of the wheel. Newest first. */
  private shed: { passed: number; angle: number }[] = [];

  constructor(lines: Strokes, unit: number) {
    this.lines = lines;
    this.unit = unit;
  }

  begin(): void {
    this.shed = [];
  }

  draw(s: Readonly<TurbineState>, p: Readonly<TurbineParams>, high: number): void {
    const { lines, unit, way, ribbons } = this;
    const long = p.blade / unit;
    // The air gets slower as it passes the wheel: speed 1, 1 − a, 1 − 2a.
    const speed = (x: number) => 1 - s.slowed * (1 - Math.tanh((x - WHEEL) / (0.9 * long)));
    way[0] = FROM;
    let wheel = 0;
    for (let k = 1; k <= STEPS; k++) {
      const x = way[k - 1] as number;
      way[k] = x - STEP * speed(x - (STEP / 2) * speed(x));
      if ((way[k] as number) > WHEEL) wheel = k * STEP;
    }
    const placeOf = (d: number) => {
      const at = Math.min(STEPS - 0.001, Math.max(0, d / STEP));
      const k = Math.floor(at);
      return (way[k] as number) + ((way[k + 1] as number) - (way[k] as number)) * (at - k);
    };
    /** As much air passes everywhere, so slower air is wider. What goes by outside makes room for it. */
    const wideAt = (x: number, r: number) => {
      const tube = (1 - s.slowed) / speed(x);
      return long * Math.sqrt(r < 1 ? r * r * tube : r * r - 1 + tube);
    };
    const tips = Math.max(2, (s.turning * p.blade) / Math.max(1, s.wind));
    lines.wipe();
    const blowing = Math.min(1, p.wind / 3);
    const piece = (p.wind * SECONDS) / unit / PIECES;
    const all = STEPS * STEP;
    for (const { from, r, turn, swing } of blowing > 0 ? ribbons : []) {
      const head = (from + s.passed / unit) % all;
      // A gust is air that moves faster, and its ribbons are brighter. It stays with its air.
      const strong = p.gusts ? 0.8 + 0.6 * gust(s.passed + (wheel - head) * unit) : 0.85;
      let [ax, ay, az] = [0, 0, 0];
      for (let k = 0; k <= PIECES; k++) {
        const d = head - k * piece;
        if (d < 0) break;
        const x = placeOf(d);
        // The blades push the air round, the other way than they turn themselves, and most of all near the middle.
        const behind = Math.max(0, WHEEL - x) / long;
        const near = Math.max(0.35, r);
        const round =
          r < 1 ? ((2 * s.slowed * (1 - s.slowed)) / (tips * near * near * (1 - 2 * s.slowed))) * behind : 0;
        const angle = turn + round + 0.05 * Math.sin(d * 1.3 + swing);
        const wide = wideAt(x, r) * (1 + 0.03 * Math.sin(d * 0.9 + 2 * swing));
        const [y, z] = [high + wide * Math.cos(angle), wide * Math.sin(angle)];
        if (k && y > 0.2 && ay > 0.2) {
          const share = (k - 0.5) / PIECES;
          const ends = Math.min(1, share * 5) * (1 - share) ** 0.6;
          const edges = Math.min(1, d / 1.6, (all - d) / 2.5);
          lines.line(ax, ay, az, x, y, z, Math.max(0, strong * ends * edges * blowing));
        }
        [ax, ay, az] = [x, y, z];
      }
    }
    this.whirl(s, long, high, speed, wheel, placeOf);
    lines.done();
  }

  /** From the tip of each blade a whirl trails away with the air, as a spiral. */
  private whirl(
    s: Readonly<TurbineState>,
    long: number,
    high: number,
    speed: (x: number) => number,
    wheel: number,
    placeOf: (d: number) => number,
  ): void {
    const { shed, unit, lines } = this;
    const newest = shed[0];
    if (!newest || s.passed < newest.passed || s.angle < newest.angle)
      this.shed = [{ passed: s.passed, angle: s.angle }];
    else {
      const many = Math.floor((s.angle - newest.angle) / TURN);
      for (let k = Math.max(1, many - POINTS); k <= many; k++) {
        const share = (k * TURN) / (s.angle - newest.angle);
        shed.unshift({ passed: newest.passed + share * (s.passed - newest.passed), angle: newest.angle + k * TURN });
      }
      shed.length = Math.min(shed.length, POINTS);
    }
    // Blades that take nothing out of the wind leave no whirls.
    const strong = Math.min(1, s.slowed / 0.12) * 0.6;
    if (strong < 0.02) return;
    for (let blade = 0; blade < 3; blade++) {
      let [ax, ay, az] = [WHEEL, 0, 0];
      const point = (passed: number, angle: number) => {
        const x = placeOf(wheel + (s.passed - passed) / unit);
        const wide = long * Math.sqrt((1 - s.slowed) / speed(x));
        const turn = (blade * 2 * Math.PI) / 3 - angle;
        return [x, high + wide * Math.cos(turn), wide * Math.sin(turn)] as const;
      };
      [ax, ay, az] = point(s.passed, s.angle);
      for (const [k, { passed, angle }] of this.shed.entries()) {
        const [x, y, z] = point(passed, angle);
        lines.line(ax, ay, az, x, y, z, strong * (1 - k / POINTS) ** 1.3);
        [ax, ay, az] = [x, y, z];
      }
    }
  }
}

const smooth = (v: number) => Math.min(1, Math.max(0, v)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, v)));
/** How wide and deep the picture of the gusts is on the ground, m. */
export const GUST_SIZE: [number, number] = [GUSTS_AGAIN, 420];
/** What the gusts look like from above, on grass that they bend: bands with ragged edges. */
export function gustPicture(): DataTexture {
  const [wide, deep] = [512, 128];
  const ragged = relief(deep);
  const { data } = ragged.image as { data: Uint8Array };
  const pixels = new Uint8Array(wide * deep * 4);
  for (let j = 0, k = 0; j < deep; j++)
    for (let i = 0; i < wide; i++, k += 4) {
      const turn = (2 * Math.PI * j) / deep;
      const late = 14 * Math.sin(turn + 1) + 9 * Math.sin(3 * turn);
      const strong = gust((i / wide) * GUSTS_AGAIN + late);
      const blades = (data[(((j * 2) & 127) * deep + (i & 127)) * 4] as number) / 255;
      const light = smooth((strong - 0.05) / 0.45) * (0.35 + 0.65 * blades);
      pixels.fill(Math.min(255, 255 * light), k, k + 3);
      pixels[k + 3] = 255;
    }
  ragged.dispose();
  const picture = new DataTexture(pixels, wide, deep);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.minFilter = picture.magFilter = LinearFilter;
  picture.needsUpdate = true;
  return picture;
}
