import { roughness, wavesOf } from '@nablara/sim/sea';

/** Metres in a unit of the real place. */
export const UNIT = 55;
/** The boat is drawn this large: half its length, in scene units. */
export const BOAT = 0.2;
/** The wind has blown over so much open water, m. That makes the waves of a day with a moderate breeze. */
export const FETCH = 20_000;
/** The waves that one sees one by one, in their real size, m. Smaller ones are ripples in a picture. */
export const WAVES = wavesOf({ wind: 6, fetch: FETCH, from: 5, to: 45, many: 20 }, 3);
export const ROUGH = roughness(6);
