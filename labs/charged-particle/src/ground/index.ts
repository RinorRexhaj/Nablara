import { cloudPicture } from './air.ts';
import { snowPicture } from './lake.ts';

/** The northern lights from the ground. It is fetched once a particle has landed, so the lab opens as fast as without it. */
export { GroundModel } from './model.ts';
export { fetchLand } from './scene.ts';
export { GROUND } from './words.tsx';

/** Paints what takes long, while the learner still watches the lights from space. The ground comes first. */
export const paintAhead = (): Promise<void> => snowPicture.begin().then(() => cloudPicture.begin());
