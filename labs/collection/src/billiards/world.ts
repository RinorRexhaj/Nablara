import type { SceneMaker } from '@nablara/lab/kit';
import { type BilliardParams, type BilliardState, POOL_BALL } from '@nablara/sim/billiards';
import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, TorusGeometry } from 'three';
import { poolBall, turn } from './ball.ts';
import { POOL } from './index.ts';

/** One scene unit is 60 cm. The balls are drawn a little too big. */
const UNIT = 0.6;
const R = POOL_BALL / UNIT;

const world: SceneMaker<BilliardParams, BilliardState> = (kit) => {
  kit.light([-1, 6, 2]);
  const [long, wide] = (POOL.half ?? [1, 1]).map((v) => v / UNIT) as [number, number];
  const rail = 0.14;
  kit.solid({
    land: [new BoxGeometry(2 * long + 0.1, 0.06, 2 * wide + 0.1).translate(0, -0.03, 0)],
    shade: [
      ...[-1, 1].map((side) =>
        new BoxGeometry(2 * (long + rail), 0.16, rail).translate(0, -0.01, side * (wide + rail / 2)),
      ),
      ...[-1, 1].map((side) => new BoxGeometry(rail, 0.16, 2 * wide).translate(side * (long + rail / 2), -0.01, 0)),
      new BoxGeometry(2 * long, 0.16, 2 * wide).translate(0, -0.16, 0),
    ],
  });
  kit.solid(
    {
      ground: POOL.pockets.map(([x, z]) =>
        new CylinderGeometry(0.1, 0.1, 0.012, 28).translate((x * 0.985) / UNIT, 0.07, (z * 0.985) / UNIT),
      ),
    } as never,
    { edge: null },
  );
  kit.solid(
    {
      line: POOL.pockets.map(([x, z]) =>
        new TorusGeometry(0.1, 0.008, 6, 32)
          .rotateX(Math.PI / 2)
          .translate((x * 0.985) / UNIT, 0.076, (z * 0.985) / UNIT),
      ),
      soft: [
        new CircleGeometry(0.012, 12).rotateX(-Math.PI / 2).translate(long / 2, 0.002, 0),
        new CircleGeometry(0.012, 12).rotateX(-Math.PI / 2).translate(-long / 2, 0.002, 0),
      ],
    },
    { edge: null },
  );
  const balls = POOL.balls.map((_, i) => poolBall(kit, R * 1.15, i === 1));
  const path = kit.path('plus', { width: 2, spacing: 0.02 });
  const aim = kit.moving(80, 'soft');
  const ghost = kit.solid({ soft: [new TorusGeometry(R * 1.1, 0.006, 6, 32).rotateX(Math.PI / 2)] }, { edge: null });
  const cue = kit.add(new Group());
  cue.add(
    kit.solid(
      {
        lit: [new CylinderGeometry(0.011, 0.024, 2.2, 14).rotateZ(-Math.PI / 2).translate(-1.12, 0, 0)],
        plus: [new CylinderGeometry(0.0115, 0.0115, 0.03, 14).rotateZ(-Math.PI / 2).translate(-0.005, 0, 0)],
      },
      { edge: null },
    ),
  );
  const [white = [0, 0], red = [0, 0]] = POOL.balls;
  return {
    begin(_, p) {
      path.restart();
      // Where the white ball will meet the red one, or the cushion.
      const way = [Math.cos(p.aim), Math.sin(p.aim)] as const;
      const [dx, dz] = [red[0] - white[0], red[1] - white[1]];
      const along = dx * way[0] + dz * way[1];
      const beside = dx * way[1] - dz * way[0];
      const near = 2 * POOL_BALL;
      const meets = along > 0 && Math.abs(beside) < near;
      const wall = Math.min(
        way[0] > 0 ? ((POOL.half?.[0] ?? 1) - white[0]) / way[0] : 9,
        way[1] > 0 ? ((POOL.half?.[1] ?? 1) - white[1]) / way[1] : 9,
      );
      const far = meets ? along - Math.sqrt(near ** 2 - beside ** 2) : wall;
      aim.wipe();
      const dash = (x: number, z: number, u: number, v: number, length: number) => {
        for (let d = 0.02; d < length - 0.01; d += 0.04)
          aim.line(
            (x + u * d) / UNIT,
            0.01,
            (z + v * d) / UNIT,
            (x + u * (d + 0.02)) / UNIT,
            0.01,
            (z + v * (d + 0.02)) / UNIT,
          );
      };
      dash(white[0], white[1], way[0], way[1], far);
      const [gx, gz] = [white[0] + way[0] * far, white[1] + way[1] * far];
      ghost.visible = meets;
      ghost.position.set(gx / UNIT, 0.01, gz / UNIT);
      if (meets) dash(red[0], red[1], (red[0] - gx) / near, (red[1] - gz) / near, 0.28);
      aim.show();
    },
    step: (s) => path.grow((s.at[0] ?? 0) / UNIT, 0.008, (s.at[1] ?? 0) / UNIT),
    draw(s, p, time) {
      for (const [i, ball] of balls.entries()) {
        const gone = (s.gone[i] ?? 0) > 0.5;
        ball.position.set((s.at[i * 2] ?? 0) / UNIT, gone ? -0.12 : R * 1.15, (s.at[i * 2 + 1] ?? 0) / UNIT);
        ball.visible = !gone;
        turn(ball, s.turned, i);
      }
      path.reach((s.at[0] ?? 0) / UNIT, 0.008, (s.at[1] ?? 0) / UNIT);
      const back = 0.04 + Math.min(1.2, time * 3);
      cue.visible = back < 1.1;
      cue.rotation.set(0, -p.aim, 0);
      const away = R * 1.15 * Math.sqrt(1 - p.tip ** 2) + back;
      cue.position.set(
        white[0] / UNIT - away * Math.cos(p.aim),
        R * 1.15 * (1 + p.tip),
        white[1] / UNIT - away * Math.sin(p.aim),
      );
      cue.rotation.z = -0.09;
    },
  };
};
export default world;
