import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import { ELECTRONS, SHELL, type ShellParams, type ShellState, shellField } from '@nablara/sim/lightning';
import { BackSide, CylinderGeometry, Mesh, MeshLambertMaterial, SphereGeometry } from 'three';
import { needles } from '../shared/needles.ts';

/** One scene unit is the radius of the hollow ball, 10 cm. */
const idea: SceneMaker<ShellParams, ShellState> = (kit) => {
  kit.light([-2, 4, 3]);
  // Only its far half, so that it doesn't hide the field inside.
  const skin = new Mesh(
    new SphereGeometry(1, 56, 36),
    new MeshLambertMaterial({ color: kit.color('body'), transparent: true, opacity: 0.55, side: BackSide }),
  );
  kit.add(skin);
  const electrons = kit.dots(ELECTRONS, 0.06, 'minus');
  const ball = kit.ball(0.22, 'plus');
  const thread = kit.solid({ soft: [new CylinderGeometry(0.012, 0.012, 1.6, 8).translate(0, 1, 0)] }, { edge: null });
  const places: Point[] = [];
  for (let y = -1.65; y <= 1.7; y += 0.3) for (let x = -2; x <= 3.9; x += 0.3) places.push([x, y, 0]);
  const field = needles(kit, places, 0.27, [0, 0, 1]);
  const colours = { plus: kit.color('plus'), minus: kit.color('minus'), none: kit.color('shade') };
  let drawn = '';
  return {
    draw(s, p) {
      const x = p.away / SHELL;
      ball.position.x = thread.position.x = x;
      ball.scale.setScalar(0.65 + 0.25 * Math.abs(p.charge) * 1e6);
      (ball.material as MeshLambertMaterial).color.copy(
        p.charge > 0 ? colours.plus : p.charge < 0 ? colours.minus : colours.none,
      );
      skin.material.color.copy(kit.color(p.metal ? 'shade' : 'body'));
      const now = `${p.charge} ${p.away} ${p.metal} ${s.inside.toFixed(0)} ${s.busy.toFixed(2)}`;
      if (now === drawn) return;
      drawn = now;
      for (let i = 0; i < ELECTRONS; i++)
        electrons.put(i, (s.at[i * 3] ?? 0) * 1.01, (s.at[i * 3 + 1] ?? 0) * 1.01, (s.at[i * 3 + 2] ?? 0) * 1.01);
      electrons.show();
      field.draw((place) => {
        // Close to the skin the single electrons show, which real metal is far too fine for.
        const r = Math.hypot(place[0], place[1]);
        if (Math.abs(r - 1) < 0.14 || Math.hypot(place[0] - x, place[1]) < 0.36) return [0, 0, 0];
        return shellField(place, p, s);
      }, 1.2e6);
    },
  };
};
export default idea;
