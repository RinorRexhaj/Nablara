import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { above, MOON_RADIUS, type NodeParams, type NodeState } from '@nablara/sim/moon';
import { Color, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';

/** Heights are true to Earth's size. The distance of the Moon is squeezed. */
const [EARTH, WAY] = [0.3, 2];
const MOON = (EARTH * MOON_RADIUS) / 6.371e6;
const PIECES = 96;
const [LONG, MARKS] = [2.75, 40];

const idea: SceneMaker<NodeParams, NodeState> = (kit) => {
  kit.light([-5, 1.5, 2.5]);
  const gold = new Color('#e8a21c');
  const rays = kit.moving(30, 'ink');
  for (const y of [-1.2, -0.6, 0, 0.6, 1.2]) {
    rays.line(-3, y, 0, -2.45, y, 0, gold);
    for (const side of [-1, 1]) rays.line(-2.45, y, 0, -2.54, y + side * 0.05, 0, gold);
  }
  rays.show();
  // Earth's own plane.
  kit.lines(
    Array.from({ length: 11 }, (_, i) => -2.2 + i * 0.44).flatMap((v) => {
      const half = Math.sqrt(Math.max(0, 2.2 ** 2 - v ** 2));
      return [
        [-half, 0, v],
        [half, 0, v],
        [v, 0, -half],
        [v, 0, half],
      ] as const;
    }),
    'line',
  );
  const globe = earth(kit, { sun: null });
  globe.scale.setScalar(EARTH);
  const night = new Mesh(
    new SphereGeometry(EARTH * 1.015, 48, 28, 0, Math.PI).rotateY(Math.PI / 2),
    new MeshBasicMaterial({ color: kit.color('ink'), transparent: true, opacity: 0.45, depthWrite: false }),
  );
  kit.add(night);
  const moon = kit.ball(MOON * 1.25, 'ink', { detail: 28 });
  const way = kit.curve(PIECES, 'plus', 3);
  const shadow = new Mesh(
    new CylinderGeometry(0.012, MOON * 1.2, LONG, 28, 1, true).rotateZ(-Math.PI / 2).translate(LONG / 2, 0, 0),
    new MeshBasicMaterial({
      color: kit.color('ink'),
      transparent: true,
      opacity: 0.42,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  kit.add(shadow);
  const drops = kit.moving(12, 'field');
  const marks = kit.dots(MARKS, 0.19, 'push');
  const hits: number[] = [];
  let count = 0;
  return {
    begin(s) {
      hits.length = 0;
      count = s.passed;
    },
    step(s) {
      if (s.passed > count) hits.push(s.miss * EARTH);
      count = s.passed;
      if (hits.length > MARKS) hits.shift();
    },
    draw(s, p) {
      const at = (m: number) => [-WAY * Math.cos(m), above(m, s.node, p.lean) * EARTH, WAY * Math.sin(m)] as const;
      const points: number[] = [];
      for (let i = 0; i < PIECES; i++) points.push(...at((i * 2 * Math.PI) / PIECES));
      way.through(points, true);
      const [x, y, z] = at(s.moon);
      moon.position.set(x, y, z);
      shadow.position.set(x, y, z);
      // How high the Moon stands above Earth's plane.
      drops.wipe();
      for (let i = 0; i < 8; i++) drops.line(x, (y * i) / 8, z, x, (y * (i + 0.55)) / 8, z);
      drops.show();
      // Where the middle of each shadow went by, drawn right over Earth and in front of it.
      for (const [i, high] of hits.entries())
        marks.put(i, 0, high, Math.sqrt(Math.max(0, EARTH ** 2 - high ** 2)) + 0.02);
      marks.show(hits.length);
    },
  };
};
export default idea;
