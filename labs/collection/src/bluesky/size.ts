import { roughness, wavesOf } from '@nablara/sim/sea';

/** The sun moves up and down over this place of the horizon, from the x axis toward the z axis: a little to the right of the picture's middle. */
export const TOWARD = -1.27;
/** So high above the sea are the eyes of the person on the beach, and what the camera looks at. */
export const EYES = 2.1;
/** A light wind over a bay, m/s. */
const WIND = 3.5;
/** The waves that one sees one by one, m. They are only drawn, and low enough for the beach. */
export const WAVES = wavesOf({ wind: WIND, fetch: 1_500, from: 0.7, to: 6, many: 20 }, 4).map(({ ky, ...wave }) => ({
  ...wave,
  kz: -ky,
}));
export const ROUGH = roughness(WIND);
