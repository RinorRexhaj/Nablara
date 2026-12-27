import type { SceneMaker } from '@nablara/lab/kit';
import { person } from '@nablara/scene/pieces';
import { CRESTS, SOUND, type SourceParams, type SourceState } from '@nablara/sim/sound';
import { BoxGeometry } from 'three';
import { jet } from '../shared/jet.ts';
import { rings } from '../shared/rings.ts';

/** One scene unit is 5 m. The plane flies at y = 0, and the listener stands below. */
const UNIT = 5;
const GROUND = -8 / UNIT;

const idea: SceneMaker<SourceParams, SourceState> = (kit) => {
  kit.light([-2, 4, 4]);
  const plane = kit.solid({ ink: jet() }, { edge: null });
  plane.scale.setScalar(0.9);
  kit.solid({ body: [new BoxGeometry(7.6, 0.06, 1.6).translate(0, GROUND - 0.03, 0)] });
  const listener = kit.solid({ ink: person() }, { edge: null });
  listener.scale.setScalar(0.3);
  listener.position.y = GROUND;
  const waves = rings(kit, CRESTS, false);
  const edges = [kit.curve(1, 'push', 4), kit.curve(1, 'push', 4)];
  const [near, far] = [kit.color('field'), kit.color('ground')];
  return {
    draw(s, p) {
      const x = s.x / UNIT;
      plane.position.x = x - 0.4;
      waves.wipe();
      for (let i = 0; i < Math.min(CRESTS, s.sent); i++) {
        const [from, at] = [(s.crests[i * 2] ?? 0) / UNIT, s.crests[i * 2 + 1] ?? 0];
        const r = ((s.time - at) * SOUND) / UNIT;
        if (r > 0 && r < 8)
          waves.ring(
            from,
            0,
            0,
            r,
            near.clone().lerp(far, Math.min(0.85, r / 8)),
            (a, b) => b > GROUND && b < 2.2 && Math.abs(from + a) < 4.2,
          );
      }
      waves.show();
      // The edge that all waves touch: from the plane back to where the first wave touches it.
      const mach = p.speed / SOUND;
      const first = (s.time * SOUND) / UNIT;
      for (const [n, edge] of edges.entries()) {
        edge.visible = mach > 1.02;
        if (!edge.visible) continue;
        const half = Math.asin(1 / mach);
        const up = n ? 1 : -1;
        // It ends at the first wave, and at the ground.
        const long = Math.min(first / Math.tan(half), (n ? 2.2 : -GROUND) / Math.sin(half));
        edge.through([x, 0, 0.01, x - long * Math.cos(half), up * long * Math.sin(half), 0.01]);
      }
    },
  };
};
export default idea;
