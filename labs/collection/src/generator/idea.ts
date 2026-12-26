import type { SceneMaker } from '@nablara/lab/kit';
import { lampLight, limb, type Point } from '@nablara/scene/pieces';
import type { CrankParams, CrankState } from '@nablara/sim/magnets';
import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
  // The lamp: a glass bulb on a metal screw, with a thin coil of wire in it that starts to glow.
  const [lx, ly, lz] = LAMP;
  const outline = [
    [0.075, -0.17],
    [0.085, -0.12],
    [0.13, -0.05],
    [0.175, 0.03],
    [0.19, 0.11],
    [0.175, 0.19],
    [0.13, 0.255],
    [0.06, 0.29],
    [0.001, 0.297],
  ] as const;
  const curve = new CatmullRomCurve3(outline.map(([r, y]) => new Vector3(r, y, 0)));
  const bulb = new Mesh(
    new LatheGeometry(
      curve.getPoints(40).map(({ x, y }) => new Vector2(Math.max(0, x), y)),
      40,
    ),
    kit.finish('glass'),
  );
  bulb.position.set(lx, ly, lz);
  bulb.renderOrder = 2;
  const screw = new Mesh(
    mergeGeometries([
      new CylinderGeometry(0.08, 0.08, 0.11, 24),
      ...[-0.035, 0, 0.035].map((y) => new TorusGeometry(0.08, 0.012, 8, 28).rotateX(Math.PI / 2).translate(0, y, 0)),
    ]),
    kit.finish('metal'),
  );
  screw.position.set(lx, ly - 0.215, lz);
  const coil = Array.from({ length: 73 }, (_, i): Point => {
    const turn = (i / 72) * 2 * Math.PI * 8;
    return [lx - 0.085 + (0.17 * i) / 72, ly + 0.1 + 0.016 * Math.sin(turn), lz + 0.016 * Math.cos(turn)];
  });
  const holders = [-1, 1].map((side) =>
    limb([lx + side * 0.03, ly - 0.17, lz], [lx + side * 0.085, ly + 0.1, lz], 0.006),
  );
  kit.solid({ soft: holders }, { edge: null });
  const wire = new Mesh(pipe(coil, 0.007), new MeshBasicMaterial());
  const halo = kit.add(lampLight(1.5, new Color('#ffb229')));
  halo.position.set(lx, ly + 0.1, lz);
  halo.renderOrder = 1;
  // Its light falls on the coils and on the magnet.
  const light = new PointLight('#ffb84d', 0, 6, 1.2);
  light.position.set(lx, ly + 0.1, lz + 0.5);
  kit.add(bulb, screw, wire, light);
  const [cold, red, bright] = [new Color('#3c3431'), new Color('#d8350c'), new Color('#fff0c4')];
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
      // A wire glows dark red first, and white when it is much hotter.
      if (glow < 0.08) wire.material.color.lerpColors(cold, red, glow / 0.08);
      else wire.material.color.lerpColors(red, bright, Math.min(1, (glow - 0.08) / 0.4));
      halo.material.opacity = Math.sqrt(glow);
      halo.scale.setScalar(0.7 + 1.1 * Math.sqrt(glow));
      light.intensity = 5 * glow;
      // The switch: a gap in the wire while the lamp is cut off.
      gap.wipe();
      if (!p.lamp) for (const side of [-0.09, 0.09]) gap.line(-0.6 - side, 1.08, -0.3, -0.6 + side, 1.32, -0.3);
      gap.show();
    },
  };
};
export default idea;
