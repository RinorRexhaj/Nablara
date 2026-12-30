import type { Heaven, Point } from '@nablara/scene/pieces';
import { SKY, SkySolver, scattered } from '@nablara/sim/sky';
import { Color } from 'three';

/** How far the eye opens. It is as in a photograph that shows the land well. */
const OPEN = 5;
/** Film makes colours stronger than they are, and people are used to that. 1 would be the bare result. */
const FILM = 1.1;
/** What the ozone high up leaves of red and green light, by eye, for the labs that are painted with light that was scattered once. Low over
 * the horizon it doesn't show, so there all the red stays. */
const [RED, GREEN] = [0.68, 0.93];
/** Haze that lies low over the land: it halves about this high up, as a sine. Dust and drops make it, so it isn't blue. */
const LOW_HAZE = 0.05;
/** The bright veil around the sun, and how wide it is, in radians. It comes from the same dust and drops. */
const [VEIL, WIDE] = [0.45, 0.24];
const WARM = new Color(1, 0.97, 0.9);

/**
 * The sky on a clear day, as the lab about the blue sky works it out: sunlight that the air has scattered, blue light the most.
 * That is brighter near the sun and deepest at a right angle to it. The drawn `haze` covers the horizon, and `mist` says how high it
 * reaches, as a sine. With `whole`, the ozone and all rounds of scattering are worked out too, as a low sun needs it. The older labs have a
 * high sun and were painted without: there light is scattered once, and the ozone is by eye.
 */
export function clearSky([x, y, z]: Point, haze: Color, { mist = LOW_HAZE, whole = false } = {}): Heaven {
  const sun = Math.atan2(y, Math.hypot(x, z));
  const solver = new SkySolver(whole ? {} : { ozone: 0, often: false });
  solver.reset({ sun, air: 1 }, 1);
  const { colour } = solver.read({ colour: new Float64Array(), sun: [], arrives: 0 });
  const { rows, columns } = SKY;
  const toward = Math.atan2(z, x);
  const at = (row: number, column: number, n: number) => colour[(row * columns + (column % columns)) * 3 + n] ?? 0;
  return (high, round) => {
    // The rows get closer toward the horizon, as in `rowHeight`.
    const row = Math.min(rows - 1.001, (high / (Math.PI / 2)) ** (1 / 1.5) * (rows - 1));
    const column = ((((round - toward) / (2 * Math.PI)) % 1) + 1) * columns;
    const [r, c] = [Math.floor(row), Math.floor(column)];
    const [up, on] = [row - r, column - c];
    const [red, green, blue] = [0, 1, 2].map((n) => {
      const below = at(r, c, n) * (1 - on) + at(r, c + 1, n) * on;
      const above = at(r + 1, c, n) * (1 - on) + at(r + 1, c + 1, n) * on;
      return below * (1 - up) + above * up;
    }) as [number, number, number];
    // Bright places get lighter without losing their colour.
    const most = Math.max(red, green, blue);
    const [much, share] = [1 - Math.exp(-OPEN * most), (v: number) => (v / most) ** FILM];
    const cosine = Math.sin(high) * Math.sin(sun) + Math.cos(high) * Math.cos(sun) * Math.cos(round - toward);
    const veil = VEIL * Math.exp(-Math.acos(Math.min(1, Math.max(-1, cosine))) / WIDE);
    const ozone = whole ? 0 : Math.min(1, 2 * Math.sin(high));
    return new Color((1 - (1 - RED) * ozone) * share(red), (whole ? 1 : GREEN) * share(green), share(blue))
      .multiplyScalar(much)
      .lerp(WARM, veil)
      .lerp(haze, 0.5 ** (Math.sin(high) / mist));
  };
}

/** The light of the sun itself after its way through the air and the ozone, as bright in its strongest colour as white light. */
export function sunlightFrom([x, y, z]: Point): Color {
  const solver = new SkySolver();
  solver.reset({ sun: Math.atan2(y, Math.hypot(x, z)), air: 1 }, 1);
  const [r = 1, g = 1, b = 1] = solver.read({ colour: new Float64Array(), sun: [], arrives: 0 }).sun;
  return new Color(r, g, b).multiplyScalar(1 / Math.max(r, g, b));
}

/**
 * How land looks from far away: its own light fades on the way, and the light of the air comes on top. Both go faster for blue
 * light than for red, by the same rule as in the sky. `far` is 1 where a third of its green light is left.
 */
export function throughAir(land: Color, haze: Color, far: number): Color {
  const [r, g, b] = [610, 550, 465].map((nm) => Math.exp(-far * scattered(nm))) as [number, number, number];
  return new Color(land.r * r + haze.r * (1 - r), land.g * g + haze.g * (1 - g), land.b * b + haze.b * (1 - b));
}
