import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { person } from '@nablara/scene/pieces';
import { EARTH_TURN, type PendulumState } from '@nablara/sim/pendulum';
import {
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { HALL_SWING } from './index.ts';

/** One scene unit is 2 m. */
const UNIT = 2;
const OUT = HALL_SWING.start / UNIT;
/** Height of the wire where the picture ends. The rest is far above. */
const TOP = 9;

const world: SceneMaker<{ latitude: number }, PendulumState> = (kit) => {
  kit.outdoors(0, 5.5, { share: 0.34, light: [-3, 6, 4] });
  kit.solid({
    line: [new TorusGeometry(2.02, 0.02, 8, 90).rotateX(Math.PI / 2).translate(0, 0.42, 0)],
    shade: Array.from({ length: 20 }, (_, i) =>
      new CylinderGeometry(0.018, 0.018, 0.42, 8).translate(
        2.02 * Math.cos((i * Math.PI) / 10),
        0.21,
        2.02 * Math.sin((i * Math.PI) / 10),
      ),
    ),
  });
  for (const [angle, turn] of [
    [2.4, 2.4 + Math.PI],
    [2.75, 2.75 + Math.PI],
  ] as const) {
    const figure = kit.solid({ body: person() }, { edge: null });
    figure.material.color.setScalar(1.9);
    figure.scale.setScalar(1 / UNIT);
    figure.position.set(2.5 * Math.cos(angle), 0, 2.5 * Math.sin(angle));
    figure.rotation.y = -turn;
  }

  const pegs = Array.from({ length: HALL_SWING.pegs }, (_, i) => {
    const angle = (2 * Math.PI * i) / HALL_SWING.pegs;
    const peg = kit.solid({ land: [new CylinderGeometry(0.02, 0.026, 0.2, 10).translate(0, 0.1, 0)] }, { edge: null });
    const place = new Group().add(peg);
    place.position.set(OUT * Math.cos(angle), 0.005, -OUT * Math.sin(angle));
    place.rotation.y = angle;
    kit.add(place);
    return peg;
  });

  // The swing: a thin sheet between the ends, the weight at both ends, and its line on the floor.
  const swing = kit.add(new Group());
  const sheet = new BufferGeometry();
  sheet.setAttribute('position', new Float32BufferAttribute([0, TOP, 0, -OUT, 0.18, 0, OUT, 0.18, 0], 3));
  swing.add(
    new Mesh(
      sheet,
      new MeshBasicMaterial({
        color: kit.color('lit'),
        transparent: true,
        opacity: 0.16,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  for (const side of [-1, 1]) {
    const end = kit.solid(
      { land: [new SphereGeometry(0.17, 28, 18), new CylinderGeometry(0.003, 0.025, 0.14, 10).translate(0, -0.2, 0)] },
      { edge: null },
    );
    end.position.set(side * OUT, 0.32, 0);
    swing.add(
      end,
      kit.lines(
        [
          [side * OUT, 0.4, 0],
          [0, TOP, 0],
        ],
        'soft',
        0.7,
      ),
    );
  }
  const floorLine = kit.curve(1, 'plus', 3);
  floorLine.through([-OUT, 0.012, 0, OUT, 0.012, 0]);
  swing.add(floorLine);

  const globe = kit.add(new Group());
  globe.position.set(2.2, 1.35, -1.9);
  globe.scale.setScalar(0.55);
  const ball = earth(kit, { facing: 10, sun: null });
  // The hall sits on the globe, with its floor and the same line. Beside a pole, the line keeps its direction while the
  // globe turns away under it.
  const hall = new Group();
  const line = new Group();
  const mark = kit.rod(0.022, 'plus');
  mark.between([-0.2, 0.02, 0], [0.2, 0.02, 0]);
  line.add(mark);
  hall.add(kit.solid({ land: [new CylinderGeometry(0.1, 0.1, 0.02, 24)] }, { edge: null }), line);
  const turning = new Group().add(ball, hall);
  globe.add(
    turning,
    kit.lines(
      [
        [0, 1, 0],
        [0, 1.35, 0],
        [0, -1, 0],
        [0, -1.35, 0],
      ],
      'soft',
    ),
  );
  return {
    draw(s, p, time) {
      swing.rotation.y = s.line;
      for (const [i, peg] of pegs.entries()) peg.rotation.z = s.pegs[i] ? -Math.PI / 2 + 0.1 : 0;
      turning.rotation.y = EARTH_TURN * time;
      // Its floor lies flat on the globe: +x is east and -z north, as in the hall itself.
      const latitude = (p.latitude * Math.PI) / 180;
      hall.position.set(0, Math.sin(latitude), Math.cos(latitude));
      hall.rotation.x = Math.PI / 2 - latitude;
      line.rotation.y = s.line;
    },
  };
};
export default world;
