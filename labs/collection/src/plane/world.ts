import type { SceneMaker } from '@nablara/lab/kit';
import { type Point, scatter } from '@nablara/scene/pieces';
import { STORM, type StormParams, type StormState } from '@nablara/sim/lightning';
import { CapsuleGeometry, ConeGeometry, Group, SphereGeometry } from 'three';
import { needles } from '../shared/needles.ts';
import { plate } from '../shared/shapes.ts';

/** Twelve squares are one scene unit. */
const CELL = 1 / 12;
const { wide: W, high: H } = STORM;
const X = (i: number) => ((i % W) - (W - 1) / 2) * CELL;
const Y = (i: number) => Math.floor(i / W) * CELL;

const world: SceneMaker<StormParams, StormState> = (kit) => {
  kit.outdoors(0, 7, { share: 0.24, light: [-3, 6, 5] });
  const top = (H - 1) * CELL;
  const puffs = Array.from({ length: 46 }, (_, i) => {
    const r = 0.42 + 0.5 * scatter(i, 1);
    return new SphereGeometry(r, 14, 10)
      .scale(1.3, 0.62, 1)
      .translate((scatter(i, 2) - 0.5) * 7.4, top + 0.24 + scatter(i, 3) * 0.55, (scatter(i, 4) - 0.6) * 2.2);
  });
  const cloud = kit.solid({ line: puffs }, { edge: null });
  kit.solid(
    {
      shade: Array.from({ length: 22 }, (_, i) =>
        new ConeGeometry(0.1, 0.3, 8).translate((scatter(i, 5) - 0.5) * 8, 0.15, -0.8 - scatter(i, 6) * 1.6),
      ),
    },
    { edge: null },
  );
  const plane = kit.add(new Group());
  const wing = (side: number, root: number, tip: number, span: number, back: number) =>
    plate(
      [
        [root / 2, 0],
        [root / 2 - back, span],
        [root / 2 - back - tip, span],
        [-root / 2, 0],
      ],
      0.035,
    ).rotateX((side * Math.PI) / 2);
  plane.add(
    kit.solid(
      {
        ink: [
          new CapsuleGeometry(0.12, 1.36, 8, 22).rotateZ(Math.PI / 2),
          ...[-1, 1].flatMap((side) => [
            wing(side, 0.42, 0.14, 0.95, 0.42),
            wing(side, 0.2, 0.09, 0.36, 0.17).translate(-0.68, 0.04, 0),
          ]),
          plate(
            [
              [0.12, 0],
              [-0.12, 0.32],
              [-0.26, 0.32],
              [-0.2, 0],
            ],
            0.03,
          ).translate(-0.6, 0.06, 0),
        ],
        shade: [-1, 1].map((side) =>
          new CapsuleGeometry(0.055, 0.16, 6, 14).rotateZ(Math.PI / 2).translate(0.12, -0.11, side * 0.4),
        ),
      },
      { edge: null },
    ),
  );
  const branches = kit.moving(3000, 'soft', 0.75);
  const main = kit.curve(600, 'ink', 4);
  const flash = kit.shine(9, kit.color('field'), 0);
  flash.position.set(0, top * 0.55, -0.6);
  const places: { at: Point; cell: number }[] = [];
  for (let y = 4; y < H - 3; y += 5)
    for (let x = 5; x < W - 3; x += 5) places.push({ at: [X(y * W + x), y * CELL, -0.02], cell: y * W + x });
  const cells = new Map(places.map(({ at, cell }) => [at, cell]));
  const field = needles(
    kit,
    places.map(({ at }) => at),
    0.3,
    [0, 0, 1],
  );
  const pale = kit.color('line');
  const point = (i: number): Point => [
    X(i) + (scatter(i, 7) - 0.5) * CELL * 0.8,
    Y(i) + (scatter(i, 8) - 0.5) * CELL * 0.6,
    (scatter(Math.floor(i / W / 4), 9) - 0.5) * 0.12,
  ];
  return {
    draw(s, p) {
      plane.position.set((Math.round(p.across) - (W - 1) / 2) * CELL, Math.round(p.up) * CELL, 0);
      field.draw((at) => {
        const i = cells.get(at) ?? 0;
        const v = (n: number) => s.volts[n] ?? 0;
        // From plus to minus: the ground here is plus, and the cloud minus.
        return [v(i - 1) - v(i + 1), v(i - W) - v(i + W), 0];
      }, 0.09);
      branches.wipe();
      const count = s.tree.length;
      for (let n = 1; n < count; n++)
        branches.line(
          ...point(s.tree[n] ?? 0),
          ...point(s.from[n] ?? 0),
          s.stage === 2 && s.flash < 0.05 ? pale : undefined,
        );
      branches.show();
      // The way from the cloud to the ground, which lights up when it is complete.
      const way: number[] = [];
      if (s.stage === 2) {
        const parent = new Map<number, number>(s.tree.map((cell, n) => [cell, s.from[n] ?? cell]));
        let at = s.tree.at(-1) ?? 0;
        for (let i = 0; i < 500; i++) {
          way.push(...point(at));
          const next = parent.get(at);
          if (next === at) break;
          if (next !== undefined) at = next;
          else {
            // It left the metal here. It came in where the first branch touched the skin.
            const entry = s.tree.find(
              (cell) =>
                Math.abs((cell % W) - p.across) < 11 &&
                Math.abs(Math.floor(cell / W) - p.up) < 4 &&
                parent.has(cell) &&
                cell !== at,
            );
            if (entry === undefined || entry === at) break;
            at = entry;
          }
        }
      }
      main.visible = way.length > 3;
      if (main.visible) main.through(way);
      flash.material.opacity = 0.5 * s.flash;
      cloud.material.emissive
        .copy(kit.color('field'))
        .multiplyScalar(0.05 + 0.6 * s.flash + (s.stage === 1 ? 0.06 : 0));
    },
  };
};
export default world;
