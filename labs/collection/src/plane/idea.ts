import type { SceneMaker } from '@nablara/lab/kit';
import { Arrows, type Point } from '@nablara/scene/pieces';
import { ELECTRONS, SHELL, type ShellParams, type ShellState, shellField } from '@nablara/sim/lightning';
import { BackSide, CylinderGeometry, Group, Mesh, type MeshLambertMaterial, SphereGeometry, Vector3 } from 'three';

/** One scene unit is the radius of the hollow ball, 10 cm. */
const idea: SceneMaker<ShellParams, ShellState> = (kit) => {
  kit.light([-2, 4, 3]);
  // Its far half, seen from inside, and only a breath of the near half. So nothing hides the field in it.
  const round = new SphereGeometry(1, 72, 48);
  const skins = (['plastic', 'metal'] as const).map((kind) => {
    const far = kit.finish(kind);
    far.side = BackSide;
    far.depthWrite = false;
    const near = kit.finish(kind);
    Object.assign(near, { transparent: true, opacity: kind === 'metal' ? 0.22 : 0.14, depthWrite: false });
    const halves = [new Mesh(round, far), new Mesh(round, near)] as const;
    halves[0].renderOrder = -1; // behind everything else, electrons too
    return kit.add(new Group().add(...halves));
  });
  const electrons = kit.dots(ELECTRONS, 0.06, 'minus');
  const ball = kit.ball(0.22, 'plus');
  const thread = kit.solid({ soft: [new CylinderGeometry(0.012, 0.012, 1.6, 8).translate(0, 1, 0)] }, { edge: null });
  // The arrows fill the space. In front of the hollow ball there are none, so that one sees into it.
  const places: Point[] = [];
  for (const [z, step] of [
    [-1.5, 0.66],
    [-0.75, 0.66],
    [0, 0.35],
    [0.75, 0.66],
    [1.5, 0.66],
  ] as const)
    for (let y = -Math.floor(1.75 / step) * step; y <= 1.8; y += step)
      for (let x = -2; x <= 3.9; x += step)
        if (z <= 0 ? Math.abs(Math.hypot(x, y, z) - 1) > 0.14 || !z : Math.hypot(x, y) > 1.3) places.push([x, y, z]);
  const field = kit.add(new Arrows(places.length, kit.color('field'), 0.8));
  /** Take the ball and move it along this line. */
  const held = kit.handle(
    {
      at: new Vector3(),
      reach: 0.3,
      track: { line: [1, 0, 0] },
      set: ({ x }) => ({ away: x * SHELL }),
    },
    [
      [1.8, 0, 0],
      [3.6, 0, 0],
    ],
  );
  const colours = { plus: kit.color('plus'), minus: kit.color('minus'), none: kit.color('shade') };
  let drawn = '';
  return {
    draw(s, p) {
      const x = p.away / SHELL;
      ball.position.x = thread.position.x = held.at.x = x;
      ball.scale.setScalar(0.65 + 0.25 * Math.abs(p.charge) * 1e6);
      (ball.material as MeshLambertMaterial).color.copy(
        p.charge > 0 ? colours.plus : p.charge < 0 ? colours.minus : colours.none,
      );
      for (const [i, skin] of skins.entries()) skin.visible = i === p.metal;
      const now = `${p.charge} ${p.away} ${p.metal} ${s.inside.toFixed(0)} ${s.busy.toFixed(2)}`;
      if (now === drawn) return;
      drawn = now;
      for (let i = 0; i < ELECTRONS; i++)
        electrons.put(i, (s.at[i * 3] ?? 0) * 1.01, (s.at[i * 3 + 1] ?? 0) * 1.01, (s.at[i * 3 + 2] ?? 0) * 1.01);
      electrons.show();
      field.wipe();
      for (const place of places) {
        const [a, b, c] = place;
        // Close to the skin the single electrons show, which real metal is far too fine for.
        if (Math.abs(Math.hypot(a, b, c) - 1) < 0.14 || Math.hypot(a - x, b, c) < 0.4) continue;
        const [u, v, w] = shellField(place, p, s);
        const strong = Math.min(1, (Math.hypot(u, v, w) / 1.2e6) ** 0.45);
        if (strong > 0.05) field.put(a, b, c, u, v, w, 0.36 * strong);
      }
      field.done();
    },
  };
};
export default idea;
