import type { SceneMaker } from '@nablara/lab/kit';
import { CRITICAL, EDGE, type RayParams, type RayState, rayOf } from '@nablara/sim/blackhole';
import { Color } from 'three';

/** One radius of the hole in scene units. */
const U = 0.37;

const idea: SceneMaker<RayParams, RayState> = (kit) => {
  kit.light([-2, 4, 3]);
  kit.ball(U, 'ink', { detail: 48 });
  const light = new Color('#d08c10');
  // Many rays side by side, in one plane.
  const rays = kit.moving(9000, 'shade', 0.75);
  // Where a ray reaches the hole, it is lost. A dot there says that it ends, or its line would seem cut off.
  const ends: [number, number][] = [];
  for (let b = -5.5; b <= 5.5; b += 0.5) {
    const way = rayOf(Math.abs(b) < 0.01 ? 0 : Math.abs(b));
    const points: number[] = [];
    for (let i = 0; i < way.length; i += 2) {
      const [x, z] = [way[i] ?? 0, -Math.sign(b || 1) * (way[i + 1] ?? 0)];
      const r = Math.hypot(x, z);
      const out = r < 1 ? 1.01 / r : 1;
      points.push(x * out * U, 0, z * out * U);
      if (r <= 1) ends.push([x * out * U, z * out * U]);
    }
    rays.through(points);
  }
  rays.show();
  const lost = kit.dots(ends.length, 0.05, 'shade');
  for (const [i, [x, z]] of ends.entries()) lost.put(i, x, 0, z);
  lost.show();
  const ring = (radius: number, at: (c: number, s: number) => readonly [number, number, number], dashed: boolean) => {
    const pieces = 72;
    return Array.from({ length: pieces }, (_, i) => i).flatMap((i) => {
      const [a, b] = [(i * 2 * Math.PI) / pieces, ((i + (dashed ? 0.55 : 1)) * 2 * Math.PI) / pieces];
      return [at(radius * Math.cos(a), radius * Math.sin(a)), at(radius * Math.cos(b), radius * Math.sin(b))];
    });
  };
  kit.lines(
    ring(CRITICAL * U, (c, s) => [-EDGE * U, c, s], false),
    'ink',
  );
  kit.lines(
    ring(1.5 * U, (c, s) => [c, 0, s], true),
    'field',
  );
  const path = kit.path(light, { width: 4, spacing: 0.02 });
  const flash = kit.dots(1, 0.24, light);
  return {
    begin: () => path.restart(),
    step: (s) => path.grow((s.at[0] ?? 0) * U, 0, -(s.at[1] ?? 0) * U),
    draw(s) {
      const [x, z] = [(s.at[0] ?? 0) * U, -(s.at[1] ?? 0) * U];
      path.reach(x, 0, z);
      flash.put(0, x, 0, z);
      flash.show(s.end === 1 ? 0 : 1);
    },
  };
};
export default idea;
