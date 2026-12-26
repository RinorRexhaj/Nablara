import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import type { SailParams, SailState } from '@nablara/sim/sail';
import { boat } from './boat.ts';

/** One scene unit is 2 m, and the boat stays in the middle. */
const UNIT = 2;
const STREAKS = 60;
const MARKS = 110;
const [WIDE, DEEP] = [3.6, 2.4];
const wrap = (v: number, half: number) => ((((v + half) % (2 * half)) + 2 * half) % (2 * half)) - half;

const idea: SceneMaker<SailParams, SailState> = (kit) => {
  kit.light([-2, 4, 3]);
  const model = boat(kit, 0.92);
  // Small marks on the water, which go by as the boat moves.
  const water = kit.moving(MARKS, 'line');
  const wind = kit.moving(STREAKS, 'field', 0.8);
  const push = kit.arrow('push', 0.12);
  const parts = kit.moving(40, 'push');
  const going = kit.arrow('going', 0.12);
  return {
    draw(s, p, time) {
      model.set(s, p.keel);
      water.wipe();
      for (let i = 0; i < MARKS; i++) {
        const x = wrap(scatter(i, 1) * 2 * WIDE - s.x / UNIT, WIDE);
        const z = wrap(scatter(i, 2) * 2 * DEEP + s.y / UNIT, DEEP);
        water.line(x - 0.09, -0.12, z, x + 0.09, -0.12, z);
      }
      water.show();
      // The wind blows from the far side toward you.
      wind.wipe();
      for (let i = 0; i < STREAKS; i++) {
        const x = (scatter(i, 3) * 2 - 1) * WIDE;
        const y = 0.2 + scatter(i, 4) * 1.7;
        const z = wrap(scatter(i, 5) * 2 * DEEP + ((p.wind * time) / UNIT) * 0.6, DEEP);
        wind.line(x, y, z, x, y, z + 0.34);
      }
      wind.show();
      const [sin, cos] = [Math.sin(s.heading), Math.cos(s.heading)];
      /** From "ahead and aside" to the scene. */
      const out = (ahead: number, aside: number) => [ahead * sin + aside * cos, -ahead * cos + aside * sin] as const;
      const [mx, mz] = out(0.05, Math.sin(s.boom) * 0.4);
      const y = 1.05;
      const scale = 1 / 330;
      const [px, pz] = out(s.drive, s.shove);
      push.set(mx, y, mz, px, 0, pz, scale, 0.05);
      parts.wipe();
      const dash = (ax: number, az: number, bx: number, bz: number) => {
        for (let i = 0; i < 9; i++) {
          const [a, b] = [i / 9, (i + 0.55) / 9];
          parts.line(ax + (bx - ax) * a, y, az + (bz - az) * a, ax + (bx - ax) * b, y, az + (bz - az) * b);
        }
      };
      const [ax, az] = out(s.drive * scale, 0);
      dash(mx, mz, mx + ax, mz + az);
      dash(mx + ax, mz + az, mx + px * scale, mz + pz * scale);
      parts.show();
      const [gx, gz] = out(s.ahead, s.aside);
      going.set(0, 0.16, 0, gx, 0, gz, 0.42, 1);
    },
  };
};
export default idea;
