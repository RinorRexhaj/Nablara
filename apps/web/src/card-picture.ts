import type { Place, Standpoint } from '@nablara/lab-charged-particle/opening';

/**
 * The picture of Earth on the lab's card, `stills/charged-particle-world.jpg`. On the way to the page of labs, the opening
 * page's own Earth moves to the card and becomes the one in the picture, so both have to look the same. These numbers are
 * used to take the picture (stills.ts), to turn the opening page's Earth (opening.ts) and to bring it there (arrive.ts).
 */
export const TAKEN_FROM: Standpoint = { side: -0.1, tilt: 0.4, distance: 7.196 };
/** Earth's edge in it, as shares of its width. The picture is square. */
export const EARTH_IN_PICTURE: Place = { x: 0.33, y: 0.467, radius: 0.2283 };
