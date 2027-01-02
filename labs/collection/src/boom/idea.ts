import type { SceneMaker } from '@nablara/lab/kit';
import { person } from '@nablara/scene/pieces';
import { CRESTS, firstArrival, SOUND, type SourceParams, type SourceState } from '@nablara/sim/sound';
import { BoxGeometry, OrthographicCamera } from 'three';
import { closer } from '../shared/closer.ts';
import { jet } from '../shared/jet.ts';
import { rings } from '../shared/rings.ts';
import { EAR, FROM } from './places.ts';

/** One scene unit is 5 m. The plane flies at y = 0, and the listener stands below. */
const UNIT = 5;
const GROUND = -8 / UNIT;
/** How long the flash of the bang is seen, in the lab's own seconds. */
const FLASH = 0.025;
/** From here on, zooming in leads to one of the two. */
const START = 5;

const idea: SceneMaker<SourceParams, SourceState> = (kit) => {
  kit.light([-2, 4, 4]);
  const plane = kit.solid({ ink: jet() }, { edge: null });
  plane.scale.setScalar(0.9);
  kit.solid({ body: [new BoxGeometry(7.6, 0.06, 1.6).translate(0, GROUND - 0.03, 0)] });
  const listener = kit.solid({ ink: person({ hips: 0.972 }) }, { edge: null });
  listener.scale.setScalar(0.3);
  listener.position.y = GROUND;
  const waves = rings(kit, CRESTS, false);
  const edges = [kit.curve(1, 'push', 4), kit.curve(1, 'push', 4)];
  const [near, far] = [kit.color('field'), kit.color('ground')];
  // The bang, seen where and when it is heard.
  const burst = rings(kit, 3, false);
  const word = kit.label('Boom!', [0, Infinity, 0], true);
  const lead = closer(kit);
  return {
    draw(s, p) {
      const x = s.x / UNIT;
      // Who comes close gets to the plane or to the listener, whoever is nearer, and not into the air between them.
      if (!(kit.camera instanceof OrthographicCamera))
        lead(
          [0, 0.1, 0],
          [
            [Math.min(3.4, x - 0.4), 0, 0],
            [0, GROUND + 0.25, 0],
          ],
          START,
          () => 1.6,
        );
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
      const since = p.speed > 0.999 * SOUND ? s.time - firstArrival(p, FROM, EAR) : -1;
      const flash = since >= 0 && since < FLASH;
      burst.wipe();
      if (flash)
        for (let i = 0; i < 3; i++)
          burst.ring(EAR[0] / UNIT, EAR[1] / UNIT, 0.02, 0.12 + (since / FLASH) * 0.5 + i * 0.1, kit.color('push'));
      burst.show();
      word.set(EAR[0] / UNIT + 0.55, since >= 0 ? EAR[1] / UNIT + 0.2 : Infinity, 0);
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
