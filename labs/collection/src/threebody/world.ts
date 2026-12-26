import type { SceneMaker } from '@nablara/lab/kit';
import { ASTEROIDS, type TrojanParams, type TrojanState } from '@nablara/sim/three-bodies';
import { Color } from 'three';

/** Jupiter's round in scene units. */
const R = 1.9;

const world: SceneMaker<TrojanParams, TrojanState> = (kit) => {
  kit.light([-1, 3, 2]);
  const gold = new Color('#ffd27a');
  kit.ball(0.1, gold, { lit: false });
  kit.shine(1.3, gold, 0.7);
  const jupiter = kit.ball(0.085, new Color('#c3b8a4'));
  kit.lines(
    Array.from({ length: 240 }, (_, i) => {
      const turn = (Math.ceil(i / 2) * 2 * Math.PI) / 120;
      return [R * Math.cos(turn), 0, R * Math.sin(turn)] as const;
    }),
    'line',
  );
  const sides = kit.moving(120, 'field', 0.8);
  const rocks = kit.dots(ASTEROIDS, 0.062, 'ink');
  kit.label('Sun', [0, -0.02, 0.24]);
  const names = [kit.label('Jupiter', [0, 0, 0]), kit.label('Ahead', [0, 0, 0]), kit.label('Behind', [0, 0, 0])];
  return {
    draw(s, p) {
      // Someone who turns along sees Jupiter stand still, on the right.
      const turned = p.still ? 2 * Math.PI * s.time : 0;
      const [c, z] = [Math.cos(turned) * R, Math.sin(turned) * R];
      const place = (x: number, y: number) => [x * c - y * z, 0, -(x * z + y * c)] as const;
      const planet = place(1, 0);
      jupiter.position.set(...planet);
      sides.wipe();
      const [ahead, behind] = [place(0.5, Math.sqrt(0.75)), place(0.5, -Math.sqrt(0.75))];
      for (const [a, b] of [
        [[0, 0, 0], ahead],
        [ahead, planet],
        [[0, 0, 0], behind],
        [behind, planet],
        [[0, 0, 0], planet],
      ] as const)
        for (let i = 0; i < 20; i++) {
          const at = (t: number, k: 0 | 2) => a[k] + (b[k] - a[k]) * t;
          sides.line(at(i / 20, 0), 0, at(i / 20, 2), at((i + 0.5) / 20, 0), 0, at((i + 0.5) / 20, 2));
        }
      sides.show();
      for (const [i, [x, y]] of (
        [
          [1.2, 0],
          [0.62, 1.08],
          [0.62, -1.08],
        ] as const
      ).entries()) {
        const at = place(x, y);
        names[i]?.set(...at);
      }
      let n = 0;
      for (let i = 0; i < ASTEROIDS; i++) {
        if ((s.here[i] ?? 0) < 1) continue;
        rocks.put(n++, ...place(s.rocks[i * 4] ?? 0, s.rocks[i * 4 + 1] ?? 0));
      }
      rocks.show(n);
    },
  };
};
export default world;
