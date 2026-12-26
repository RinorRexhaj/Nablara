import type { SceneMaker } from '@nablara/lab/kit';
import { Balls } from '@nablara/scene/pieces';
import { type GasParams, type GasState, MOLECULE_WIDTH } from '@nablara/sim/gas';
import { BoxGeometry } from 'three';
import { SIDE } from './index.ts';
import { frameOf, paintBySpeed } from './molecules.ts';

/** One scene unit is 10 nm. */
const UNIT = 1e-8;
const HALF = SIDE / UNIT / 2;

const idea: SceneMaker<GasParams, GasState> = (kit) => {
  kit.bench(-HALF - 0.1, 2, 1.5, 0.5);
  kit.lines(frameOf(HALF, HALF, HALF), 'soft');
  const wall = kit.solid({ shade: [new BoxGeometry(0.05, 2 * HALF, 2 * HALF)] }, { edge: 'soft' });
  wall.material.transparent = true;
  wall.material.opacity = 0.75;
  const balls = kit.add(new Balls(480, kit.color('soft')));
  const paint = paintBySpeed(kit);
  const trail = kit.path('going', { width: 1.8, spacing: 0.05, most: 60 });
  const first = (s: GasState) => [s.at[0], s.at[1], s.at[2]].map((v) => (v ?? 0) / UNIT) as [number, number, number];
  return {
    begin: () => trail.restart(),
    step: (s) => trail.grow(...first(s)),
    draw(s) {
      const count = Math.round(s.count);
      balls.putAll(s.at, count, 1 / UNIT, (MOLECULE_WIDTH / UNIT / 2) * 1.2);
      paint(balls, s.going, count);
      balls.show(count);
      wall.position.x = -HALF + 2 * HALF * s.room + 0.045;
      wall.visible = s.room < 0.995;
      trail.reach(...first(s));
    },
  };
};
export default idea;
