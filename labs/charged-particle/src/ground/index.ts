import { cloudPicture } from './air.ts';
import { prepareLand, snowPicture } from './lake.ts';

export { fetchLand } from './lake.ts';
/** The northern lights from the ground. It is fetched once a particle has landed, so the lab opens as fast as without it. */
export { GroundModel } from './model.ts';
export { GROUND } from './words.tsx';

/** Paints what takes long, while the learner still watches the lights from space. The ground comes first. */
export async function paintAhead(): Promise<void> {
  await snowPicture.begin();
  await prepareLand();
  await cloudPicture.begin();
}
