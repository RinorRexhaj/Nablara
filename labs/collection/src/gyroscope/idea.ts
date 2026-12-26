import type { SceneMaker } from '@nablara/lab/kit';
import { type GyroParams, type GyroState, WHEEL } from '@nablara/sim/gyro';
import { CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';

/** One scene unit is 20 cm. */
const UNIT = 0.2;
const RADIUS = WHEEL.radius / UNIT;
const HUB = WHEEL.axle / UNIT;
const FLOOR = -1.95;

const idea: SceneMaker<GyroParams, GyroState> = (kit) => {
  kit.bench(FLOOR, 3, 2, 0.5);
  kit.solid({
    shade: [
      new CylinderGeometry(0.06, 0.09, -FLOOR - 0.05, 20).translate(0, FLOOR / 2 - 0.05, 0),
      new CylinderGeometry(0.62, 0.68, 0.1, 40).translate(0, FLOOR + 0.05, 0),
    ],
    soft: [new SphereGeometry(0.1, 20, 14)],
  });
  const wheel = kit.add(new Group());
  const spokes = Array.from({ length: 10 }, (_, i) =>
    new CylinderGeometry(0.012, 0.012, RADIUS, 6)
      .translate(0, RADIUS / 2, 0)
      .rotateX((i * Math.PI) / 5)
      .translate(HUB, 0, 0),
  );
  wheel.add(
    kit.solid({
      soft: [new CylinderGeometry(0.03, 0.03, 2 * HUB, 14).rotateZ(Math.PI / 2).translate(HUB, 0, 0), ...spokes],
      body: [new TorusGeometry(RADIUS, 0.085, 14, 72).rotateY(Math.PI / 2).translate(HUB, 0, 0)],
      shade: [new CylinderGeometry(0.12, 0.12, 0.24, 20).rotateZ(Math.PI / 2).translate(HUB, 0, 0)],
      // One mark on the tyre, to see it turn.
      ink: [new SphereGeometry(0.115, 16, 10).translate(HUB, RADIUS, 0)],
    }),
  );
  const load = kit.solid({ ink: [new CylinderGeometry(0.16, 0.16, 0.26, 24)] }, { edge: null });
  const string = kit.rod(0.01, 'ink');
  const pull = kit.arrow('push', 0.1);
  const pullLoad = kit.arrow('push', 0.1);
  const path = kit.path('plus', { width: 2.5, spacing: 0.04 });
  const end = (s: GyroState) => s.axle.map((v) => v * 2 * HUB) as [number, number, number];
  return {
    begin: () => path.restart(),
    step: (s) => path.grow(...end(s)),
    draw(s, p) {
      const [x = 0, y = 0, z = 0, w = 1] = s.turned;
      wheel.quaternion.set(x, y, z, w).normalize();
      const [ex, ey, ez] = end(s);
      path.reach(ex, ey, ez);
      const long = 0.42;
      load.visible = string.visible = p.load > 0.04;
      load.scale.setScalar(Math.cbrt(p.load) + 0.15);
      load.position.set(ex, ey - long, ez);
      string.between([ex, ey, ez], [ex, ey - long, ez]);
      const strength = 0.055;
      pull.set(ex / 2, ey / 2, ez / 2, 0, -WHEEL.mass * 9.81, 0, strength);
      pullLoad.set(ex, ey - long, ez, 0, -p.load * 9.81, 0, strength, 0.1);
    },
  };
};
export default idea;
