import type { SceneMaker } from '@nablara/lab/kit';
import { WingFlow, type WingParams, type WingState } from '@nablara/sim/wing';
import { plate } from '../shared/shapes.ts';

/** The wing is this many scene units wide. */
const UNIT = 1.55;
const DEEP = 1.3;
const LINES = 76;

const idea: SceneMaker<WingParams, WingState> = (kit) => {
  kit.light([-2, 4, 3]);
  const wing = kit.mold('body');
  const outline = kit.curve(120, 'soft', 2);
  const smoke = kit.dots(400, 0.058, 'field');
  const over = kit.color('field');
  const under = kit.color('soft');
  const skin = kit.moving(LINES * 2, 'push');
  const lift = kit.arrow('push', 0.13);
  // The tunnel: its floor, its roof, and where the smoke comes from.
  const [left, right, top] = [-1.6 * UNIT, 2 * UNIT, 1.06 * UNIT];
  kit.lines(
    [-1, 1].flatMap(
      (side) =>
        [
          [left, side * top, -DEEP / 2],
          [right, side * top, -DEEP / 2],
          [left, side * top, DEEP / 2],
          [right, side * top, DEEP / 2],
        ] as const,
    ),
    'line',
  );
  let drawn = '';
  let flow = new WingFlow({ angle: 0, curve: 0 });
  return {
    draw(s, p) {
      const shape = `${p.angle} ${p.curve}`;
      if (shape !== drawn) {
        drawn = shape;
        flow = new WingFlow(p);
        const edge = flow.skin(120).map(([x, y]) => [x * UNIT, y * UNIT] as const);
        wing.take(plate(edge, DEEP));
        outline.through(edge.flatMap(([x, y]) => [x, y, DEEP / 2 + 0.004]));
        skin.wipe();
        const points = flow.skin(LINES);
        for (const [i, [x, y, speed]] of points.entries()) {
          const [[ax, ay], [bx, by]] = [points[i - 1] ?? [x, y], points[i + 1] ?? [x, y]];
          // Where the air is faster than the wind it pulls outward, and where it is slower it pushes inward.
          const size = Math.hypot(bx - ax, by - ay) || 1;
          const [nx, ny] = [(by - ay) / size, (ax - bx) / size];
          const long = Math.min(0.4, Math.abs(speed ** 2 - 1) * 0.16);
          if (long < 0.012 || i % 2) continue;
          const [low, high] = [0.012, 0.012 + long];
          const [tail, tip] = speed > 1 ? [low, high] : [high, low];
          const head = tip + Math.sign(tail - tip) * Math.min(0.035, long / 2);
          const to = (out: number, along: number) =>
            [(x + nx * out - ny * along) * UNIT, (y + ny * out + nx * along) * UNIT, DEEP / 2] as const;
          skin.line(...to(tail, 0), ...to(tip, 0));
          for (const side of [-0.014, 0.014]) skin.line(...to(tip, 0), ...to(head, side));
        }
        skin.show();
      }
      const count = s.at.length / 2;
      for (let i = 0; i < count; i++) {
        const [x, y] = [(s.at[i * 2] ?? 0) * UNIT, (s.at[i * 2 + 1] ?? 0) * UNIT];
        smoke.put(i, x, y, DEEP / 2 + 0.03);
        smoke.color(i, flow.stream([s.zeta[i * 2] ?? 0, s.zeta[i * 2 + 1] ?? 0]) > 0 ? over : under);
      }
      smoke.show(count);
      lift.set(-0.22 * UNIT, 0, DEEP / 2 + 0.05, 0, s.lift, 0, 0.0021, 0.16);
    },
  };
};
export default idea;
