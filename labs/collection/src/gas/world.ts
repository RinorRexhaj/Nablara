import type { SceneMaker } from '@nablara/lab/kit';
import { Balls } from '@nablara/scene/pieces';
import { type GasParams, type GasState, MOLECULE_WIDTH } from '@nablara/sim/gas';
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshLambertMaterial,
  Vector2,
} from 'three';
import { GAP } from './index.ts';
import { frameOf, paintBySpeed } from './molecules.ts';

/** One scene unit of the enlarged gap is 10 nm. The flask beside it is 26 cm high. */
const UNIT = 1e-8;
const HALF_GAP = GAP / UNIT / 2;
const HALF_WALL = 1.3;
const GAP_AT = 1.15;
const FLASK_AT = -2.05;
const FLOOR = -1.45;

const world: SceneMaker<GasParams, GasState> = (kit) => {
  kit.outdoors(FLOOR, 5.5, { role: 'body', share: 0.75, light: [2, 5, 5] });

  // The flask, cut open. Each line of its outline turns three quarters of the way round.
  const flask = new Group();
  flask.position.set(FLASK_AT, FLOOR, 0);
  const turned = (line: readonly (readonly [number, number])[], role: 'soft' | 'body' | 'line') =>
    new Mesh(
      new LatheGeometry(
        line.map(([r, y]) => new Vector2(r, y)),
        48,
        Math.PI * 0.62,
        Math.PI * 1.5,
      ),
      new MeshLambertMaterial({ color: kit.color(role), side: DoubleSide }),
    );
  flask.add(
    turned(
      [
        [0, 0.02],
        [0.62, 0.02],
        [0.64, 0.1],
        [0.64, 1.9],
        [0.42, 2.2],
        [0.42, 2.42],
      ],
      'body',
    ),
    turned(
      [
        [0, 0.16],
        [0.44, 0.16],
        [0.5, 0.24],
        [0.5, 1.84],
        [0.36, 2.12],
        [0.36, 2.42],
      ],
      'soft',
    ),
  );
  const drink = new Mesh(new CylinderGeometry(0.49, 0.45, 1.5, 40), new MeshLambertMaterial());
  drink.position.y = 0.95;
  const lid = kit.solid({ body: [new CylinderGeometry(0.5, 0.5, 0.42, 40).translate(FLASK_AT, FLOOR + 2.6, 0)] });
  lid.material.color.setScalar(1.6);
  flask.add(drink);
  kit.add(flask);

  // A piece of the gap, enlarged.
  const gap = new Group();
  gap.position.x = GAP_AT;
  kit.add(gap);
  gap.add(kit.lines(frameOf(HALF_GAP, HALF_WALL, HALF_WALL), 'line'));
  const plate = () => new Mesh(new BoxGeometry(0.12, 2 * HALF_WALL, 2 * HALF_WALL), new MeshLambertMaterial());
  const [hot, cool] = [plate(), plate()];
  hot.position.x = -HALF_GAP - 0.08;
  cool.position.x = HALF_GAP + 0.08;
  const balls = new Balls(600, kit.color('soft'), 12);
  gap.add(hot, cool, balls);
  const place = [FLASK_AT + 0.57, FLOOR + 1.2, 0.18] as const;
  const near = GAP_AT - HALF_GAP - 0.14;
  kit.lines([place, [near, HALF_WALL, HALF_WALL], place, [near, -HALF_WALL, HALF_WALL]], 'soft', 0.7);
  kit.label('Wall with the drink', [GAP_AT - HALF_GAP - 0.1, HALF_WALL + 0.22, HALF_WALL]);
  kit.label('Outer wall', [GAP_AT + HALF_GAP + 0.1, HALF_WALL + 0.22, HALF_WALL]);

  const paint = paintBySpeed(kit);
  const warmth = kit.range(kit.color('lit'), 'hot');
  const wallColor = (kelvin: number) => warmth((kelvin - 273) / 95);
  return {
    draw(s, p) {
      const count = Math.round(s.count);
      balls.putAll(s.at, count, 1 / UNIT, (MOLECULE_WIDTH / UNIT / 2) * 1.5);
      paint(balls, s.going, count);
      balls.show(count);
      hot.material.color.copy(wallColor(p.heat));
      cool.material.color.copy(wallColor(p.right));
      drink.material.color.copy(wallColor(p.heat));
    },
  };
};
export default world;
