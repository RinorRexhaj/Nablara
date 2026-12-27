import type { SceneMaker } from '@nablara/lab/kit';
import { APART, EARTHS_RING, fanOfPlanet, type PlanetParams, type PlanetState, STATIONS } from '@nablara/sim/quake';
import { CircleGeometry, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { front, ways } from '../shared/rays.ts';

/** One unit is the planet's radius. */
const DEGREE = Math.PI / 180;

const idea: SceneMaker<PlanetParams, PlanetState> = (kit) => {
  kit.light([-2, 3, 4]);
  // The back half of the planet, and the face where it is cut.
  kit.solid({ shade: [new SphereGeometry(0.998, 72, 40, Math.PI, Math.PI)] }, { edge: null });
  const face = kit.add(new Mesh(new CircleGeometry(1, 96), new MeshBasicMaterial({ color: kit.color('body') })));
  const core = kit.add(new Mesh(new CircleGeometry(1, 80), new MeshBasicMaterial({ color: kit.color('shade') })));
  core.position.z = 0.003;
  const rim = kit.curve(120, 'line', 2);
  rim.through(
    Array.from({ length: 120 }, (_, i) => [Math.sin(i * 3 * DEGREE), Math.cos(i * 3 * DEGREE), 0.002]).flat(),
    true,
  );
  face.renderOrder = -1;
  const rays = kit.moving(9000, 'plus', 0.42);
  const fronts = kit.dots(400, 0.045, 'plus');
  const stations = kit.dots(STATIONS * 2 + 1, 0.075, 'ink');
  const [quiet, shaking] = [kit.color('ink'), kit.color('push')];
  // Earth's own silent ring, as dashes outside the planet.
  const [from, to] = EARTHS_RING;
  for (const side of [-1, 1]) {
    const at = (degree: number, r: number) =>
      [side * r * Math.sin(degree * DEGREE), r * Math.cos(degree * DEGREE), 0] as const;
    const dashes = Array.from({ length: Math.floor((to - from) / 5) }, (_, i) => from + i * 5);
    kit.lines(
      [
        ...dashes.flatMap((d) => [at(d, 1.17), at(d + 3, 1.17)]),
        at(from, 1.1),
        at(from, 1.24),
        at(to, 1.1),
        at(to, 1.24),
      ],
      'ink',
    );
  }
  kit.label('Quake', [0, 1.14, 0]);
  const star = kit.dots(1, 0.13, 'plus');
  star.put(0, 0, 1, 0.01);
  star.show();
  return {
    draw(s, p) {
      core.visible = p.core > 0;
      core.scale.setScalar(Math.max(0.001, p.core));
      const fan = fanOfPlanet(p);
      rays.wipe();
      ways(rays, fan, s.time, 2, 0.008);
      rays.show();
      front(fronts, fan, s.front, s.time, 0.012);
      let n = 0;
      for (let i = 0; i < STATIONS; i++) {
        const first = s.first[i] ?? 0;
        const since = first && s.time > first ? s.time - first : 0;
        // The dots jump while the ground still shakes.
        const jump = since > 0 && since < 240 ? 0.018 * Math.sin(since / 5) * Math.exp(-since / 90) : 0;
        const [turn, r] = [(i + 1) * APART * DEGREE, 1.045 + jump];
        for (const side of i === STATIONS - 1 ? [1] : [-1, 1]) {
          stations.color(n, since > 0 ? shaking : quiet);
          stations.put(n++, side * r * Math.sin(turn), r * Math.cos(turn), 0.01);
        }
      }
      stations.show(n);
    },
  };
};
export default idea;
