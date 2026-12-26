import type { SceneMaker } from '@nablara/lab/kit';
import { limb, type Point, person } from '@nablara/scene/pieces';
import { type FlightParams, type FlightState, GOAL } from '@nablara/sim/ball-flight';
import { football } from './football.ts';
import { PITCH } from './index.ts';

/** One scene unit is 8 m. Ball and players are drawn a little too big. */
const UNIT = 8;
const START = -1.2;
const RADIUS = 0.034;

const world: SceneMaker<FlightParams, FlightState> = (kit) => {
  kit.outdoors(0, 4.6, { share: 0.42, light: [-3, 5, 3] });
  const flat = (x: number, z: number): Point => [START + x / UNIT, 0.004, z / UNIT];
  const { goal } = PITCH;
  const marks: Point[] = [];
  const line = (...points: [number, number][]) => {
    for (let i = 1; i < points.length; i++)
      marks.push(flat(...(points[i - 1] as [number, number])), flat(...(points[i] as [number, number])));
  };
  line([goal, -26], [goal, 26]);
  line([goal, -20.16], [goal - 16.5, -20.16], [goal - 16.5, 20.16], [goal, 20.16]);
  line([goal, -9.16], [goal - 5.5, -9.16], [goal - 5.5, 9.16], [goal, 9.16]);
  line(
    ...Array.from({ length: 25 }, (_, i): [number, number] => {
      const angle = -0.925 + (1.85 * i) / 24;
      return [goal - 11 - 9.15 * Math.cos(angle), 9.15 * Math.sin(angle)];
    }),
  );
  line([goal - 11.12, 0], [goal - 10.88, 0]);
  kit.lines(marks, 'soft', 0.55);

  // The goal, with its net.
  const [half, high] = [GOAL.width / 2 / UNIT, GOAL.height / UNIT];
  const back = 0.2;
  const x = START + goal / UNIT;
  kit.solid(
    {
      lit: [
        limb([x, 0, -half], [x, high, -half], 0.009),
        limb([x, 0, half], [x, high, half], 0.009),
        limb([x, high, -half], [x, high, half], 0.009),
      ],
    },
    { edge: null },
  );
  const net: Point[] = [];
  for (let i = 0; i <= 20; i++) {
    const z = -half + (2 * half * i) / 20;
    net.push([x, high, z], [x + back * 0.5, high, z], [x + back * 0.5, high, z], [x + back, 0, z]);
  }
  for (let i = 0; i <= 6; i++) {
    const y = (high * i) / 6;
    const deep = x + back - (back * 0.5 * i) / 6;
    net.push([deep, y, -half], [deep, y, half], [x, y, -half], [deep, y, -half], [x, y, half], [deep, y, half]);
  }
  kit.lines(net, 'soft', 0.4);

  const wall = PITCH.wall.map(([px, pz], i) => {
    const figure = kit.solid({ body: person({ left: [0.2, 0.92, -0.05], right: [0.2, 0.92, 0.05] }) }, { edge: null });
    figure.material.color.setScalar(2.1);
    figure.scale.setScalar(1.08 / UNIT);
    figure.position.set(...flat(px, pz));
    figure.rotation.y = Math.PI;
    return { figure, late: i * 0.012 };
  });
  const keeper = kit.solid(
    {
      land: person({
        left: [0.2, 1.25, -0.62],
        right: [0.2, 1.25, 0.62],
        hips: 0.86,
        leftFoot: [0, 0.05, -0.24],
        rightFoot: [0, 0.05, 0.24],
      }),
    },
    { edge: null },
  );
  keeper.material.color.setScalar(1.7);
  keeper.scale.setScalar(1.08 / UNIT);
  keeper.position.set(...flat(...PITCH.keeper));
  keeper.rotation.y = Math.PI;

  const ball = football(kit, RADIUS);
  const path = kit.path('plus', { spacing: 0.025 });
  const below = kit.path('line', { width: 2, spacing: 0.025 });
  const push = kit.arrow('push', 0.05);
  const at = (s: FlightState) =>
    [START + (s.at[0] ?? 0) / UNIT, (s.at[1] ?? 0) / UNIT + RADIUS * 0.6, (s.at[2] ?? 0) / UNIT] as const;
  return {
    begin() {
      path.restart();
      below.restart();
    },
    step(s) {
      const [bx, by, bz] = at(s);
      path.grow(bx, by, bz);
      below.grow(bx, 0.006, bz);
    },
    draw(s, _, time) {
      const [bx, by, bz] = at(s);
      ball.position.set(bx, by, bz);
      ball.rotation.y = s.turned * 0.25;
      path.reach(bx, by, bz);
      below.reach(bx, 0.006, bz);
      const [a = 0, , c = 0] = s.side;
      push.set(bx, by, bz, a, 0, c, s.end ? 0 : 0.4, RADIUS);
      // The wall jumps when the ball comes.
      for (const { figure, late } of wall) {
        const since = time - 0.16 - late;
        figure.position.y = Math.max(0, 2.1 * since - 4.9 * since * since) / UNIT;
      }
    },
  };
};
export default world;
