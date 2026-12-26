import type { SceneMaker } from '@nablara/lab/kit';
import { HeightField } from '@nablara/scene/pieces';
import { AIRS, energyAt, type LowParams, LowSolver, RIM, type Storm, TURNING } from '@nablara/sim/hurricane';
import { CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry } from 'three';

/** One unit is 330 km. */
const U = 1 / 330e3;
const [CELLS, WIDE] = [56, 3.5];
/** How deep the hollow is drawn. */
const DEEP = 0.75 / LowSolver.START;
/** The small Earth beside it. */
const GLOBE = 0.36;
const AT = [-1.95, 0.42, -0.55] as const;

const idea: SceneMaker<LowParams, Storm> = (kit) => {
  kit.light([-2, 4, 3]);
  const sheet = kit.add(new HeightField(CELLS, CELLS, WIDE, WIDE, kit.color('body')));
  const paint = kit.range('body', 'field');
  const rim = kit.curve(72, 'line', 2);
  const air = kit.dots(AIRS, 0.055, 'plus');
  const tails = kit.moving(AIRS, 'plus', 0.55);
  // Earth, with circles every 30 degrees, turns about its axis.
  const globe = kit.add(new Group());
  globe.position.set(...AT);
  globe.add(new Mesh(new SphereGeometry(GLOBE, 40, 26), new MeshLambertMaterial({ color: kit.color('land') })));
  const grid: [number, number, number][] = [];
  const on = (longitude: number, latitude: number): [number, number, number] => [
    1.005 * GLOBE * Math.cos(latitude) * Math.cos(longitude),
    1.005 * GLOBE * Math.sin(latitude),
    1.005 * GLOBE * Math.cos(latitude) * Math.sin(longitude),
  ];
  const turn = Math.PI / 180;
  for (let i = 0; i < 360; i += 10) {
    for (const latitude of [-60, -30, 0, 30, 60])
      grid.push(on(i * turn, latitude * turn), on((i + 10) * turn, latitude * turn));
    for (let longitude = 0; longitude < 180; longitude += 30)
      grid.push(on(longitude * turn, i * turn), on(longitude * turn, (i + 10) * turn));
  }
  globe.add(kit.lines(grid, 'shade'));
  globe.add(kit.solid({ ink: [new CylinderGeometry(0.008, 0.008, GLOBE * 2.5, 8)] }, { edge: null }));
  const spot = kit.solid({ push: [new CylinderGeometry(0.075, 0.075, 0.03, 24)] }, { edge: null });
  const name = kit.label('Equator', [AT[0], AT[1] - GLOBE - 0.2, AT[2]]);
  /** Height of the hollow at a distance from its middle, m. */
  const height = (s: Storm, r: number) => (energyAt({ deep: s.deep, wide: LowSolver.WIDE }, r + 1) - s.deep) * DEEP;
  return {
    draw(s, p) {
      const place = (i: number) => (i / (CELLS - 1) - 0.5) * WIDE;
      const at = (i: number, j: number) => Math.hypot(place(i), place(j)) / U;
      sheet.shape((i, j) => height(s, at(i, j)));
      sheet.color((i, j) => paint((-height(s, at(i, j)) / 0.75) * 0.8));
      rim.through(
        Array.from({ length: 72 }, (_, i) => {
          const angle = (i / 36) * Math.PI;
          return [RIM * U * Math.cos(angle), height(s, RIM) + 0.012, RIM * U * Math.sin(angle)];
        }).flat(),
        true,
      );
      let n = 0;
      tails.wipe();
      for (let i = 0; i < AIRS; i++) {
        const [x, y, u, v, gone] = [0, 1, 2, 3, 4].map((k) => s.air[i * 5 + k] ?? 0) as [
          number,
          number,
          number,
          number,
          number,
        ];
        const r = Math.hypot(x, y);
        if (gone > 0 || r > RIM * 1.3) continue;
        const h = height(s, r) + 0.03;
        air.put(n++, x * U, h, -y * U);
        // A tail as long as the air's way in 25 minutes.
        const [bx, by] = [x - u * 1500, y - v * 1500];
        tails.line(x * U, h, -y * U, bx * U, height(s, Math.hypot(bx, by)) + 0.03, -by * U);
      }
      air.show(n);
      tails.show();
      globe.rotation.y = TURNING * p.turning * s.time;
      const angle = p.latitude * turn;
      // The place faces the viewer.
      spot.position.set(AT[0], AT[1] + GLOBE * Math.sin(angle), AT[2] + GLOBE * Math.cos(angle));
      spot.rotation.x = Math.PI / 2 - angle;
      name.y = p.latitude === 0 ? AT[1] - GLOBE - 0.2 : -99;
    },
  };
};
export default idea;
