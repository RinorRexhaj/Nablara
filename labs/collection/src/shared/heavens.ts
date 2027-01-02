import type { Heaven, Point } from '@nablara/scene/pieces';
import { rowHeight, SKY, SkySolver, type SkyState } from '@nablara/sim/sky';
import { Color, Vector3 } from 'three';

const TURN = 2 * Math.PI;
/** The sky is worked out for every degree of the height of the Sun or the Moon. */
const STEP = Math.PI / 180;
/** The sky is worked out for so many directions all round, and for the heights of the solver. */
const AROUND = 48;
/** How far the eye opens as it gets dark, and against how much light at least. After that the night stays dark. */
const [OPEN, LEAST, SOFT] = [2.6, 0.02, 0.62];
/** How bright the light of the full moon is drawn, against that of the Sun. Really it is 400,000 times weaker. */
const MOONLIGHT = 0.008;
/** What the sky has at night without the Moon. */
const NIGHT: Point = [0.0006, 0.0009, 0.0019];

const empty = (): SkyState => ({ colour: new Float64Array(), sun: [], arrives: 0 });
const smooth = (from: number, to: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * The sky, the Sun and the Moon over a place, and all the light that they give, by day and by night. The colours are those that the lab
 * about the blue sky works out, for sunlight and, much weaker, for moonlight. Call `at` when one of the two has moved. It makes nothing new,
 * so that it can run many times a second.
 */
export class Heavens {
  /** The colour of the Sun, and of the Moon's light after its way through the air: red near the horizon. */
  readonly sun = new Color();
  /** Of the glow round the Sun. */
  readonly glow = new Color();
  readonly moon = new Color();
  /** How dark it is, from 0 by day to 1 in the night. */
  dark = 0;
  /** Toward the one that lights up land and sea now, how much of its light comes, 0 to 1, and in which colour. */
  readonly from = new Vector3(0, 1, 0);
  strength = 0;
  readonly light = new Color();
  /** What a white thing gets from the whole sky. */
  readonly around = new Color();
  private readonly solver = new SkySolver();
  /** The skies that were needed so far, one for each step of the height. In between, two are mixed. */
  private readonly skies = new Map<number, SkyState>();
  private readonly day = empty();
  private readonly night = empty();
  private readonly shown = new Float32Array((AROUND + 1) * SKY.rows * 3);
  private readonly color = new Color();
  private open = 1;

  /** The colour of the sky in a direction. It always gives the same object, so take over what is in it at once. */
  readonly heaven: Heaven = (high, round) => {
    const row = Math.min(SKY.rows - 1.001, Math.max(0, high / (Math.PI / 2)) ** (1 / 1.5) * (SKY.rows - 1));
    const column = (round / TURN - Math.floor(round / TURN)) * AROUND;
    const [r, c] = [Math.floor(row), Math.min(AROUND - 1, Math.floor(column))];
    const [up, on] = [row - r, column - c];
    const [a, b] = [(r * (AROUND + 1) + c) * 3, ((r + 1) * (AROUND + 1) + c) * 3];
    const [wa, wb, wc, wd] = [(1 - up) * (1 - on), (1 - up) * on, up * (1 - on), up * on];
    const { shown } = this;
    const part = (n: number) =>
      (shown[a + n] as number) * wa +
      (shown[a + n + 3] as number) * wb +
      (shown[b + n] as number) * wc +
      (shown[b + n + 3] as number) * wd;
    return this.color.setRGB(part(0), part(1), part(2));
  };

  /** `sun` and `moon` lead toward them, with a length of 1. `full` is the lit share of the Moon's face. */
  at(sun: Vector3, moon: Vector3, full: number): void {
    const [high, moonHigh] = [Math.asin(sun.y), Math.asin(moon.y)];
    // Lower than this, the Sun changes nothing any more.
    const day = this.look(this.day, Math.max(-0.26, high));
    const night = this.look(this.night, Math.max(-0.05, moonHigh));
    let most = 0;
    for (const v of day.colour) if (v > most) most = v;
    this.open = OPEN / Math.max(LEAST, most) ** SOFT;
    // Half a moon gives far less than half the light, because its ground lies in long shadows.
    const weak = MOONLIGHT * full ** 1.6 * smooth(-0.05, 0.12, moonHigh);
    const [toSun, toMoon] = [Math.atan2(sun.z, sun.x), Math.atan2(moon.z, moon.x)];
    for (let row = 0, k = 0; row < SKY.rows; row++)
      for (let i = 0; i <= AROUND; i++, k += 3) {
        const round = (i / AROUND) * TURN;
        for (let n = 0; n < 3; n++)
          this.shown[k + n] = this.eye(
            value(day.colour, row, round - toSun, n) +
              weak * value(night.colour, row, round - toMoon, n) +
              (NIGHT[n] as number),
          );
      }

    const [r = 0, g = 0, b = 0] = day.sun;
    const top = Math.max(r, g, b, 1e-6);
    // Far too bright for eye and film: white high up, and orange only where the air has taken most of it.
    const bright = (gain: number, v: number) => (1 - Math.exp(-gain * v)) / (1 - Math.exp(-gain * top));
    const gain = 6 + 24 * Math.min(1, 2 * top);
    this.sun.setRGB(bright(gain, r), bright(gain, g), bright(gain, b));
    this.glow.setRGB(bright(3, r), bright(3, g), bright(3, b));
    const [mr = 0, mg = 0, mb = 0] = night.sun;
    this.moon.setRGB(mr ** 0.7, mg ** 0.7, mb ** 0.7).multiplyScalar(1.12);
    this.dark = smooth(0.02, -0.16, high);

    // Only one of the two lights up the ground at a time. The Sun's light is gone before the Moon's begins, so nothing jumps.
    const sunny = smooth(0, 0.09, high);
    const moony = full ** 1.2 * smooth(0.01, 0.12, moonHigh) * smooth(-0.02, -0.14, high);
    this.from.copy(high > 0 ? sun : moon);
    this.strength = high > 0 ? sunny : moony;
    if (high > 0) this.light.setRGB(this.eye(1.3 * r), this.eye(1.3 * g), this.eye(1.3 * b));
    else this.light.copy(this.moon).multiply(COLD);

    // The mean of the sky over a level place. High parts of it count more.
    let [red, green, blue, all] = [0, 0, 0, 0];
    for (let row = 0; row + 1 < SKY.rows; row++) {
      const share = Math.sin(rowHeight(row + 1)) ** 2 - Math.sin(rowHeight(row)) ** 2;
      for (let i = 0; i < AROUND; i += 4) {
        const k = (row * (AROUND + 1) + i) * 3;
        red += share * (this.shown[k] as number);
        green += share * (this.shown[k + 1] as number);
        blue += share * (this.shown[k + 2] as number);
        all += share;
      }
    }
    this.around.setRGB(red / all, green / all, blue / all);
  }

  /** Bright things get lighter, and never brighter than 1. */
  private eye(light: number): number {
    return 1 - Math.exp(-this.open * light);
  }
  private look(into: SkyState, high: number): SkyState {
    const step = Math.floor(high / STEP);
    const [low, up] = [this.sky(step), this.sky(step + 1)];
    const share = high / STEP - step;
    const mix = (a = 0, b = 0) => a + (b - a) * share;
    if (into.colour.length !== low.colour.length) into.colour = new Float64Array(low.colour.length);
    for (let i = 0; i < low.colour.length; i++) into.colour[i] = mix(low.colour[i], up.colour[i]);
    for (let n = 0; n < 3; n++) into.sun[n] = mix(low.sun[n], up.sun[n]);
    return into;
  }
  private sky(step: number): SkyState {
    let made = this.skies.get(step);
    if (!made) {
      this.solver.reset({ sun: step * STEP, air: 1 }, 1);
      made = this.solver.read(empty());
      this.skies.set(step, made);
    }
    return made;
  }
}
const COLD = new Color(0.62, 0.72, 0.9);

/** From the solver's picture, whose column 0 is where the light comes from. */
function value(colour: Float64Array, row: number, turn: number, n: number): number {
  const column = (turn / TURN - Math.floor(turn / TURN)) * SKY.columns;
  const c = Math.min(SKY.columns - 1, Math.floor(column));
  const on = column - c;
  const at = (k: number) => colour[(row * SKY.columns + (k % SKY.columns)) * 3 + n] ?? 0;
  return at(c) * (1 - on) + at(c + 1) * on;
}
