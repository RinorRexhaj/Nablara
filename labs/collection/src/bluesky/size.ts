import { roughness, wavesOf } from '@nablara/sim/sea';

/** Where the sun stands along the horizon at first, as on a compass: 0 is north, and the x axis. The first view looks west, a little to its left. */
export const TOWARD = (287 * Math.PI) / 180;
/** So high above the sea is what the camera looks at. */
export const EYES = 2.1;
/** A light wind over a bay, m/s. */
const WIND = 3.5;
/** The waves that one sees one by one, m. They are only drawn, and low enough for the beach. */
export const WAVES = wavesOf({ wind: WIND, fetch: 1_500, from: 0.7, to: 6, many: 20 }, 4).map(({ ky, ...wave }) => ({
  ...wave,
  kz: -ky,
}));
export const ROUGH = roughness(WIND);
/** Where the palm stands on the beach, m: to one side, so that it doesn't cover the sun at first. */
export const PALM = [-2.7, -0.5] as const;
