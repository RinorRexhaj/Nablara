import type { SceneMaker } from '@nablara/lab/kit';
import { limb, type Point } from '@nablara/scene/pieces';
import type { CrankParams, CrankState } from '@nablara/sim/magnets';
import { BoxGeometry, Color, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { gridOf, needles } from '../shared/needles.ts';
import { pipe } from '../shared/shapes.ts';

const COIL_X = 1.18;
const LAMP: Point = [0, 1.45, -0.35];

const idea: SceneMaker<CrankParams, CrankState> = (kit) => {
  kit.light([-2, 4, 3]);
  const magnet = kit.add(new Group());
  magnet.add(
    kit.solid({
      ink: [new BoxGeometry(0.62, 0.34, 0.34).translate(0.31, 0, 0)],
      body: [new BoxGeometry(0.62, 0.34, 0.34).translate(-0.31, 0, 0)],
      soft: [
        new CylinderGeometry(0.05, 0.05, 1.15, 18).rotateX(Math.PI / 2).translate(0, 0, 0.5),
        limb([0, 0, 1.05], [0, 0.52, 1.05], 0.045),
        limb([0, 0.52, 1.05], [0, 0.52, 1.35], 0.06),
      ],
    }),
  );
  const windings = [-1, 1].map((side) => {
    const turns = kit.solid(
      {
        land: Array.from({ length: 10 }, (_, i) =>
          new TorusGeometry(0.44, 0.03, 10, 44).rotateY(Math.PI / 2).translate(side * (COIL_X + i * 0.062), 0, 0),
        ),
      },
      { edge: null },
    );
    return { turns, side };
  });
  // The wires go up to the lamp from the outer ends of both coils.
  kit.solid(
    {
      shade: [
        pipe(
          [
            [-COIL_X, 0.44, 0],
            [-COIL_X, 1.2, -0.35],
            [-0.1, 1.2, -0.35],
          ],
          0.02,
        ),
        pipe(
          [
            [COIL_X, 0.44, 0],
            [COIL_X, 1.2, -0.35],
            [0.1, 1.2, -0.35],
          ],
          0.02,
        ),
      ],
      soft: [new CylinderGeometry(0.1, 0.1, 0.16, 20).translate(0, 1.2, -0.35)],
    },
    { edge: null },
  );
  const bulb = kit.ball(0.2, 'body');
  bulb.position.set(...LAMP);
  kit.solid({ soft: [new SphereGeometry(0.03, 10, 8).translate(...LAMP)] }, { edge: null });
  const [dark, bright] = [kit.color('body'), new Color('#ffb53d')];
  // Rays around the lamp. On pale ground a glow would not show.
  const rays = kit.moving(24, 'push');
  const field = needles(
    kit,
    gridOf(2.3, 1.05, 0.3, (x, y) => [x, y, -0.02]),
    0.24,
    [0, 0, 1],
  );
  const gap = kit.moving(4, 'shade');
  return {
    draw(s, p) {
      magnet.rotation.z = s.angle;
      for (const { turns, side } of windings) {
        const wide = 0.35 + (0.85 * p.wires) / 500;
        turns.scale.x = wide;
        turns.position.x = side * COIL_X * (1 - wide);
      }
      const [mx, my] = [Math.cos(s.angle), Math.sin(s.angle)];
      field.draw(([x, y]) => {
        const r = Math.hypot(x, y);
        if (r < 0.74 || (Math.abs(x) > COIL_X - 0.15 && Math.abs(y) < 0.6)) return [0, 0, 0];
        const along = (3 * (mx * x + my * y)) / r ** 5;
        return [along * x - mx / r ** 3, along * y - my / r ** 3, 0];
      }, 1.4);
      const glow = Math.min(1, s.glow / 2.2);
      (bulb.material as unknown as { color: typeof dark }).color.lerpColors(dark, bright, Math.sqrt(glow));
      rays.wipe();
      if (glow > 0.02)
        for (let i = 0; i < 24; i++) {
          const turn = (i * Math.PI) / 12;
          const [c, d] = [Math.cos(turn), Math.sin(turn)];
          const [from, to] = [0.27, 0.27 + 0.45 * Math.sqrt(glow) * (i % 2 ? 0.7 : 1)];
          rays.line(LAMP[0] + from * c, LAMP[1] + from * d, LAMP[2], LAMP[0] + to * c, LAMP[1] + to * d, LAMP[2]);
        }
      rays.show();
      // The switch: a gap in the wire while the lamp is cut off.
      gap.wipe();
      if (!p.lamp) for (const side of [-0.09, 0.09]) gap.line(-0.6 - side, 1.08, -0.3, -0.6 + side, 1.32, -0.3);
      gap.show();
    },
  };
};
export default idea;
