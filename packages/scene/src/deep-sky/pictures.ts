import { LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Texture } from 'three';

/** Far galaxies and star clusters all around, painted by assets/deep-sky/paint_sky.py. Nothing in them is a photo. */
const FILES = {
  /** What one would see from the middle of the galaxy M87. */
  m87: new URL('../../../../assets/deep-sky/m87.webp', import.meta.url).href,
  /** What one would see between two galaxies. */
  between: new URL('../../../../assets/deep-sky/between.webp', import.meta.url).href,
};
export type DeepSky = keyof typeof FILES;

const here = new Map<DeepSky, HTMLImageElement>();

/** Nobody waits longer than this for the picture, ms. */
const PATIENCE = 4000;

/** Waits for a scene and for the picture of its sky. If that gets lost or is late, the scene still comes. */
export async function withDeepSky<T>(name: DeepSky, scene: Promise<T>): Promise<T> {
  const image = new Image();
  image.src = FILES[name];
  const fetched = image.decode().then(
    () => here.set(name, image),
    () => {}, // the scene then has a plainer sky
  );
  await Promise.race([fetched, new Promise((late) => setTimeout(late, PATIENCE))]);
  return scene;
}

/** The picture, once `withDeepSky` has fetched it. Its middle is toward +x, and whoever asks for it disposes of it. */
export function deepSky(name: DeepSky): Texture | null {
  const image = here.get(name);
  if (!image) return null;
  const map = new Texture(image);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}
