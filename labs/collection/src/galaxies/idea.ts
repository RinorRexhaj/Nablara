import type { SceneMaker } from '@nablara/lab/kit';
import { type Pair, type PassingParams, STARS } from '@nablara/sim/galaxies';

/** Kiloparsecs in one unit of the scene. */
const U = 32;
/** 50,000 light years. */
const SQUARE = 15.33 / U;

const idea: SceneMaker<PassingParams, Pair> = (kit) => {
  kit.bench(-0.95, 7 * SQUARE, 5 * SQUARE, SQUARE);
  const both = [kit.dots(STARS, 0.05, 'field'), kit.dots(STARS, 0.05, 'plus')];
  const middles = [kit.ball(0.07, 'field', { detail: 24 }), kit.ball(0.07, 'plus', { detail: 24 })];
  return {
    draw(s, p) {
      for (const [n, dots] of both.entries()) {
        for (let i = 0; i < STARS; i++) {
          const at = (n * STARS + i) * 6;
          dots.put(i, (s.stars[at] ?? 0) / U, (s.stars[at + 2] ?? 0) / U, -(s.stars[at + 1] ?? 0) / U);
        }
        // A lighter galaxy has fewer stars.
        dots.show(n ? Math.round(STARS * Math.min(1, 0.25 + 0.75 * p.mass)) : STARS);
        const core = n * 6;
        const middle = middles[n];
        middle?.position.set((s.cores[core] ?? 0) / U, (s.cores[core + 2] ?? 0) / U, -(s.cores[core + 1] ?? 0) / U);
        middle?.scale.setScalar(n ? Math.cbrt(p.mass) : 1);
      }
    },
  };
};
export default idea;
