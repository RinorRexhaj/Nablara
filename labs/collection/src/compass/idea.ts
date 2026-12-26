import type { SceneMaker } from '@nablara/lab/kit';
import type { NeedleState, TableParams } from '@nablara/sim/magnets';
import { tableField } from '@nablara/sim/magnets';
import { BoxGeometry, CylinderGeometry, Group, TorusGeometry } from 'three';
import { gridOf, needles } from '../shared/needles.ts';
import { compassNeedle } from './needle.ts';

/** One scene unit is 10 cm. North is away from you, and the compass lies left of the middle. */
const UNIT = 0.1;
const X = -2.55;
const R = 0.56;

const idea: SceneMaker<TableParams, NeedleState> = (kit) => {
  kit.bench(0, 4, 2.25, 0.5);
  kit.solid({
    body: [new CylinderGeometry(R, R, 0.1, 56).translate(X, 0.05, 0)],
    soft: [new TorusGeometry(R, 0.035, 12, 64).rotateX(Math.PI / 2).translate(X, 0.1, 0)],
    ink: [new BoxGeometry(0.03, 0.02, 0.12).translate(X, 0.11, -R + 0.1)],
  });
  kit.label('North', [X, 0.1, -R - 0.42]);
  const needle = compassNeedle(kit, R * 0.86);
  const magnet = kit.add(new Group());
  magnet.add(
    kit.solid({
      ink: [new BoxGeometry(0.42, 0.22, 0.24).translate(0.21, 0.12, 0)],
      shade: [new BoxGeometry(0.42, 0.22, 0.24).translate(-0.21, 0.12, 0)],
    }),
  );
  const field = needles(
    kit,
    gridOf(4, 2.25, 0.32, (x, z) => [x, 0.02, z]),
    0.26,
    [0, 1, 0],
  );
  let drawn = '';
  return {
    draw(s, p) {
      needle.position.set(X, 0.17, 0);
      needle.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - s.angle);
      magnet.position.x = X + p.away / UNIT;
      // Its north end lies along +x at a quarter turn to the east.
      magnet.rotation.y = Math.PI / 2 - p.turn;
      const now = `${p.away} ${p.turn}`;
      if (now === drawn) return;
      drawn = now;
      field.draw(([x, , z]) => {
        const [north, east] = tableField(p, (x - X) * UNIT, -z * UNIT);
        const [mx, mz] = [x - X - p.away / UNIT, z];
        // No needles under the magnet or in the compass.
        return Math.hypot(mx, mz) < 0.5 || Math.hypot(x - X, z) < R + 0.12 ? [0, 0, 0] : [east, 0, -north];
      }, 60e-6);
    },
  };
};
export default idea;
