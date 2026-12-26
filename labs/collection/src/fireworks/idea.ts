import type { SceneMaker } from '@nablara/lab/kit';
import { type ShellParams, type ShellState, STARS } from '@nablara/sim/burst';
import { CylinderGeometry } from 'three';

/** One scene unit is 45 m. The ground is at the bottom of the picture. */
const UNIT = 45;
const FLOOR = -1.95;
const X = -0.4;

const idea: SceneMaker<ShellParams, ShellState> = (kit) => {
  kit.bench(FLOOR, 2.8, 1.6, 0.4);
  kit.solid({ shade: [new CylinderGeometry(0.07, 0.07, 0.3, 20).translate(X, FLOOR + 0.15, 0)] });
  const shell = kit.ball(0.06, 'ink');
  const stars = kit.dots(STARS, 0.085, 'push');
  const tails = kit.moving(STARS, 'push', 0.55);
  const way = kit.path('plus', { width: 3 });
  return {
    begin(s) {
      way.restart();
      way.grow(X + (s.middle[0] ?? 0) / UNIT, FLOOR + (s.middle[1] ?? 0) / UNIT, 0);
    },
    step(s) {
      way.grow(X + (s.middle[0] ?? 0) / UNIT, FLOOR + (s.middle[1] ?? 0) / UNIT, 0);
    },
    draw(s, p) {
      const [x, y] = [X + (s.middle[0] ?? 0) / UNIT, FLOOR + (s.middle[1] ?? 0) / UNIT];
      way.reach(x, y, 0);
      shell.visible = !s.burst;
      shell.position.set(x, y, 0);
      tails.wipe();
      let n = 0;
      if (s.burst) {
        for (let i = 0; i < STARS; i++) {
          const at = (k: number) => s.stars[i * 6 + k] ?? 0;
          const [sx, sy, sz] = [X + at(0) / UNIT, FLOOR + at(1) / UNIT, at(2) / UNIT];
          if (sy < FLOOR + 0.02) continue;
          stars.put(n++, sx, sy, sz);
          const tail = Math.min(0.22, s.time - p.fuse) / UNIT;
          tails.line(sx, sy, sz, sx - at(3) * tail, sy - at(4) * tail, sz - at(5) * tail);
        }
      }
      stars.show(n);
      tails.show();
    },
  };
};
export default idea;
