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
/** The buoy lies toward −z, and so does the wind. The start and the buoy are this far from the middle. */
export const MIDDLE = 110 / UNIT;

/** How far the view goes along with a place outside a stretch from −half to half. It gets one unit ahead, so the boat comes away from the edge. */
const beyond = (v: number, half: number) => {
  const out = Math.max(0, Math.abs(v) - half);
  return Math.sign(v) * (out + Math.min(1, out));
};
/** Where the view from above looks. It stands still all the way from the start to the buoy, and goes along only farther out. */
export const farOut = (x: number, z: number): [number, number, number] => [beyond(x, 2.4), 0, beyond(z, MIDDLE + 0.1)];
