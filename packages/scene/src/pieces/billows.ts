import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { finish } from './ahead.ts';
import { scatter } from './places.ts';

/** After so many rows, a picture painted ahead lets the page draw. */
const ROWS = 32;

/**
 * Round billows with sharp creases between them, as heights on a square of `size` by `size` places that goes on at its edges.
 * There are billows of several sizes on top of each other: how many side by side, and how high. `size` is a power of two.
 */
export const billows = (size: number, sizes: Billows): Float32Array => finish(billowing(size, sizes));

/** How many billows side by side, and how high. */
export type Billows = readonly (readonly [many: number, high: number])[];

/** The same in small pieces of work, for a picture that is painted ahead. */
export function* billowing(size: number, sizes: Billows): Generator<void, Float32Array> {
  const heights = new Float32Array(size * size);
  const [left, right, part] = [new Uint16Array(size), new Uint16Array(size), new Float32Array(size)];
  for (const [n, [many, high]] of sizes.entries()) {
    // A small grid of random heights. The places between its points are filled in smoothly.
    const points = new Float32Array(many * many);
    for (let k = 0; k < points.length; k++) points[k] = scatter(k, 80 + n);
    for (let i = 0; i < size; i++) {
      const at = (i / size) * many;
      const t = at % 1;
      left[i] = at;
      right[i] = (Math.floor(at) + 1) % many;
      part[i] = t * t * (3 - 2 * t);
    }
    for (let j = 0, k = 0; j < size; j++) {
      if (j % ROWS === 0) yield;
      const [low, up, b] = [many * (left[j] as number), many * (right[j] as number), part[j] as number];
      for (let i = 0; i < size; i++, k++) {
        const p = left[i] as number;
        const q = right[i] as number;
        const a = part[i] as number;
        const near = (points[low + p] as number) * (1 - a) + (points[low + q] as number) * a;
        const far = (points[up + p] as number) * (1 - a) + (points[up + q] as number) * a;
        heights[k] = (heights[k] as number) + high * Math.abs(2 * (near * (1 - b) + far * b) - 1); // folded in the middle
      }
    }
  }
  return heights;
}

/** The heights below which these shares of all heights lie, as if they were sorted. Sorting a million takes too long at once. */
export function* levels(heights: Float32Array, shares: readonly number[]): Generator<void, number[]> {
  let [least, most] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const height of heights) {
    if (height < least) least = height;
    if (height > most) most = height;
  }
  yield;
  const bins = new Uint32Array(1024);
  const fine = (bins.length - 1) / (most - least || 1);
  for (const height of heights) (bins[Math.floor((height - least) * fine)] as number)++;
  yield;
  const found: number[] = [];
  for (const share of shares) {
    let before = Math.floor(share * (heights.length - 1));
    let bin = 0;
    while (before >= (bins[bin] as number)) before -= bins[bin++] as number;
    const inside = heights.filter((height) => Math.floor((height - least) * fine) === bin).sort();
    found.push(inside[before] as number);
    yield;
  }
  return found;
}

const ROUGH = [
  [11, 0.9],
  [23, 1],
  [47, 0.8],
  [97, 0.6],
  [193, 0.4],
] as const;
/**
 * A picture of small bumps for a sun to shine on, which goes on at its edges: clumps and stones of several `sizes`, `steep` high.
 * `size` is a power of two.
 */
export const relief = (size?: number, sizes?: Billows, steep?: number): DataTexture =>
  finish(relieving(size, sizes, steep));

/** The same in small pieces of work. */
export function* relieving(size = 512, sizes: Billows = ROUGH, steep = 3.6): Generator<void, DataTexture> {
  const high = yield* billowing(size, sizes);
  const pixels = new Uint8Array(size * size * 4);
  const last = size - 1; // `size` is a power of two, so `& last` goes on at the other edge
  for (let j = 0, k = 0; j < size; j++) {
    if (j % ROWS === 0) yield;
    const row = j * size;
    for (let i = 0; i < size; i++, k += 4) {
      const x = steep * ((high[row + ((i - 1) & last)] as number) - (high[row + ((i + 1) & last)] as number));
      const y = steep * ((high[((j - 1) & last) * size + i] as number) - (high[((j + 1) & last) * size + i] as number));
      const long = 127.5 / Math.sqrt(x * x + y * y + 1);
      pixels[k] = 127.5 + x * long;
      pixels[k + 1] = 127.5 + y * long;
      pixels[k + 2] = 127.5 + long;
      pixels[k + 3] = 255;
    }
  }
  const picture = new DataTexture(pixels, size, size);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 2;
  picture.needsUpdate = true;
  return picture;
}
