/** Pictures of the real Earth, made by assets/earth/build_earth.py from maps by NASA and NOAA. */
const FILES = {
  /** Terrain, with light deserts and ice and dark forests. The middle grey is plain land. */
  relief: new URL('../../../../assets/earth/relief.webp', import.meta.url).href,
  /** The lights of cities by night. */
  lights: new URL('../../../../assets/earth/lights.webp', import.meta.url).href,
  /** What the space station flies over, seen from straight above. */
  below: new URL('../../../../assets/earth/below.webp', import.meta.url).href,
};
/** What a page with the real Earth says about it. NASA asks to be named. */
export const EARTH_IS =
  'Earth’s land is kept grey, and its mountains are shaded more strongly than they look from space. The maps are by NASA Earth Observatory and NOAA.';
export const CITIES_ARE = 'The lights of cities by night are from 2016.';
export type EarthPicture = keyof typeof FILES;

const here = new Map<EarthPicture, HTMLImageElement>();

/** The picture, once `withEarth` has fetched it. Without it, Earth is drawn from its outlines alone. */
export const earthPicture = (name: EarthPicture): HTMLImageElement | null => here.get(name) ?? null;

/** Nobody waits longer than this for the pictures, ms. Then Earth is drawn from its outlines alone. */
const PATIENCE = 4000;

/** Waits for a scene and for the pictures that its Earth needs. If one gets lost or is late, the scene still comes. */
export async function withEarth<T>(
  scene: Promise<T>,
  names: readonly EarthPicture[] = ['relief', 'lights'],
): Promise<T> {
  const fetched = names.map(async (name) => {
    const image = new Image();
    image.src = FILES[name];
    await image.decode();
    here.set(name, image);
  });
  await Promise.race([Promise.allSettled(fetched), new Promise((late) => setTimeout(late, PATIENCE))]);
  return scene;
}
