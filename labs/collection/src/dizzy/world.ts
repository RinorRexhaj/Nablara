import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import type { PilotParams, PilotState } from '@nablara/sim/inner-ear';
import {
  CircleGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  TorusGeometry,
} from 'three';
import { airliner } from '../shared/airliner.ts';

const PUFFS = 90;
/** The instrument that shows how the plane leans: place and radius. */
const [AT, ROUND] = [[-1.42, -0.36, 0.5] as const, 0.33];

const world: SceneMaker<PilotParams, PilotState> = (kit) => {
  kit.light([-2, 4, 5], 1.05);
  const plane = kit.add(new Group());
  const { body, engines } = airliner();
  const shell = kit.solid({ ink: body, line: engines }, { edge: null });
  shell.rotation.y = Math.PI / 2;
  plane.add(shell);
  // The plane in the pilot's mind: only its edges.
  const mind = kit.add(new Group());
  const lines = new LineBasicMaterial({ color: kit.color('push') });
  for (const shape of airliner().body) {
    const edges = new LineSegments(new EdgesGeometry(shape, 24), lines);
    edges.rotation.y = Math.PI / 2;
    mind.add(edges);
    shape.dispose();
  }
  mind.scale.setScalar(1.13);
  const clouds = kit.dots(PUFFS, 4.6, 'soft', { soft: true, opacity: 0.16 });
  // The instrument: the sky above, the ground below, and a plane that stays level.
  const dial = kit.add(new Group());
  dial.position.set(...AT);
  const half = (from: number, color: string) =>
    new Mesh(new CircleGeometry(ROUND, 48, from, Math.PI), new MeshBasicMaterial({ color }));
  const face = new Group().add(half(0, '#4f7fae'), half(Math.PI, '#5b4a3a'));
  dial.add(
    face,
    new Mesh(new TorusGeometry(ROUND, 0.028, 10, 60), new MeshBasicMaterial({ color: kit.color('soft') })),
  );
  const mark = kit.lines(
    [
      [-0.2, 0, 0.02],
      [-0.06, 0, 0.02],
      [0.06, 0, 0.02],
      [0.2, 0, 0.02],
      [0, 0, 0.02],
      [0, 0.05, 0.02],
    ],
    'ink',
  );
  dial.add(mark);
  const line = kit.lines(
    [
      [-ROUND, 0, 0.01],
      [ROUND, 0, 0.01],
    ],
    'ink',
  );
  face.add(line);
  kit.label('Instrument', [AT[0], AT[1] - ROUND - 0.14, AT[2]]);
  return {
    draw(s, _p, time) {
      plane.rotation.z = -s.bank;
      mind.rotation.z = -s.felt;
      dial.quaternion.copy(kit.camera.quaternion);
      face.rotation.z = s.bank;
      for (let i = 0; i < PUFFS; i++) {
        // The cloud streams past, and turns as the plane flies its curve.
        const along = (((scatter(i, 1) * 9 + time * 0.9) % 9) + 9) % 9;
        const side = ((((scatter(i, 2) - 0.5) * 9 - s.heading * 6 + 4.5) % 9) + 9) % 9;
        clouds.put(i, side - 4.5, (scatter(i, 3) - 0.5) * 4.6, along - 7.2);
      }
      clouds.show();
    },
  };
};
export default world;
