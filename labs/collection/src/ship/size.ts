import { SWELL } from '@nablara/sim/float';
import { wavesOf } from '@nablara/sim/sea';

/** What the camera looks at in the tank of "The idea", in units of its scene. */
export const MIDDLE = -0.8;
/** Metres in a unit of the real place. */
export const UNIT = 40;
/** Simulated seconds in a real one. The drawn small waves keep their real speed. */
export const PACE = 6;

/** The solver's wave, as the sea wants it: radians per metre to the right and toward the bow. */
export const ALONG = [(2 * Math.PI) / SWELL.long, 0] as const;
/** Half its height, m, and where it is, for a wave this high that the solver has brought this far. It is `swellAt`, written for the sea. */
export const swellNow = (waves: number, wave: number): [size: number, turn: number] => [-waves / 2, -wave];

/** The wind of the small waves, m/s. They are only drawn. The solver's waves come from a storm far away, and run under them. */
export const WIND = 6;
/**
 * The small waves that one sees one by one, in their real size, m. They are the same at every setting, and all are shorter than the ship is
 * wide. So they can't tilt it, and nobody takes them for the waves that do. They run to the right too.
 */
export const SMALL = wavesOf({ wind: WIND, fetch: 20_000, from: 7, to: 45, many: 20 }, 5).map(
  ({ kx, ky, ...wave }) => ({
    ...wave,
    kx: -ky,
    kz: kx,
  }),
);
