import type { SceneMaker } from '@nablara/lab/kit';
import { SHELF, type ShelfParams, ShelfSolver, type ShelfState } from '@nablara/sim/tsunami';
import { BoxGeometry } from 'three';
import { boat } from '../shared/boat.ts';
import { CutWater } from '../shared/cut-water.ts';
import { plate } from '../shared/shapes.ts';

/** One unit across is 75 km. */
const U = 1 / 75e3;
const [BACK, FRONT] = [-0.55, 0.55];
/** Waves: one unit is 6 m. Depths are on a scale that stretches the shallow part. */
const waves = (v: number) => v / 6;
const depth = (v: number) => (v > 0 ? Math.min(0.95, waves(v)) : -1.35 * Math.sqrt(-v / 7000));
const FLOOR = -1.55;
/** Only every so many cells are drawn. */
const SKIP = 4;
const COLUMNS = Math.floor(SHELF.cells / SKIP);
const place = (x: number) => (x - 212e3) * U;

const idea: SceneMaker<ShelfParams, ShelfState> = (kit) => {
  kit.light([-2, 4, 4]);
  const ground = kit.mold('body');
  const line = kit.curve(SHELF.cells / 5, 'shade', 2);
  const water = new CutWater(kit, COLUMNS, BACK, FRONT);
  kit.solid(
    {
      lit: [0, 1, 2].map((i) =>
        new BoxGeometry(0.13, 0.17, 0.15).translate(place(400e3) + i * 0.19, 1.03, -0.3 + 0.28 * (i % 2)),
      ),
    },
    { edge: 'shade' },
  );
  const ship = boat(kit, 'hot', 'soft');
  ship.scale.setScalar(0.34);
  ship.position.set(place(SHELF.ship), 0, 0.1);
  const name = kit.label('Ship', [place(SHELF.ship), 0.5, 0.1]);
  const quake = kit.label('Quake', [place(SHELF.quake), 0.5, 0]);
  kit.label('Coast', [place(400e3) + 0.1, 1.32, 0]);
  const speed = kit.arrow('going', 0.12);
  let floor: ArrayLike<number> = [];
  let shown = '';
  return {
    draw(s, p) {
      const now = `${p.deep} ${p.shelf}`;
      if (now !== shown) {
        shown = now;
        floor = ShelfSolver.floorFor(p);
        const points: [number, number][] = [];
        for (let i = 0; i < SHELF.cells; i += 5) points.push([place((i + 0.5) * SHELF.size), depth(floor[i] ?? 0)]);
        const last = points[points.length - 1]?.[0] ?? 0;
        ground.take(plate([...points, [last, FLOOR], [place(0), FLOOR]], FRONT - BACK));
        line.through(points.flatMap(([x, y]) => [x, y, FRONT + 0.002]));
      }
      for (let k = 0; k < COLUMNS; k++) {
        const i = k * SKIP;
        const bed = floor[i] ?? 0;
        const bottom = depth(bed);
        if ((s.water[i] ?? 0) < 0.05) water.skip(k);
        else water.put(k, place((i + 0.5) * SHELF.size), Math.max(bottom, waves((s.water[i] ?? 0) + bed)), bottom);
      }
      water.show();
      ship.position.y = waves(s.ship);
      name.y = waves(s.ship) + 0.42;
      quake.y = s.time < 240 ? 0.62 : -99;
      const x = place(s.crest);
      // The arrow is as long as the way of the wave in four minutes.
      speed.set(x, waves(s.high) + 0.1, 0, s.speed, 0, 0, 240 * U);
    },
  };
};
export default idea;
