import type { SceneMaker } from '@nablara/lab/kit';
import { type Point, scatter } from '@nablara/scene/pieces';
import type { SailParams, SailState } from '@nablara/sim/sail';
import { ConeGeometry, CylinderGeometry, SphereGeometry } from 'three';
import { boat } from './boat.ts';
import { BUOY } from './index.ts';

/** One scene unit is 55 m. The buoy lies toward −z, and so does the wind. */
const UNIT = 55;
const MIDDLE = 110 / UNIT;

const world: SceneMaker<SailParams, SailState> = (kit) => {
  kit.outdoors(-0.01, 7.5, { role: 'lit', share: 0.42, light: [-3, 6, 3] });
  const shore = Array.from({ length: 130 }, (_, i) => {
    const angle = (i / 130) * 2 * Math.PI;
    const r = 5.7 + 0.5 * Math.sin(3 * angle) + scatter(i, 2) * 0.7;
    const high = 0.22 + 0.2 * scatter(i, 3);
    return new ConeGeometry(0.11, high, 7).translate(r * Math.cos(angle) * 1.05, high / 2, r * Math.sin(angle));
  });
  kit.solid({ shade: shore }, { edge: null }).material.color.setScalar(1.3);
  const [bx, bz] = [BUOY[0] / UNIT, -BUOY[1] / UNIT + MIDDLE];
  kit.solid(
    {
      hot: [
        new CylinderGeometry(0.06, 0.09, 0.2, 18).translate(bx, 0.1, bz),
        new SphereGeometry(0.06, 16, 10).translate(bx, 0.22, bz),
      ],
    },
    { edge: null },
  );
  const ring: Point[] = [];
  for (let i = 0; i < 40; i++)
    for (const n of [i, i + 0.6])
      ring.push([
        bx + (BUOY[2] / UNIT) * Math.cos((n * Math.PI) / 20),
        0.004,
        bz + (BUOY[2] / UNIT) * Math.sin((n * Math.PI) / 20),
      ]);
  kit.lines(ring, 'ink');
  const wind = kit.moving(90, 'field', 0.7);
  const waves = kit.moving(160, 'soft', 0.28);
  for (let i = 0; i < 160; i++) {
    const [x, z] = [(scatter(i, 7) - 0.5) * 9.4, (scatter(i, 8) - 0.5) * 9.4];
    if (Math.hypot(x, z) < 5) waves.line(x - 0.07, 0, z, x + 0.07, 0, z);
  }
  waves.show();
  const model = boat(kit, 0.19);
  const path = kit.path('plus', { spacing: 0.04 });
  const place = (s: SailState): Point => [s.x / UNIT, 0.02, -s.y / UNIT + MIDDLE];
  return {
    begin: () => path.restart(),
    step: (s) => path.grow(...place(s)),
    draw(s, p, time) {
      const [x, y, z] = place(s);
      model.whole.position.set(x, y, z);
      model.set(s, 1);
      path.reach(x, y, z);
      wind.wipe();
      for (let i = 0; i < 90; i++) {
        const [wx, wz] = [
          (scatter(i, 3) - 0.5) * 8.6,
          ((((scatter(i, 5) * 8.6 + (p.wind * time) / UNIT) % 8.6) + 8.6) % 8.6) - 4.3,
        ];
        if (Math.hypot(wx, wz) < 4.6) wind.line(wx, 0.3, wz, wx, 0.3, wz + 0.22);
      }
      wind.show();
    },
  };
};
export default world;
