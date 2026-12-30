import type { SceneMaker } from '@nablara/lab/kit';
import { type Pair, type PassingParams, STARS } from '@nablara/sim/galaxies';
import { closer } from '../shared/closer.ts';
import { framingOfIdea, U } from './framing.ts';
import galaxies from './index.ts';

/** 50,000 light years. */
const SQUARE = 15.33 / U;

/** How far away the camera stands at first. */
const START = 1.9 / Math.tan((17 * Math.PI) / 180);

const idea: SceneMaker<PassingParams, Pair> = (kit) => {
  kit.bench(-0.95, 7 * SQUARE, 5 * SQUARE, SQUARE);
  const both = [kit.dots(STARS, 0.05, 'field'), kit.dots(STARS, 0.05, 'plus')];
  const middles = [kit.ball(0.07, 'field', { detail: 24 }), kit.ball(0.07, 'plus', { detail: 24 })];
  const lead = closer(kit);
  let zoomed = 0;
  return {
    draw(s, p) {
      const place = (n: number) =>
        [(s.cores[n * 6] ?? 0) / U, (s.cores[n * 6 + 2] ?? 0) / U, -(s.cores[n * 6 + 1] ?? 0) / U] as const;
      const { back, look } = framingOfIdea(s, p.mass, galaxies.idea.views[kit.view], kit.room);
      kit.standBack(back, zoomed);
      zoomed = lead(look, [place(0), place(1)], (kit.view === 1 ? 10 : START) * back, () => 1.3);
      for (const [n, dots] of both.entries()) {
        for (let i = 0; i < STARS; i++) {
          const at = (n * STARS + i) * 6;
          dots.put(i, (s.stars[at] ?? 0) / U, (s.stars[at + 2] ?? 0) / U, -(s.stars[at + 1] ?? 0) / U);
        }
        // A lighter galaxy has fewer stars.
        dots.show(n ? Math.round(STARS * Math.min(1, 0.25 + 0.75 * p.mass)) : STARS);
        const middle = middles[n];
        middle?.position.set(...place(n));
        middle?.scale.setScalar(n ? Math.cbrt(p.mass) : 1);
      }
    },
  };
};
export default idea;
