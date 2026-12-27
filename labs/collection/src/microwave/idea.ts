import type { SceneMaker } from '@nablara/lab/kit';
import { type EchoParams, type EchoState, swingAt, waveAndEcho } from '@nablara/sim/radio';
import { BoxGeometry } from 'three';

/** One scene unit is 6 cm. The wall stands on the right. */
const UNIT = 0.06;
const WALL = 2.6;
const LONG = 5.2;
const POINTS = 240;
const SIZE = 0.36;

const idea: SceneMaker<EchoParams, EchoState> = (kit) => {
  kit.light([-3, 4, 4]);
  kit.solid({ shade: [new BoxGeometry(0.14, 2.4, 2.9).translate(WALL + 0.07, 0, 0)] });
  // Toward the wall at the back, the echo in the middle, and both together in front.
  const there = kit.curve(POINTS, 'field', 2.5);
  const back = kit.curve(POINTS, 'minus', 2.5);
  const both = kit.curve(POINTS, 'ink', 5);
  const reach = kit.moving(POINTS * 2, 'shade', 0.6);
  const still = kit.dots(16, 0.13, 'push');
  const [Z1, Z2, Z3] = [-1.15, -0.35, 0.75];
  return {
    draw(s, p) {
      const [a, b, c]: number[][] = [[], [], []];
      reach.wipe();
      let before = 0;
      for (let i = 0; i <= POINTS; i++) {
        const x = WALL - (LONG * i) / POINTS;
        const far = (WALL - x) * UNIT;
        const [one, two] = waveAndEcho(far, p, s.phase);
        a?.push(x, one * SIZE, Z1);
        b?.push(x, two * SIZE, Z2);
        c?.push(x, (one + two) * SIZE, Z3);
        const most = swingAt(far, p) * SIZE;
        if (i && i % 6 < 3)
          for (const side of [-1, 1]) reach.line(x + LONG / POINTS, side * before, Z3, x, side * most, Z3);
        before = most;
      }
      there.through(a ?? []);
      back.through(b ?? []);
      both.through(c ?? []);
      back.visible = p.back > 0;
      reach.show();
      let n = 0;
      if (p.back > 0.95)
        for (; n < 16 && (n * p.wave) / 2 / UNIT < LONG; n++)
          still.put(n, WALL - (n * p.wave) / 2 / UNIT, 0, Z3 + 0.03);
      still.show(n);
    },
  };
};
export default idea;
