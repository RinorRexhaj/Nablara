import type { SceneMaker } from '@nablara/lab/kit';
import { limb, type Point } from '@nablara/scene/pieces';
import type { LoopParams, LoopState } from '@nablara/sim/magnets';
import { BoxGeometry, CylinderGeometry, Group } from 'three';

/** Half the width of the coil, and half its length. The axle lies along z, and the field along x. */
const W = 0.72;
const L = 0.95;
const DOTS = 26;

const idea: SceneMaker<LoopParams, LoopState> = (kit) => {
  kit.light([-2, 4, 3]);
  const magnet = (x: number) => [new BoxGeometry(0.62, 1.5, 1.9).translate(x, 0, 0)];
  kit.solid({ land: magnet(-1.75), body: magnet(1.75) });
  kit.label('N', [-1.75, 0.95, 0.95]);
  kit.label('S', [1.75, 0.95, 0.95]);
  const lines = kit.moving(120, 'field');
  const coil = kit.add(new Group());
  const corners: Point[] = [
    [0, W, L],
    [0, W, -L],
    [0, -W, -L],
    [0, -W, L],
  ];
  const sides = corners.map((corner, i) => limb(corner, corners[(i + 1) % 4] as Point, 0.045));
  coil.add(
    kit.solid(
      { soft: [...sides, limb([0, 0, L], [0, 0, L + 0.55], 0.035), limb([0, 0, -L], [0, 0, -L - 0.35], 0.035)] },
      { edge: null },
    ),
  );
  // The ring that hands the current on: cut in two halves when it swaps the current, and whole when it doesn't.
  const half = (turn: number, gap: number) =>
    new CylinderGeometry(0.17, 0.17, 0.24, 24, 1, false, turn + gap, Math.PI - 2 * gap)
      .rotateX(Math.PI / 2)
      .translate(0, 0, L + 0.34);
  const cut = kit.solid({ ink: [half(Math.PI / 2, 0.18), half(-Math.PI / 2, 0.18)] }, { edge: null });
  const whole = kit.solid({ ink: [half(0, 0), half(Math.PI, 0)] }, { edge: null });
  coil.add(cut, whole);
  kit.solid({ shade: [-1, 1].map((side) => new BoxGeometry(0.22, 0.09, 0.14).translate(side * 0.29, 0, L + 0.34)) });
  const pushes = [kit.arrow('push', 0.1), kit.arrow('push', 0.1)];
  const current = kit.dots(DOTS, 0.1, 'minus');
  let flow = 0;
  let last = 0;
  return {
    begin() {
      flow = last = 0;
    },
    draw(s, p, time) {
      coil.rotation.z = s.angle;
      cut.visible = p.swap > 0;
      whole.visible = !cut.visible;
      lines.wipe();
      for (let y = -0.6; y < 0.7; y += 0.24)
        for (const z of [-0.8, -0.27, 0.27, 0.8]) {
          // Closer lines would be a stronger field. Here strength is shown by how long the marks are.
          const long = 0.12 + p.field * 0.55;
          for (const x of [-0.95, 0, 0.95]) lines.line(x - long, y, z, x + long, y, z);
        }
      lines.show();
      // The upper side at angle 0 is pushed up or down, and the lower side the other way.
      const [x, y] = [-W * Math.sin(s.angle), W * Math.cos(s.angle)];
      const push = s.current * p.field * 0.75;
      pushes[0]?.set(x, y, 0, 0, push, 0, 1, 0.05);
      pushes[1]?.set(-x, -y, 0, 0, -push, 0, 1, 0.05);
      flow += s.current * Math.max(0, time - last) * 2.6;
      last = time;
      const round = 4 * W + 4 * L;
      for (let i = 0; i < DOTS; i++) {
        let d = ((((i / DOTS) * round + flow) % round) + round) % round;
        let at: Point = [0, W, L];
        for (const [n, from] of corners.entries()) {
          const to = corners[(n + 1) % 4] as Point;
          const long = Math.abs(to[1] - from[1]) + Math.abs(to[2] - from[2]);
          if (d <= long) {
            at = [0, from[1] + ((to[1] - from[1]) * d) / long, from[2] + ((to[2] - from[2]) * d) / long];
            break;
          }
          d -= long;
        }
        const [cos, sin] = [Math.cos(s.angle), Math.sin(s.angle)];
        current.put(i, -sin * at[1] + 0.06 * cos, cos * at[1] + 0.06 * sin, at[2]);
      }
      current.show(p.volts ? DOTS : 0);
    },
  };
};
export default idea;
