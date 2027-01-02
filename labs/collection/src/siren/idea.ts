import type { SceneMaker } from '@nablara/lab/kit';
import { person } from '@nablara/scene/pieces';
import { CRESTS, SOUND, type SourceParams, type SourceState } from '@nablara/sim/sound';
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group } from 'three';
import { rings } from '../shared/rings.ts';

/** One scene unit is 5 m. */
const UNIT = 5;

const idea: SceneMaker<SourceParams, SourceState> = (kit) => {
  kit.bench(0, 3.5, 2, 0.5);
  const car = kit.add(new Group());
  const wheels = [-0.14, 0.14].flatMap((x) =>
    [-0.11, 0.11].map((z) => new CylinderGeometry(0.06, 0.06, 0.04, 20).rotateX(Math.PI / 2).translate(x, 0.06, z)),
  );
  car.add(
    kit.solid({
      body: [
        new BoxGeometry(0.46, 0.12, 0.2).translate(0, 0.13, 0),
        new BoxGeometry(0.22, 0.1, 0.18).translate(-0.03, 0.23, 0),
      ],
      ink: wheels,
      push: [new ConeGeometry(0.08, 0.12, 20, 1, true).rotateX(Math.PI).translate(0, 0.33, 0)],
    }),
  );
  for (const side of [-1, 1]) {
    const one = kit.solid({ ink: person({ hips: 0.972 }) }, { edge: null });
    one.scale.setScalar(0.42);
    one.position.set((side * 14) / UNIT, 0, 0);
    one.rotation.y = side > 0 ? Math.PI : 0;
  }
  const waves = rings(kit, CRESTS, true);
  const [near, far] = [kit.color('field'), kit.color('ground')];
  return {
    draw(s, p) {
      car.position.x = s.x / UNIT;
      car.rotation.y = p.speed < 0 ? Math.PI : 0;
      waves.wipe();
      for (let i = 0; i < Math.min(CRESTS, s.sent); i++) {
        const [from, at] = [s.crests[i * 2] ?? 0, s.crests[i * 2 + 1] ?? 0];
        const r = ((s.time - at) * SOUND) / UNIT;
        // They fade with the way they have come.
        if (r > 0 && r < 7)
          waves.ring(
            from / UNIT,
            0.02,
            0,
            r,
            near.clone().lerp(far, Math.min(0.85, r / 7.5)),
            (x, z) => Math.abs(z) < 2.6 && Math.abs(x + from / UNIT) < 4.2,
          );
      }
      waves.show();
    },
  };
};
export default idea;
