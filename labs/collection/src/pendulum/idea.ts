import type { SceneMaker } from '@nablara/lab/kit';
import type { PendulumState } from '@nablara/sim/pendulum';
import { BoxGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { TABLE_SWING } from './index.ts';

/** One scene unit is 40 cm. */
const UNIT = 0.4;
const LENGTH = TABLE_SWING.length / UNIT;
const HANGS = 2.7;

/** How high the weight is above its lowest point, `out` from the middle. */
const lift = (out: number) => LENGTH - Math.sqrt(LENGTH ** 2 - out ** 2);

const idea: SceneMaker<{ turn: number; from: number }, PendulumState> = (kit) => {
  // Everything that stands in the room turns the other way when you stand on the table.
  const room = kit.add(new Group());
  kit.light([-2, 4, 3]);
  const floor = -0.12;
  const ends: [number, number, number][] = [];
  for (let i = -8; i <= 8; i++) ends.push([i / 2, floor, -4], [i / 2, floor, 4], [-4, floor, i / 2], [4, floor, i / 2]);
  room.add(kit.lines(ends, 'line'));
  room.add(
    kit.solid({
      shade: [
        new BoxGeometry(0.08, HANGS - floor, 0.08).translate(-1.45, (HANGS + floor) / 2, 0),
        new BoxGeometry(1.55, 0.08, 0.08).translate(-0.71, HANGS, 0),
        new BoxGeometry(0.5, 0.06, 0.7).translate(-1.45, floor + 0.03, 0),
      ],
    }),
  );
  const table = kit.add(new Group());
  const spokes = [0, 1, 2, 3].map((i) =>
    new BoxGeometry(0.012, 0.004, 0.2).translate(0, 0.062, 0.95).rotateY((i * Math.PI) / 2),
  );
  table.add(
    kit.solid({
      land: [new CylinderGeometry(1.08, 1.08, 0.1, 72)],
      shade: [new TorusGeometry(1.08, 0.025, 8, 72).rotateX(Math.PI / 2)],
      soft: spokes,
    }),
  );
  const drawing = kit.path('plus', { width: 2, spacing: 0.035, most: 6000 });
  const weight = kit.solid({
    soft: [new SphereGeometry(0.12, 28, 18), new CylinderGeometry(0.004, 0.02, 0.14, 12).translate(0, -0.15, 0)],
  });
  const wire = kit.rod(0.008, 'ink');
  table.add(drawing, weight, wire);
  const ON = 0.06;
  return {
    begin: () => drawing.restart(),
    step: (s) => drawing.grow((s.at[0] ?? 0) / UNIT, ON, -(s.at[1] ?? 0) / UNIT),
    draw(s, p) {
      const [x, z] = [(s.at[0] ?? 0) / UNIT, -(s.at[1] ?? 0) / UNIT];
      const y = HANGS - LENGTH + lift(Math.hypot(x, z)) + 0.1;
      weight.position.set(x, y, z);
      wire.between([0, HANGS, 0], [x, y, z]);
      drawing.reach(x, ON, z);
      table.rotation.y = p.from ? 0 : s.floor;
      room.rotation.y = p.from ? -s.floor : 0;
    },
  };
};
export default idea;
