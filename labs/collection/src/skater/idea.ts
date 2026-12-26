import type { SceneMaker } from '@nablara/lab/kit';
import type { SpinParams, SpinState } from '@nablara/sim/spin';
import { CylinderGeometry, Group } from 'three';
import { WEIGHTS } from './index.ts';

/** One scene unit is 40 cm. */
const UNIT = 0.4;

const idea: SceneMaker<SpinParams, SpinState> = (kit) => {
  kit.bench(-0.62, 2.5, 1.5, 0.5);
  kit.solid({
    shade: [
      new CylinderGeometry(0.5, 0.56, 0.08, 48).translate(0, -0.58, 0),
      new CylinderGeometry(0.07, 0.07, 0.6, 24).translate(0, -0.3, 0),
    ],
  });
  const rod = kit.add(new Group());
  rod.add(
    kit.solid({
      soft: [new CylinderGeometry(0.035, 0.035, 2.75, 16).rotateZ(Math.PI / 2)],
      shade: [
        new CylinderGeometry(0.12, 0.12, 0.16, 24),
        ...[-1.36, 1.36].map((x) => new CylinderGeometry(0.06, 0.06, 0.03, 16).rotateZ(Math.PI / 2).translate(x, 0, 0)),
      ],
    }),
  );
  const weights = [-1, 1].map(() =>
    kit.solid({ body: [new CylinderGeometry(0.2, 0.2, 0.17, 32).rotateZ(Math.PI / 2)] }),
  );
  rod.add(...weights);
  const arrows = [kit.arrow('going', 0.05), kit.arrow('going', 0.05)];
  return {
    draw(s, p) {
      rod.rotation.y = s.turned;
      const out = WEIGHTS.near + (WEIGHTS.far - WEIGHTS.near) * s.reach;
      for (const [i, side] of [-1, 1].entries()) {
        const weight = weights[i];
        if (!weight) continue;
        weight.position.x = (side * out) / UNIT;
        weight.scale.setScalar(Math.cbrt(p.mass / 2));
        const [x, z] = [(side * out * Math.cos(s.turned)) / UNIT, (-side * out * Math.sin(s.turned)) / UNIT];
        const speed = s.spin * side * out;
        arrows[i]?.set(x, 0, z, -speed * Math.sin(s.turned), 0, -speed * Math.cos(s.turned), 0.33, 0.2);
      }
    },
  };
};
export default idea;
