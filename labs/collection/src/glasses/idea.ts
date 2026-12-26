import type { SceneMaker } from '@nablara/lab/kit';
import { GLASS, LENS_RADIUS, type LensParams, type LensState, RAYS, STOPS } from '@nablara/sim/lens';
import { BoxGeometry, DoubleSide, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry } from 'three';
import { lensShape } from './lens-shape.ts';

/** One scene unit is 10 cm. */
const UNIT = 0.1;
const FLOOR = -0.85;

const idea: SceneMaker<LensParams, LensState> = (kit) => {
  kit.bench(FLOOR, 4.5, 1, 0.5);
  const radius = LENS_RADIUS / UNIT;
  const glass = kit.add(
    new Mesh(
      lensShape(0, 1, 0.1),
      new MeshLambertMaterial({
        color: kit.color('line'),
        transparent: true,
        opacity: 0.55,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  kit.solid({
    shade: [
      new TorusGeometry(radius + 0.02, 0.025, 10, 48).rotateY(Math.PI / 2),
      new BoxGeometry(0.05, -FLOOR - radius, 0.05).translate(0, (FLOOR - radius) / 2, 0),
      new BoxGeometry(0.3, 0.05, 0.3).translate(0, FLOOR + 0.025, 0),
    ],
  });
  const screen = kit.solid({
    land: [new BoxGeometry(0.03, 1.4, 1.4)],
    shade: [new BoxGeometry(0.3, 0.05, 0.5).translate(0, FLOOR + 0.025, 0)],
  });
  const lamp = kit.solid({
    ink: [new SphereGeometry(0.07, 20, 14)],
    shade: [
      new BoxGeometry(0.04, -FLOOR, 0.04).translate(0, FLOOR / 2, 0),
      new BoxGeometry(0.3, 0.05, 0.3).translate(0, FLOOR + 0.025, 0),
    ],
  });
  const rays = kit.moving(RAYS * STOPS, 'going', 0.75);
  const spots = kit.dots(RAYS, 5, 'going', { flat: true });
  return {
    begin(s, p) {
      glass.geometry.dispose();
      glass.geometry = lensShape((p.strength / (2 * (GLASS - 1))) * UNIT, radius, 0.002 / UNIT);
      screen.position.x = p.screen / UNIT + 0.02;
      lamp.visible = p.lamp > 0;
      lamp.position.x = -p.lamp / UNIT;
      rays.wipe();
      const stops = Array.from(s.rays, (v) => v / UNIT);
      for (let i = 0; i < RAYS; i++) {
        rays.through(stops.slice(i * STOPS * 3, (i + 1) * STOPS * 3));
        const [x = 0, y = 0, z = 0] = stops.slice(((i + 1) * STOPS - 1) * 3);
        spots.put(i, x - 0.01, y, z);
      }
      rays.show();
      spots.show();
    },
    draw() {},
  };
};
export default idea;
