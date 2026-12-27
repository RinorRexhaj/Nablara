import type { SceneMaker } from '@nablara/lab/kit';
import { pure } from '@nablara/sim/colour';
import { type DropParams, type DropState, throughDrop, waterSlows } from '@nablara/sim/rainbow';
import { Color, Mesh, MeshLambertMaterial, SphereGeometry } from 'three';

const COLOURS = [660, 620, 590, 560, 520, 485, 450, 420];
const OUT = 3.4;
const CROWD = 44;

const idea: SceneMaker<DropParams, DropState> = (kit) => {
  kit.light([-3, 4, 4]);
  kit.add(
    new Mesh(
      new SphereGeometry(1, 64, 40),
      new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity: 0.2, depthWrite: false }),
    ),
  );
  kit.lines(
    Array.from({ length: 96 }, (_, i) =>
      [i, i + 1].map((n) => [Math.cos((n * Math.PI) / 48), Math.sin((n * Math.PI) / 48), 0] as const),
    ).flat(),
    'line',
  );
  // Light that comes in evenly all over the upper half of the drop, and where one colour of it goes.
  const crowd = kit.moving(CROWD, 'shade', 0.5);
  for (let i = 0; i < CROWD; i++) {
    const { points, way } = throughDrop((i + 0.5) / CROWD, waterSlows(590));
    const [x, y] = points[2] ?? [0, 0];
    crowd.line(x, y, 0, x + OUT * way[0], y + OUT * way[1], 0);
  }
  crowd.show();
  const white = kit.curve(4, 'ink', 4);
  const rays = COLOURS.map((nm) => ({ nm, curve: kit.curve(4, new Color().setRGB(...pure(nm)), 3) }));
  const back = kit.moving(20, 'shade');
  const arc = kit.moving(24, 'shade');
  return {
    draw(_, p) {
      const main = throughDrop(p.high, waterSlows(590));
      const [ix, iy] = main.points[0] ?? [0, 0];
      white.through([-OUT - 1, iy, 0, ix, iy, 0]);
      for (const [n, { nm, curve }] of rays.entries()) {
        const { points, way } = throughDrop(p.high, waterSlows(nm));
        const z = 0.004 * n;
        const flat = points.flatMap(([x, y]) => [x, y, z]);
        const [x, y] = points[2] ?? [0, 0];
        curve.through([...flat, x + OUT * way[0], y + OUT * way[1], z]);
      }
      // The angle between the way out and the way back to the sun.
      const [x, y] = main.points[2] ?? [0, 0];
      back.wipe();
      for (let i = 0; i < 14; i++) back.line(x - i * 0.22, y, 0, x - i * 0.22 - 0.12, y, 0);
      back.show();
      arc.wipe();
      const r = 1.5;
      for (let i = 0; i < 24; i++) {
        const [a, b] = [Math.PI + (main.angle * i) / 24, Math.PI + (main.angle * (i + 1)) / 24];
        arc.line(x + r * Math.cos(a), y + r * Math.sin(a), 0, x + r * Math.cos(b), y + r * Math.sin(b), 0);
      }
      arc.show();
    },
  };
};
export default idea;
