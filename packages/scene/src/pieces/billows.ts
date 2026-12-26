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
