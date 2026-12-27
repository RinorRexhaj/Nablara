import type { SceneMaker } from '@nablara/lab/kit';
import { limb, person, scatter } from '@nablara/scene/pieces';
import { MASTS, type MastParams, type MastState, YOU } from '@nablara/sim/satnav';
import { BoxGeometry, ConeGeometry, SphereGeometry } from 'three';

/** One scene unit is 1 km. North is away from you. */
const ROUND = 96;

const idea: SceneMaker<MastParams, MastState> = (kit) => {
  kit.bench(0, 4.5, 3, 0.5);
  // A little of a town, so that it reads as a map: a river, roads and houses.
  const flat = (points: readonly (readonly [number, number])[], role: 'line' | 'shade', width: number) =>
    kit.curve(points.length - 1, role, width).through(points.flatMap(([x, z]) => [x, 0.004, z]));
  flat(
    Array.from({ length: 40 }, (_, i) => [-4.5 + i * 0.231, 1.15 + 0.5 * Math.sin(i * 0.21) - i * 0.045] as const),
    'line',
    11,
  );
  flat(
    [
      [-4.5, -1.1],
      [-1.6, -0.75],
      [1.3, -1.35],
      [4.5, -0.9],
    ],
    'shade',
    2,
  );
  flat(
    [
      [-1.9, 3],
      [-1.6, -0.75],
      [-2.1, -3],
    ],
    'shade',
    2,
  );
  flat(
    [
      [2.3, 3],
      [1.3, -1.35],
      [1.5, -3],
    ],
    'shade',
    2,
  );
  kit.solid({
    body: Array.from({ length: 26 }, (_, i) => {
      const [x, z] = [-3.9 + 7.8 * scatter(i, 1), -2.7 + 5.2 * scatter(i, 2)];
      return new BoxGeometry(0.16 + 0.16 * scatter(i, 3), 0.05 + 0.12 * scatter(i, 4), 0.16).translate(x, 0.05, z);
    }),
  });
  const masts = MASTS.map(([x, y]) => {
    const legs = [0, 1, 2].map((i) => {
      const turn = (i * 2 * Math.PI) / 3;
      return limb([0.13 * Math.cos(turn), 0, 0.13 * Math.sin(turn)], [0, 0.72, 0], 0.016);
    });
    const mast = kit.solid(
      { shade: legs, push: [new SphereGeometry(0.055, 16, 12).translate(0, 0.75, 0)] },
      { edge: null },
    );
    mast.position.set(x, 0, -y);
    return mast;
  });
  const you = kit.solid({ ink: person() }, { edge: null });
  you.scale.setScalar(0.24);
  you.position.set(YOU[0], 0, -YOU[1]);
  kit.solid({ body: [new ConeGeometry(0.2, 0.02, 40).translate(YOU[0], 0.01, -YOU[1])] }, { edge: null });
  const circles = MASTS.map(() => kit.curve(ROUND + 1, 'field', 3));
  const pulse = kit.moving(ROUND * 3, 'field', 0.45);
  return {
    draw(s, p) {
      pulse.wipe();
      for (const [n, [x, y]] of MASTS.entries()) {
        const on = n < p.masts;
        const r = s.far[n] ?? 0;
        (masts[n] as (typeof masts)[number]).scale.setScalar(on ? 1 : 0.6);
        const circle = circles[n] as (typeof circles)[number];
        circle.visible = on && r > 0.02;
        if (!circle.visible) continue;
        const way: number[] = [];
        for (let i = 0; i <= ROUND; i++) {
          const turn = (i * 2 * Math.PI) / ROUND;
          way.push(x + r * Math.cos(turn), 0.015, -y + r * Math.sin(turn));
        }
        circle.through(way);
        // The signal on its way out, from the mast to the circle.
        const now = ((s.time * 0.5 + n * 0.21) % 1) * r;
        for (let i = 0; i < ROUND; i++) {
          const [a, b] = [(i * 2 * Math.PI) / ROUND, ((i + 1) * 2 * Math.PI) / ROUND];
          pulse.line(
            x + now * Math.cos(a),
            0.012,
            -y + now * Math.sin(a),
            x + now * Math.cos(b),
            0.012,
            -y + now * Math.sin(b),
          );
        }
      }
      pulse.show();
    },
  };
};
export default idea;
