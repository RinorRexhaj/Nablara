import {
  AddOperation,
  Color,
  CubeTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  Vector2,
} from 'three';
import { billows, relief } from '../pieces/index.ts';

/** What the water shows: the sky straight up and at the horizon, the hills around it, and its own colour from above. */
export interface WaterColors {
  top: string;
  edge: string;
  hills: string;
  deep: string;
}
/** A summer day. */
export const DAY: WaterColors = { top: '#4f8fd0', edge: '#a9c9e0', hills: '#54733f', deep: '#23586a' };
/** Under a thundercloud. */
export const STORM: WaterColors = { top: '#6d777e', edge: '#a8b3b9', hills: '#3f4d3a', deep: '#6f93a1' };

/** The hills around a lake reach this far up, as a share of the way to straight up. */
const LOW_HILLS = 0.06;
/** Small waves lean every way, so among the hills one sees mostly sky. This is what is left of the hills. */
const OF_THE_HILLS = 0.3;
/** Seen from straight above, water mirrors this share of the light, and all of it at the lowest angles. */
const FROM_ABOVE = 0.03;
/** The waves, and the patches of calm and ruffled water, start again after so many seconds. */
const [WAVES, PATCHES] = [26, 95];

/**
 * Still water with small waves: the lower one looks, the more of the sky it shows, as real water does. The sky in it is painted, and
 * the waves are drawn, not computed.
 */
export class Water extends MeshLambertMaterial {
  private readonly waves: Texture = relief(
    256,
    [
      [5, 1],
      [11, 0.6],
      [23, 0.3],
    ],
    3,
  );
  private readonly patches: Texture = patches();

  constructor(colors: WaterColors) {
    super({ color: colors.deep, combine: AddOperation, reflectivity: 1 });
    this.normalMap = this.waves;
    this.normalScale = new Vector2(0.28, 0.28);
    this.map = this.patches;
    this.patches.repeat.set(0.21, 0.34);
    this.envMap = painted(colors);
    this.addEventListener('dispose', () => {
      for (const picture of [this.waves, this.patches, this.envMap]) picture?.dispose();
    });
  }

  /** Where the waves are after so many seconds. The patches drift more slowly and another way, or it all looks like a belt. */
  flow(time: number): void {
    this.waves.offset.set((time / WAVES) % 1, (time / WAVES / 2) % 1);
    this.patches.offset.set(-((time / PATCHES) % 1), (time / PATCHES) % 1);
  }
}

/**
 * The sky over low hills, all the way round, as bright as water mirrors it. How much it mirrors depends only on how low one looks, and
 * that decides which part of the sky one sees in it. So the two go into one picture. three.js would need about 45 draws to get a
 * picture ready for its own shiny material, all in the first frame. This one is used as it is.
 */
function painted({ top, edge, hills }: WaterColors, size = 32): Texture {
  const [up, far, low] = [top, edge, hills].map((hex) => new Color(hex)) as [Color, Color, Color];
  low.lerp(far, 1 - OF_THE_HILLS);
  const color = new Color();
  const side = (way: (s: number, t: number) => [x: number, y: number, z: number]) => {
    const pixels = new Uint8Array(size * size * 4).fill(255);
    for (let j = 0, k = 0; j < size; j++)
      for (let i = 0; i < size; i++, k += 4) {
        const [x, y, z] = way(((i + 0.5) / size) * 2 - 1, ((j + 0.5) / size) * 2 - 1);
        const rise = Math.abs(y) / Math.hypot(x, y, z); // a wave that leans away shows the water behind it, which shows the sky
        const share = (2 / Math.PI) * Math.asin(rise);
        const round = Math.atan2(z, x);
        if (share < LOW_HILLS * (1 + 0.5 * Math.sin(3 * round) + 0.3 * Math.sin(7 * round))) color.copy(low);
        else color.copy(far).lerp(up, Math.min(1, share * 1.5) ** 0.7);
        color.multiplyScalar(FROM_ABOVE + (1 - FROM_ABOVE) * (1 - rise) ** 5).convertLinearToSRGB();
        pixels.set(
          color.toArray().map((v) => Math.round(255 * v)),
          k,
        );
      }
    const picture = new DataTexture(pixels, size, size);
    picture.needsUpdate = true;
    return picture;
  };
  const sky = new CubeTexture([
    side((s, t) => [1, -t, -s]),
    side((s, t) => [-1, -t, s]),
    side((s, t) => [s, 1, t]),
    side((s, t) => [s, -1, -t]),
    side((s, t) => [s, -t, 1]),
    side((s, t) => [-s, -t, -1]),
  ]);
  sky.colorSpace = SRGBColorSpace;
  sky.magFilter = sky.minFilter = LinearFilter;
  sky.generateMipmaps = false;
  sky.needsUpdate = true;
  return sky;
}

/** Broad patches where the wind ruffles the water, a little paler than the calm ones. They go on at all edges. */
function patches(size = 128): Texture {
  const high = billows(size, [
    [2, 1],
    [5, 0.5],
    [12, 0.22],
  ]);
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let k = 0; k < size * size; k++) pixels.fill(120 + 135 * (high[k] as number), 4 * k, 4 * k + 3);
  const picture = new DataTexture(pixels, size, size);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}
