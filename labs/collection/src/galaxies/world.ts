import type { SceneMaker } from '@nablara/lab/kit';
import { type NeighboursParams, NeighboursSolver, type Pair, STARS } from '@nablara/sim/galaxies';
import { Color } from 'three';

/** 100,000 light years, in the solver's unit. */
const SCALE = 30.66;
/** Distance of the Sun from the middle of our galaxy. */
const SUN = 8.2;

const world: SceneMaker<NeighboursParams, Pair> = (kit) => {
  kit.stars(500);
  const [cool, warm] = [new Color('#9cc4ff'), new Color('#ffcf9a')];
  const both = [
    kit.dots(STARS, 0.05, cool, { soft: true, opacity: 0.95 }),
    kit.dots(STARS, 0.05, warm, { soft: true, opacity: 0.95 }),
  ];
  const glows = [kit.shine(1, cool, 0.55), kit.shine(1, warm, 0.6)];
  const sun = kit.dots(1, 0.13, 'push');
  const names = [kit.label('Our galaxy', [0, 0, 0]), kit.label('Andromeda', [0, 0, 0])];
  const bar = kit.moving(3, 'soft');
  const long = kit.label('100,000 light years', [0, 0, 0]);
  /** The star that starts where the Sun is. */
  let ours = 0;
  return {
    begin(s) {
      let best = Number.POSITIVE_INFINITY;
      for (let i = 0; i < STARS; i++) {
        const off = Math.abs(Math.hypot(...[0, 1, 2].map((k) => (s.stars[i * 6 + k] ?? 0) - (s.cores[k] ?? 0))) - SUN);
        if (off < best) [best, ours] = [off, i];
      }
    },
    draw(s) {
      // The picture zooms in as they come closer.
      const zoom = 2.25 / (0.55 * s.apart + 58);
      const at = (list: ArrayLike<number>, i: number) =>
        [(list[i] ?? 0) * zoom, (list[i + 2] ?? 0) * zoom, -(list[i + 1] ?? 0) * zoom] as const;
      for (const [n, dots] of both.entries()) {
        for (let i = 0; i < STARS; i++) dots.put(i, ...at(s.stars, (n * STARS + i) * 6));
        dots.show();
        const [x, y, z] = at(s.cores, n * 6);
        const wide = (n ? 26 : 17) * zoom;
        glows[n]?.position.set(x, y, z);
        glows[n]?.scale.setScalar(Math.max(0.16, wide));
        names[n]?.set(x, NeighboursSolver.merged(s) || s.apart < 25 ? -99 : y + (n ? 34 : 19) * zoom + 0.12, z);
      }
      sun.put(0, ...at(s.stars, ours * 6));
      sun.show();
      const [y, half] = [-1.42, (SCALE * zoom) / 2];
      bar.wipe();
      bar.line(1.75 - half, y, 0, 1.75 + half, y, 0);
      for (const side of [-1, 1]) bar.line(1.75 + side * half, y - 0.04, 0, 1.75 + side * half, y + 0.04, 0);
      bar.show();
      long.set(1.75, y + 0.13, 0);
    },
  };
};
export default world;
