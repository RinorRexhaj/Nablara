import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet, scatter } from '@nablara/scene/pieces';
import {
  BURNS,
  flame,
  form,
  glowOf,
  SHOT,
  SHOTS,
  type ShowParams,
  type ShowState,
  STARS,
  spread,
} from '@nablara/sim/burst';
import { pure } from '@nablara/sim/colour';
import { BoxGeometry, Color, ConeGeometry } from 'three';

/** One scene unit is 48 m. The lake lies at WATER. */
const UNIT = 48;
const WATER = -0.62;
const RISE = 1.5;
/** The spectrum in front: from 400 to 700 nm. */
const BAND = { pixels: 150, wide: 3.6, y: WATER + 0.2 };

const world: SceneMaker<ShowParams, ShowState> = (kit) => {
  kit.light([-2, 5, 4], 0.7);
  kit.stars(700);
  // The far shore with its hills and trees, and the dark water.
  kit.solid(
    {
      shade: [
        new BoxGeometry(16, 0.02, 7).translate(0, WATER - 0.01, 0.4),
        ...Array.from({ length: 42 }, (_, i) =>
          new ConeGeometry(0.1 + 0.08 * scatter(i, 1), 0.3 + 0.3 * scatter(i, 2), 7).translate(
            -6 + i * 0.29,
            WATER + 0.15,
            -2.9 + 0.3 * scatter(i, 3),
          ),
        ),
      ],
      body: Array.from({ length: 7 }, (_, i) =>
        new ConeGeometry(1.5 + scatter(i, 4), 0.5 + 0.45 * scatter(i, 5), 24).translate(-6 + i * 2, WATER + 0.2, -4),
      ),
    },
    { edge: null },
  );
  const ways = form(0);
  const count = SHOTS * STARS;
  const stars = kit.dots(count, 0.17, 'ink', { soft: true });
  const cores = kit.dots(count, 0.055, 'ink');
  const mirror = kit.dots(count, 0.17, 'ink', { soft: true, opacity: 0.35 });
  // The mirror picture lies under the surface of the lake. Draw it on top of the water.
  mirror.material.depthTest = false;
  const tails = kit.moving(count, 'ink', 0.8);
  const flashes = Array.from({ length: SHOTS }, () => kit.shine(3.4, new Color(1, 1, 1), 0));
  const band = new Sheet(BAND.pixels, 2, BAND.wide, 0.3);
  band.position.set(0, BAND.y, 2.1);
  kit.add(band);
  const rainbow = Array.from({ length: BAND.pixels }, (_, i) => new Color(...pure(402 + (296 * i) / BAND.pixels)));
  const black = new Color('#05080c');
  const [paint, dim] = [new Color(), new Color()];
  let shown = '';
  return {
    draw(s, p, time) {
      let n = 0;
      tails.wipe();
      for (let k = 0; k < SHOTS; k++) {
        const of = (i: number) => s.shots[k * SHOT + i] ?? 0;
        const age = time - of(0);
        const flash = flashes[k];
        if (flash) flash.material.opacity = 0;
        if (age < 0 || age > RISE + BURNS) continue;
        const [x, z] = [of(1) / UNIT, of(2) / UNIT];
        const high = of(3) / UNIT;
        const { color, bright } = glowOf(of(4), of(5));
        const strong = Math.min(1, bright ** 0.4);
        paint.setRGB(...color).lerp(dim.setRGB(1, 1, 1), 0.08);
        if (age < RISE) {
          // On its way up, only a spark.
          const share = 1 - (1 - age / RISE) ** 2;
          const y = WATER + high * share;
          tails.line(
            x,
            y,
            z,
            x,
            WATER + high * Math.max(0, 1 - (1 - Math.max(0, age - 0.12) / RISE) ** 2),
            z,
            dim.set('#ffcf8a').multiplyScalar(0.7),
          );
          continue;
        }
        const since = age - RISE;
        const { wide, down } = spread(since);
        const before = spread(Math.max(0, since - 0.16));
        const fade = strong * Math.min(1, (BURNS - since) / 1.1);
        if (flash) {
          flash.position.set(x, WATER + high, z);
          flash.material.color.copy(paint);
          flash.material.opacity = 0.8 * strong * Math.max(0, 1 - since / 0.5);
        }
        for (const [i, [a, b, c]] of ways.entries()) {
          // They flicker while they burn.
          const lit = fade * (0.7 + 0.3 * Math.sin(time * 31 + i * 7));
          const [sx, sy, sz] = [x + (a * wide) / UNIT, WATER + high + (b * wide - down) / UNIT, z + (c * wide) / UNIT];
          if (sy < WATER) continue;
          dim.copy(black).lerp(paint, lit);
          stars.put(n, sx, sy, sz);
          stars.color(n, dim);
          cores.put(n, sx, sy, sz);
          cores.color(n, dim);
          mirror.put(n, sx + 0.02 * Math.sin(time * 5 + i), 2 * WATER - sy, sz);
          mirror.color(n, dim);
          n++;
          tails.line(
            sx,
            sy,
            sz,
            x + (a * before.wide) / UNIT,
            WATER + high + (b * before.wide - before.down) / UNIT,
            z + (c * before.wide) / UNIT,
            dim,
          );
        }
      }
      for (const dots of [stars, cores, mirror]) dots.show(n);
      tails.show();
      const now = `${p.salt} ${p.heat}`;
      if (now === shown) return;
      shown = now;
      const light = rainbow.map((_, i) => flame(402 + (296 * i) / BAND.pixels, p.salt, p.heat));
      const most = Math.max(...light.map((v) => v.salt + v.specks));
      band.show((i) => {
        const v = light[i];
        const share = v ? (v.salt + v.specks) / most : 0;
        return [black.clone().lerp(rainbow[i] ?? black, share ** 0.6), 1];
      });
    },
  };
};
export default world;
