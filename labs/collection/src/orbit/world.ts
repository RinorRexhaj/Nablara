import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { EARTH_GM, EARTH_RADIUS, type OrbitParams, type OrbitState } from '@nablara/sim/orbit';
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Vector3 } from 'three';
import { STATION } from './index.ts';

const R = EARTH_RADIUS;
/** The plane of the station's orbit leans 51.6° against the equator. */
const LEAN = (51.6 * Math.PI) / 180;
const STATION_SPEED = Math.sqrt(EARTH_GM / (R + STATION) ** 3);
const EARTH_SPIN = (2 * Math.PI) / 86164;

const world: SceneMaker<OrbitParams, OrbitState> = (kit) => {
  kit.stars();
  const globe = earth(kit, { facing: 10, sun: [-3, 2.2, 5] });
  const plane = new Group();
  plane.rotation.x = LEAN - Math.PI / 2;
  kit.add(plane);

  const ring: [number, number, number][] = [];
  const top = 1 + STATION / R;
  for (let i = 0; i < 180; i++)
    for (const n of [i, i + 1]) ring.push([top * Math.sin((n * Math.PI) / 90), top * Math.cos((n * Math.PI) / 90), 0]);
  plane.add(kit.lines(ring, 'soft', 0.55));

  // Solar panels on both sides of a long beam, with the rooms in the middle.
  const panels = [-1, 1].flatMap((side) =>
    [0.75, 0.95].map((x) => new BoxGeometry(0.14, 0.012, 0.62).translate(side * x, 0, 0)),
  );
  const station = kit.solid(
    {
      soft: [
        new BoxGeometry(2.1, 0.05, 0.05),
        new CylinderGeometry(0.09, 0.09, 0.95, 12).rotateX(Math.PI / 2),
        new BoxGeometry(0.5, 0.1, 0.12),
      ],
      lit: panels,
    },
    { edge: 'ink', edgeOpacity: 0.5 },
  );
  const capsule = kit.solid(
    {
      ink: [new ConeGeometry(0.5, 0.75, 20).translate(0, 0.35, 0)],
      soft: [new CylinderGeometry(0.44, 0.44, 0.7, 20).translate(0, -0.37, 0)],
    },
    { edge: null },
  );
  const path = kit.path('plus', { spacing: 0.03 });
  const pull = kit.arrow('push', 0.03);
  plane.add(station, capsule, path, pull);
  const way = new Vector3();
  return {
    begin: () => path.restart(),
    step: (s) => path.grow((s.at[0] ?? 0) / R, (s.at[1] ?? 0) / R, 0),
    draw(s, _, time) {
      const [x = 0, y = 0] = s.at.map((v) => v / R);
      const [u = 0, v = 0] = s.going;
      globe.rotation.y = EARTH_SPIN * time;
      const angle = STATION_SPEED * time;
      station.position.set(top * Math.sin(angle), top * Math.cos(angle), 0);
      station.rotation.z = -angle;
      station.scale.setScalar(Math.max(0.14, 30 * kit.pixel));
      capsule.position.set(x, y, 0);
      capsule.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way.set(u, v, 0).normalize());
      capsule.scale.setScalar(Math.max(0.055, 11 * kit.pixel));
      path.reach(x, y, 0);
      pull.set(x, y, 0, -x, -y, 0, s.down ? 0 : 0.3, 0.03);
    },
  };
};
export default world;
