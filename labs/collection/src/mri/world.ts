import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet, solid } from '@nablara/scene/pieces';
import { brightness, type HeadParams, type HeadState, lineAt, SIDE, TISSUES } from '@nablara/sim/mri';
import { BoxGeometry, Color } from 'three';
import { scanner } from '../shared/patient.ts';

/** The picture: its middle and size. The echoes stand beside it. */
const [X, BIG] = [0.62, 2.05];
const [ECHO, SMALL] = [2.22, 0.86];

const world: SceneMaker<HeadParams, HeadState> = (kit) => {
  kit.outdoors(-1.12, 6, { share: 0.22, light: [-2, 4, 5] });
  const machine = scanner(kit, { depth: 1, inside: 1.62 });
  machine.position.set(-1.62, -0.28, -0.6);
  machine.rotation.y = 0.5;
  const frame = kit.add(
    solid(
      [
        [
          kit.color('shade'),
          [
            new BoxGeometry(BIG + 0.08, BIG + 0.08, 0.05).translate(X, 0, -0.04),
            new BoxGeometry(SMALL + 0.06, SMALL + 0.06, 0.05).translate(ECHO, -0.3, -0.04),
          ],
        ],
      ],
      null,
    ),
  );
  frame.renderOrder = 0;
  const picture = kit.add(new Sheet(SIDE, SIDE, BIG, BIG));
  picture.position.set(X, 0, 0);
  const echoes = kit.add(new Sheet(SIDE, SIDE, SMALL, SMALL));
  echoes.position.set(ECHO, -0.3, 0);
  kit.label('Slice of the head', [X, -BIG / 2 - 0.13, 0]);
  kit.label('Echoes', [ECHO, -0.3 - SMALL / 2 - 0.12, 0]);
  const grey = kit.range(new Color('#05080b'), new Color('#ffffff'), 200);
  const [empty, newest] = [new Color('#10161d'), kit.color('push')];
  let shown = '';
  return {
    draw(s, p) {
      const line = Math.floor(s.line);
      const now = `${line} ${p.pause} ${p.wait} ${s.time < 0.2}`;
      if (now === shown) return;
      shown = now;
      // Scanners set the brightness by the brightest tissue.
      const most = Math.max(...TISSUES.map(({ name }) => brightness(name, p.pause, p.wait)));
      picture.show((i, j) => {
        const k = j * SIDE + i;
        return [grey((Math.hypot(s.real[k] ?? 0, s.imaginary[k] ?? 0) / most) ** 0.85), 1];
      });
      const last = lineAt(line - 1) + SIDE / 2;
      echoes.show((i, j) => {
        const loud = s.echo[j * SIDE + i] ?? 0;
        if (line && line < p.lines && j === last) return [newest, 1];
        return loud > 0 ? [grey(Math.log10(1 + loud / most) / 3.4), 1] : [empty, 1];
      });
    },
  };
};
export default world;
