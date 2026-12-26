import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet } from '@nablara/scene/pieces';
import type { AntennaParams, AntennaState } from '@nablara/sim/radio';
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  Vector2,
} from 'three';

/** One scene unit is 1.35 m. The antenna stands on the left. */
const UNIT = 1.35;
const X = -1.6;
const [WIDE, HIGH] = [6.6, 3.9];
const MIDDLE = 0.45;
const [COLUMNS, ROWS] = [176, 104];
const WAVE = 0.46;

const idea: SceneMaker<AntennaParams, AntennaState> = (kit) => {
  kit.light([-2, 4, 4]);
  const sheet = new Sheet(COLUMNS, ROWS, WIDE, HIGH, { opacity: 0.95 });
  sheet.material.depthWrite = false;
  sheet.position.set(MIDDLE, 0, -0.02);
  kit.add(sheet);
  const antenna = kit.add(new Group());
  antenna.position.x = X;
  antenna.add(
    kit.solid(
      {
        ink: [
          new CylinderGeometry(0.035, 0.035, 0.34, 16).translate(0, 0.21, 0),
          new CylinderGeometry(0.035, 0.035, 0.34, 16).translate(0, -0.21, 0),
        ],
        shade: [new SphereGeometry(0.05, 14, 10)],
      },
      { edge: null },
    ),
  );
  // How much goes to each side: sin² of the angle to the antenna, turned about it.
  const profile = Array.from({ length: 40 }, (_, i) => {
    const angle = (i * Math.PI) / 39;
    const r = 0.92 * Math.sin(angle) ** 2;
    return new Vector2(r * Math.sin(angle), -r * Math.cos(angle));
  });
  antenna.add(
    new Mesh(
      new LatheGeometry(profile, 56),
      new MeshLambertMaterial({
        color: kit.color('push'),
        transparent: true,
        opacity: 0.2,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  const phone = kit.solid(
    { ink: [new BoxGeometry(0.2, 0.4, 0.04)], field: [new BoxGeometry(0.16, 0.32, 0.045)] },
    { edge: null },
  );
  const line = kit.moving(40, 'shade');
  const [up, down] = [kit.color('field'), kit.color('minus')];
  return {
    draw(s, p) {
      antenna.rotation.z = -p.lean;
      phone.position.set(X + p.away / UNIT, 0, 0.03);
      line.wipe();
      for (let i = 0; i < 40; i++) {
        const [a, b] = [i * 0.12, i * 0.12 + 0.06];
        if (b < p.away / UNIT - 0.12) line.line(X + a, 0, 0.02, X + b, 0, 0.02);
      }
      line.show();
      const [sin, cos] = [Math.sin(p.lean), Math.cos(p.lean)];
      const k = (2 * Math.PI) / WAVE;
      sheet.show((i, j) => {
        const [x, y] = [MIDDLE + (i / (COLUMNS - 1) - 0.5) * WIDE - X, (j / (ROWS - 1) - 0.5) * HIGH];
        const r = Math.hypot(x, y);
        // The sine of the angle between this direction and the antenna.
        const side = Math.abs(x * cos - y * sin) / Math.max(r, 1e-6);
        const wave = Math.cos(k * r - s.phase * 1.0) * side * Math.min(1, 0.95 / Math.max(0.25, r));
        const edge = Math.min(
          1,
          (0.5 - Math.abs(i / (COLUMNS - 1) - 0.5)) * 9,
          (0.5 - Math.abs(j / (ROWS - 1) - 0.5)) * 9,
        );
        return [wave > 0 ? up : down, Math.min(0.9, Math.abs(wave) ** 0.8) * edge * (r < 0.16 ? 0 : 1)];
      });
    },
  };
};
export default idea;
