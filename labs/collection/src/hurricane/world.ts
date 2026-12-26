import type { SceneMaker } from '@nablara/lab/kit';
import { between, island, scatter } from '@nablara/scene/pieces';
import { AIRS, RIM, type SeaParams, type Storm } from '@nablara/sim/hurricane';
import { Color, type MeshBasicMaterial } from 'three';

/** One unit is 330 km. */
const U = 1 / 330e3;
/** Each piece of air is drawn as a short row of clouds along its way. */
const PUFFS = 12;

const world: SceneMaker<SeaParams, Storm> = (kit) => {
  kit.light([-3, 5, 4]);
  const dark = kit.color('ground');
  // The sea fades into the dark at its edge.
  const sea = kit.add(island(0, 2.5, new Color(0xffffff), new Color(0x000000)));
  sea.renderOrder = -1;
  const paint = sea.material as MeshBasicMaterial;
  const [cool, warm, land] = [
    kit.color('field'),
    between(kit.color('field'), kit.color('hot'), 0.24),
    kit.color('land'),
  ];
  const clouds = kit.dots(AIRS * PUFFS, 0.2, 'ink', { soft: true, opacity: 0.42 });
  // Around the middle the clouds are thicker.
  const middle = kit.dots(AIRS * 4, 0.36, 'ink', { soft: true, opacity: 0.3 });
  const eye = kit.label('Eye', [0, 0, 0]);
  const bar = 500e3 * U;
  kit.lines(
    [
      [-bar / 2, 0.01, 1.5],
      [bar / 2, 0.01, 1.5],
      [-bar / 2, 0.01, 1.45],
      [-bar / 2, 0.01, 1.55],
      [bar / 2, 0.01, 1.45],
      [bar / 2, 0.01, 1.55],
    ],
    'soft',
  );
  kit.label('500 km', [0.5, 0.02, 1.33]);
  const thin = between(dark, kit.color('soft'), 0.4);
  const shades = Array.from({ length: 9 }, (_, i) => between(thin, new Color(0xffffff), i / 8));
  return {
    draw(s, p) {
      if (p.land) paint.color.copy(land).multiplyScalar(0.4);
      else paint.color.lerpColors(cool, warm, (p.sea - 22) / 9).multiplyScalar(0.42);
      const strong = Math.min(1, Math.abs(s.wind) / 40);
      let thicker = 0;
      for (let i = 0; i < AIRS; i++) {
        const [x, y, u, v, wet] = [0, 1, 2, 3, 4].map((k) => s.air[i * 5 + k] ?? 0) as [
          number,
          number,
          number,
          number,
          number,
        ];
        const r = Math.hypot(x, y) + 1;
        // Back along its way, which bends around the middle.
        const turn = (x * v - y * u) / (r * r);
        const out = (x * u + y * v) / r;
        const share = Math.min(1, Math.max(0, (wet - 0.0155) / 0.008));
        for (let k = 0; k < PUFFS; k++) {
          const back = k * 900;
          const far = Math.max(25e3, r - out * back);
          const angle = Math.atan2(y, x) - turn * back;
          // Air climbs in the wall around the eye.
          const climbs = strong * 0.3 * Math.exp(-(((far - 25e3) / 60e3) ** 2)) * (0.35 + scatter(i, k + 3));
          const spread = 0.03 * (scatter(i, k) - 0.5);
          const n = i * PUFFS + k;
          clouds.color(n, shades[Math.round(8 * share * Math.min(1, 1.15 - far / RIM + 0.35 * strong))] ?? thin);
          clouds.put(n, far * U * Math.cos(angle) + spread, 0.03 + climbs, -far * U * Math.sin(angle) + spread);
          if (share < 0.15 || far > RIM * 1.12) clouds.put(n, 0, -50, 0);
          else if (k % 3 === 0 && far < 230e3 && far > 48e3 && strong > 0.6)
            middle.put(thicker++, far * U * Math.cos(angle), 0.05 + climbs, -far * U * Math.sin(angle));
        }
      }
      clouds.show();
      middle.show(thicker);
      eye.set(0, Math.abs(s.wind) > 30 ? 0.52 : -99, 0);
    },
  };
};
export default world;
