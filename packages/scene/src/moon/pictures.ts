/** Pictures of the real Moon, made by assets/moon/build_moon.py from maps by NASA. */
const FILES = {
  /** The colours of its ground. */
  moon: new URL('../../../../assets/moon/moon.webp', import.meta.url).href,
  /** How its ground slopes: the upper half toward the east, the lower half toward the north. */
  relief: new URL('../../../../assets/moon/relief.webp', import.meta.url).href,
};
/** What a page with the real Moon says about it. NASA asks to be named. */
export const MOON_IS =
  'The Moon’s seas and craters lie where they really are, by maps from NASA’s Scientific Visualization Studio. The craters are shaded more strongly than they look from Earth.';
export type MoonPicture = keyof typeof FILES;

const here = new Map<MoonPicture, HTMLImageElement>();

/** The picture, once `withMoon` has fetched it. Without it, the Moon is a plain ball that is still lit as it should be. */
export const moonPicture = (name: MoonPicture): HTMLImageElement | null => here.get(name) ?? null;

/** Nobody waits longer than this for the pictures, ms. */
const PATIENCE = 4000;

/** Waits for a scene and for the pictures of its Moon. If one gets lost or is late, the scene still comes. */
export async function withMoon<T>(scene: Promise<T>): Promise<T> {
  const fetched = (Object.keys(FILES) as MoonPicture[]).map(async (name) => {
    const image = new Image();
    image.src = FILES[name];
    await image.decode();
    here.set(name, image);
  });
  await Promise.race([Promise.allSettled(fetched), new Promise((late) => setTimeout(late, PATIENCE))]);
  return scene;
}
