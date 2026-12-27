import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { scatter } from './places.ts';

/**
 * Round billows with sharp creases between them, as heights on a square of `size` by `size` places that goes on at its edges.
 * There are billows of several sizes on top of each other: how many side by side, and how high. `size` is a power of two.
 */
export function billows(size: number, sizes: readonly (readonly [many: number, high: number])[]): Float32Array {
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
export function relief(size = 512, sizes: Parameters<typeof billows>[1] = ROUGH, steep = 3.6): DataTexture {
  const high = billows(size, sizes);
  const pixels = new Uint8Array(size * size * 4);
  const last = size - 1; // `size` is a power of two, so `& last` goes on at the other edge
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const row = j * size;
      const x = steep * ((high[row + ((i - 1) & last)] as number) - (high[row + ((i + 1) & last)] as number));
      const y = steep * ((high[((j - 1) & last) * size + i] as number) - (high[((j + 1) & last) * size + i] as number));
      const long = 127.5 / Math.sqrt(x * x + y * y + 1);
      pixels[k] = 127.5 + x * long;
      pixels[k + 1] = 127.5 + y * long;
      pixels[k + 2] = 127.5 + long;
      pixels[k + 3] = 255;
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
