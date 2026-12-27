import type { SceneMaker } from '@nablara/lab/kit';
import { type CaptainParams, type CaptainState, coast, JAPAN } from '@nablara/sim/tsunami';
import { BoxGeometry, ConeGeometry, CylinderGeometry } from 'three';
import { boat } from '../shared/boat.ts';
import { CutWater } from '../shared/cut-water.ts';
import { plate } from '../shared/shapes.ts';

/** One unit across is 33 km. */
const U = 1 / 33e3;
const [BACK, FRONT] = [-0.6, 0.6];
/** Waves: one unit is 11 m. Depths are on a scale that stretches the shallow part. */
const waves = (v: number) => v / 11;
const depth = (v: number) => (v > 0 ? waves(v) : -1.3 * Math.sqrt(-v / 7200));
const FLOOR = -1.5;
const place = (x: number) => (x - 129e3) * U;
/** The first cell that is drawn. */
const FROM = Math.floor(28e3 / JAPAN.size);
const END = place(JAPAN.cells * JAPAN.size);

const world: SceneMaker<CaptainParams, CaptainState> = (kit) => {
  kit.stars(500);
  kit.outdoors(FLOOR - 0.02, 7, { share: 0.2, light: [-3, 6, 5] });
  const floor = coast();
  const points: [number, number][] = [];
  for (let i = FROM; i < JAPAN.cells; i++) {
    const y = depth(floor[i] ?? 0);
    if (y < 1.15 && (i % 4 === 0 || i > 380)) points.push([place((i + 0.5) * JAPAN.size), y]);
  }
  kit.solid(
    {
      land: [
        plate([...points, [END, 1.15], [END + 0.55, 1.25], [END + 0.55, FLOOR], [place(28e3), FLOOR]], FRONT - BACK),
      ],
    },
    { edge: 'line' },
  );
  // Houses on the hill, trees, and the harbour's wall and light.
  const wall = place(JAPAN.harbour) + 0.02;
  kit.solid(
    {
      soft: [0, 1, 2, 3].map((i) =>
        new BoxGeometry(0.1, 0.12, 0.12).translate(END + 0.12 + 0.13 * i, 1.27, 0.32 - 0.24 * (i % 3)),
      ),
      shade: [0, 1, 2, 3, 4].map((i) =>
        new ConeGeometry(0.06, 0.24, 10).translate(END + 0.08 + 0.11 * i, 1.32, -0.42 + 0.05 * (i % 2)),
      ),
      ink: [new CylinderGeometry(0.018, 0.026, 0.62, 12).translate(wall + 0.06, 0.24, -0.42)],
    },
    { edge: null },
  );
  const lamp = kit.shine(0.34, kit.color('glow'), 0.9);
  lamp.position.set(wall + 0.06, 0.58, -0.42);
  const water = new CutWater(kit, JAPAN.cells - FROM, BACK, FRONT);
  const ship = boat(kit, 'hot', 'ink');
  ship.scale.setScalar(0.3);
  kit.label('Harbour', [END - 0.12, 1.56, 0]);
  kit.label('Trench', [place(36e3) + 0.2, -0.5, FRONT]);
  const height = kit.label('10 m', [END - 0.55, waves(10), BACK]);
  kit.lines(
    [
      [END - 0.4, 0, BACK + 0.02],
      [END - 0.4, waves(10), BACK + 0.02],
      [END - 0.46, waves(10), BACK + 0.02],
      [END - 0.34, waves(10), BACK + 0.02],
    ],
    'ink',
    0.8,
  );
  height.x = END - 0.62;
  return {
    draw(s) {
      for (let i = FROM; i < JAPAN.cells; i++) {
        const bed = floor[i] ?? 0;
        const bottom = depth(bed);
        if ((s.water[i] ?? 0) < 0.05) water.skip(i - FROM);
        else
          water.put(i - FROM, place((i + 0.5) * JAPAN.size), Math.max(bottom, waves((s.water[i] ?? 0) + bed)), bottom);
      }
      water.show();
      const at = Math.min(JAPAN.cells - 1, Math.floor(s.ship / JAPAN.size));
      const level = (i: number) => waves((s.water[i] ?? 0) + (floor[i] ?? 0));
      ship.position.set(place(s.ship), Math.max(level(at), depth(floor[at] ?? 0) + 0.03), 0.2);
      // It leans with the water under it.
      ship.rotation.z = Math.atan(
        ((level(Math.min(JAPAN.cells - 1, at + 3)) - level(at - 3)) / (6 * JAPAN.size * U)) * 0.35,
      );
    },
  };
};
export default world;
