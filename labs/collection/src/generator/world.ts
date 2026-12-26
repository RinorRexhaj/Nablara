import type { SceneMaker } from '@nablara/lab/kit';
import { person, scatter } from '@nablara/scene/pieces';
import type { TurbineParams, TurbineState } from '@nablara/sim/magnets';
import { BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry } from 'three';
import { plate } from '../shared/shapes.ts';

/** One scene unit is 40 m. The wind blows from the right, toward −x. */
const UNIT = 40;
const AIR = 340;

const world: SceneMaker<TurbineParams, TurbineState> = (kit) => {
  kit.outdoors(0, 7.5, { share: 0.32, light: [4, 5, 5] });
  kit.stars(700);
  kit.solid(
    {
      soft: [new BoxGeometry(0.22, 0.13, 0.3).translate(-1.5, 0.065, 1.35)],
      line: [
        new ConeGeometry(0.22, 0.1, 4)
          .rotateY(Math.PI / 4)
          .scale(0.95, 1, 1.25)
          .translate(-1.5, 0.18, 1.35),
      ],
      shade: Array.from({ length: 16 }, (_, i) =>
        new ConeGeometry(0.1, 0.42, 9).translate(-1.6 + scatter(i, 3) * 4, 0.21, -1.5 - scatter(i, 4) * 1.6),
      ),
    },
    { edge: null },
  );
  const figure = kit.solid({ ink: person() }, { edge: null });
  figure.scale.setScalar(1 / UNIT);
  figure.position.set(0.35, 0, 0.45);
  const tower = kit.solid({ soft: [new CylinderGeometry(0.036, 0.062, 1, 28).translate(0, 0.5, 0)] }, { edge: null });
  const head = kit.add(new Group());
  head.add(
    kit.solid(
      { soft: [new CapsuleGeometry(0.055, 0.2, 6, 18).rotateZ(Math.PI / 2).translate(-0.04, 0, 0)] },
      { edge: null },
    ),
  );
  const wheel = new Group();
  wheel.position.x = 0.16;
  head.add(wheel);
  // One blade, one unit long: thick at its root and slim at its tip.
  const blade = (turn: number) =>
    plate(
      [
        [-0.018, 0],
        [-0.03, 0.12],
        [-0.02, 0.5],
        [-0.004, 1],
        [0.006, 1],
        [0.02, 0.5],
        [0.045, 0.16],
        [0.018, 0],
      ],
      0.012,
    )
      .rotateY(Math.PI / 2 - 0.25)
      .rotateX(turn);
  const blades = kit.solid(
    { ink: [0, 1, 2].map((i) => blade((i * 2 * Math.PI) / 3)), soft: [new SphereGeometry(0.05, 20, 14)] },
    { edge: null },
  );
  wheel.add(blades);
  const air = kit.moving(AIR, 'field', 0.85);
  /** For each puff of air: how far along it is, as time at the speed of the wind, and where in the stream. */
  const puffs = Array.from({ length: AIR }, (_, i) => ({
    from: scatter(i, 1) * 9,
    r: Math.sqrt(scatter(i, 2)),
    turn: scatter(i, 5) * 2 * Math.PI,
  }));
  let gone = 0;
  let last = 0;
  return {
    begin() {
      gone = last = 0;
    },
    draw(s, p, time) {
      const long = p.blade / UNIT;
      const high = long + 0.62;
      tower.scale.y = high;
      head.position.y = high;
      wheel.rotation.x = -s.angle;
      blades.scale.set(1, long, long);
      gone += (Math.max(0, time - last) * p.wind) / UNIT / 3;
      last = time;
      // The stream gets slower and wider as it passes the wheel: speed 1, 1 − a, 1 − 2a, and always as much air.
      air.wipe();
      for (const { from, r, turn } of puffs) {
        const x = 4.2 - ((from + gone) % 9);
        const near = 0.5 * (1 - Math.tanh((x - 0.16) / (0.9 * long)));
        const speed = 1 - 2 * s.slowed * near;
        const wide = long * Math.sqrt((1 - s.slowed) / speed) * r;
        const y = high + wide * Math.cos(turn);
        const streak = p.wind * speed * 0.03;
        if (y > 0.02 && streak > 0) air.line(x, y, wide * Math.sin(turn), x - streak, y, wide * Math.sin(turn));
      }
      air.show();
    },
  };
};
export default world;
