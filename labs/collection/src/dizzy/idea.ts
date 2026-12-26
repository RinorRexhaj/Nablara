import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import type { RingParams, RingState } from '@nablara/sim/inner-ear';
import { CylinderGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry } from 'three';
import { turnArrow } from '../shared/turn-arrow.ts';

/** The ring is one unit in radius. */
const [TUBE, HIGH] = [0.21, 0.36];
/** How many times too far the liquid is drawn. */
const FAR = 40;
const DROPS = 260;

const idea: SceneMaker<RingParams, RingState> = (kit) => {
  kit.bench(-0.02, 2, 1.5, 0.25);
  const table = kit.add(new Group());
  table.add(
    kit.solid(
      {
        body: [new CylinderGeometry(1.42, 1.42, 0.08, 72).translate(0, 0.04, 0)],
        shade: [0, 1, 2, 3].map((i) =>
          new CylinderGeometry(0.035, 0.035, HIGH, 12).translate(0, HIGH / 2, 1).rotateY((i * Math.PI) / 2 + 0.8),
        ),
      },
      { edge: 'shade' },
    ),
  );
  // Marks on the edge of the table show that it turns.
  table.add(
    kit.solid(
      {
        soft: Array.from({ length: 12 }, (_, i) =>
          new CylinderGeometry(0.035, 0.035, 0.1, 12).translate(0, 0.045, 1.3).rotateY((i * Math.PI) / 6),
        ),
      },
      { edge: null },
    ),
  );
  const glass = new Mesh(
    new TorusGeometry(1, TUBE, 20, 96).rotateX(Math.PI / 2),
    new MeshLambertMaterial({
      color: kit.color('field'),
      transparent: true,
      opacity: 0.22,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  glass.position.y = HIGH;
  glass.renderOrder = 3;
  table.add(glass);
  const drops = kit.dots(DROPS, 0.045, 'field');
  // The flap closes the tube, and bulges like a sail.
  const flap = kit.add(new Group());
  const sail = new Mesh(
    new SphereGeometry(TUBE * 0.98, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2),
    new MeshLambertMaterial({ color: kit.color('plus'), side: DoubleSide }),
  );
  sail.position.set(0, HIGH, 1);
  const rim = new Mesh(
    new TorusGeometry(TUBE, 0.022, 10, 40).rotateY(Math.PI / 2),
    new MeshLambertMaterial({ color: kit.color('plus') }),
  );
  rim.position.copy(sail.position);
  flap.add(sail, rim);
  const [turns, reports] = [turnArrow(kit, 'going', 1.62, 0.03), turnArrow(kit, 'push', 0.62, HIGH)];
  return {
    draw(s) {
      table.rotation.y = s.turn;
      flap.rotation.y = s.turn;
      // The sail is thrown toward the side to which the liquid lags.
      const bulge = (s.lag * FAR) / TUBE;
      sail.scale.set(Math.abs(bulge) < 0.02 ? 0.02 : bulge, 1, 1);
      for (let i = 0; i < DROPS; i++) {
        const [r, around] = [TUBE * 0.86 * Math.sqrt(scatter(i, 1)), 2 * Math.PI * scatter(i, 2)];
        const angle = s.turn + s.lag * FAR + 0.09 + (2 * Math.PI - 0.18) * (i / DROPS);
        const out = 1 + r * Math.cos(around);
        drops.put(i, out * Math.sin(angle), HIGH + r * Math.sin(around), out * Math.cos(angle));
      }
      drops.show();
      // Each arrow is as long as the turn in three quarters of a second.
      turns.show(-0.7, s.speed * 0.75);
      reports.show(-0.7, s.bent * 0.75);
    },
  };
};
export default idea;
