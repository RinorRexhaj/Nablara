import type { SceneMaker } from '@nablara/lab/kit';
import { Balls } from '@nablara/scene/pieces';
import { type RingParams, type RingState, SITES } from '@nablara/sim/ice';
import { Color } from 'three';
import { Bonds } from '../shared/bonds.ts';

/** One bond is this long in the scene. */
const BOND = 0.118;

const idea: SceneMaker<RingParams, RingState> = (kit) => {
  kit.bench(-0.35, 2.8, 2.2, 0.4);
  const balls = kit.add(new Balls(SITES.length, new Color(1, 1, 1), 12));
  const bonds = kit.add(new Bonds(SITES.length * 2, 0.014, kit.color('shade')));
  const [settled, fresh] = [kit.color('field'), kit.color('push')];
  const paint = new Color();
  return {
    draw(s, _, time) {
      let [n, m] = [0, 0];
      for (const [i, { x, z, near }] of SITES.entries()) {
        const age = time - (s.since[i] ?? -9);
        const here = (s.ice[i] ?? 0) > 0.5;
        // New ones drop in from above. Those that leave fly off and fade away.
        if (!here && age > 1) continue;
        const y = here ? 0.5 * Math.max(0, 1 - age / 0.8) ** 2 : 0.6 * age;
        const size = here ? 0.052 : 0.052 * Math.max(0, 1 - age);
        balls.setColorAt(n, here && age < 3 ? paint.copy(fresh).lerp(settled, age / 3) : settled);
        balls.put(n++, x * BOND, y, z * BOND, size);
        if (!here) continue;
        for (const other of near) {
          const next = SITES[other];
          if (next && other > i && (s.ice[other] ?? 0) > 0.5 && time - (s.since[other] ?? -9) > 0.5 && age > 0.5)
            bonds.put(m++, x * BOND, 0, z * BOND, next.x * BOND, 0, next.z * BOND);
        }
      }
      balls.show(n);
      if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
      bonds.show(m);
    },
  };
};
export default idea;
