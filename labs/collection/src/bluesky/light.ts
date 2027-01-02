import type { Heaven } from '@nablara/scene/pieces';
import { rowHeight, SKY, type SkyParams, type SkyState } from '@nablara/sim/sky';
import { Color } from 'three';

type Rgb = readonly [r: number, g: number, b: number];
const each = (make: (n: number) => number): Rgb => [make(0), make(1), make(2)];

/** How far the eye opens while there is no air. The sky is black then, but beach and sea lie in bright sunlight. */
const IN_SUNLIGHT = 1.6;

/** What the solver worked out, as an eye sees it. Everything in the scene takes its light from here: the sky, the sun, the sea and the beach. */
export interface Seen {
  /** The colour of the sky in every direction. */
  heaven: Heaven;
  /** The sun itself, far too bright for eye and film: white high up, and orange only where the air has taken most of it. And the glow round it. */
  sun: Color;
  glow: Color;
  /** Bright things get lighter, and never brighter than 1. `share` says how much of the light on a white thing comes back. */
  shown(light: Rgb): Color;
  /** The light on level ground, straight from the sun and from the whole sky. A white ground would look as bright as the sky with that number. */
  straight: Rgb;
  around: Rgb;
}

/**
 * Changes whenever the light does. The settings alone don't tell: right after a change, a frame or two still show a mixture of the old
 * light and the new one, and the scene must not keep that.
 */
export function lightNow(s: Readonly<SkyState>, p: Readonly<SkyParams>): string {
  const light = [s.arrives, ...s.sun, s.colour[0] ?? 0, s.colour[2] ?? 0, s.colour.at(-1) ?? 0];
  return [p.sun, p.air, p.round ?? 0, ...light.map((v) => v.toFixed(6))].join(' ');
}

/** `toward` is where the sun stands, from the x axis toward the z axis, and `high` how high, both in radians. */
export function seen(s: Readonly<SkyState>, high: number, toward: number): Seen {
  const { rows, columns } = SKY;
  // Eyes and cameras open up as it gets dark.
  let most = 0;
  for (const v of s.colour) most = Math.max(most, v);
  const open = most > 0 ? 2.6 / Math.max(0.12, most) ** 0.62 : IN_SUNLIGHT;
  const at = (row: number, column: number, n: number) => s.colour[(row * columns + (column % columns)) * 3 + n] ?? 0;
  const shown = (light: Rgb) => new Color(...each((n) => 1 - Math.exp(-open * light[n as 0 | 1 | 2])));

  const heaven: Heaven = (up, round) => {
    // The rows get closer toward the horizon, as in `rowHeight`.
    const row = Math.min(rows - 1, Math.max(0, (up / (Math.PI / 2)) ** (1 / 1.5) * (rows - 1)));
    const column = ((((round - toward) / (2 * Math.PI)) % 1) + 1) * columns;
    const [r, c] = [Math.min(rows - 2, Math.floor(row)), Math.floor(column)];
    const [above, on] = [row - r, column - c];
    return shown(
      each(
        (n) =>
          (at(r, c, n) * (1 - on) + at(r, c + 1, n) * on) * (1 - above) +
          (at(r + 1, c, n) * (1 - on) + at(r + 1, c + 1, n) * on) * above,
      ),
    );
  };

  // The solver's colours are per unit of sunlight, spread over the whole ball of directions. So sunlight itself counts four times on a
  // white thing that faces it, and the sky what comes from its half of the ball, less the lower it stands.
  const [r = 0, g = 0, b = 0] = s.sun;
  const straight = each((n) => 4 * ([r, g, b][n] as number) * Math.max(0.02, Math.sin(high)));
  const around = each((n) => {
    let sum = 0;
    for (let row = 0; row + 1 < rows; row++) {
      const [low, top] = [rowHeight(row), rowHeight(row + 1)];
      let mean = 0;
      for (let c = 0; c < columns; c++) mean += (at(row, c, n) + at(row + 1, c, n)) / 2 / columns;
      sum += mean * (Math.sin(top) ** 2 - Math.sin(low) ** 2);
    }
    return sum;
  });
  const top = Math.max(r, g, b, 1e-6);
  const bright = (gain: number) =>
    new Color(...each((n) => (1 - Math.exp(-gain * ([r, g, b][n] as number))) / (1 - Math.exp(-gain * top))));
  return { heaven, sun: bright(6 + 24 * Math.min(1, 2 * top)), glow: bright(3), shown, straight, around };
}
