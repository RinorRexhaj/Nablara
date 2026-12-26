import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import type { NeedleState, PlaceParams } from '@nablara/sim/magnets';
import { TorusGeometry, Vector3 } from 'three';
import { compassNeedle } from './needle.ts';

const RING = 0.3;
const X = new Vector3(1, 0, 0);

const world: SceneMaker<PlaceParams, NeedleState> = (kit) => {
  kit.stars(900);
  // Europe and Africa lie on the right edge, under the compass.
  const globe = earth(kit, { up: 'magnet', facing: -75, sun: [1.5, 2, 4] });
  globe.scale.setScalar(0.98);
  // Lines of the field: r = L cos² of the angle from the equator, all around.
  const lines: Point[] = [];
  const turns = [0, 45, 90, 135, 180, 225, 270, 315].map((v) => (v * Math.PI) / 180);
  for (const turn of turns)
    for (const L of [1.35, 2, 3.4]) {
      const end = Math.acos(Math.sqrt(1 / L));
      const at = (a: number): Point => {
        const r = L * Math.cos(a) ** 2;
        return [r * Math.cos(a) * Math.cos(turn), r * Math.sin(a), r * Math.cos(a) * Math.sin(turn)];
      };
      for (let i = 0; i < 48; i++) lines.push(at(-end + (2 * end * i) / 48), at(-end + (2 * end * (i + 1)) / 48));
    }
  kit.lines(lines, 'field', 0.6);
  // Heads on the lines at both sides, that show which way the field runs.
  const heads = [0, Math.PI].flatMap((turn) =>
    [1.35, 2].map((L) => ({ x: L * Math.cos(turn), arrow: kit.arrow('field', 0.045) })),
  );
  const needle = compassNeedle(kit, RING * 0.88, 'land');
  const ring = kit.solid({ ink: [new TorusGeometry(RING, 0.018, 12, 56)] }, { edge: null });
  const foot = kit.moving(1, 'ink');
  const way = new Vector3();
  return {
    draw(s, p) {
      const [cos, sin] = [Math.cos(p.latitude), Math.sin(p.latitude)];
      const out = 1.42;
      needle.position.set(out * cos, out * sin, 0);
      ring.position.copy(needle.position);
      foot.wipe();
      foot.line(cos, sin, 0, (out - RING) * cos, (out - RING) * sin, 0);
      foot.show();
      // Angle 0 is north along the ground, and a quarter turn is straight down.
      const [north, down] = [Math.cos(s.angle), Math.sin(s.angle)];
      way.set(-north * sin - down * cos, north * cos - down * sin, 0);
      needle.quaternion.setFromUnitVectors(X, way);
      for (const { x, arrow } of heads) arrow.set(x, -0.08 * p.way, 0, 0, p.way, 0, 0.16);
    },
  };
};
export default world;
