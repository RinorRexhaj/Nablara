import type { SceneMaker } from '@nablara/lab/kit';
import { between, island, scatter } from '@nablara/scene/pieces';
import { onItsWay, type SkyParams, type SkyState, sunNorth, sunward, TILT } from '@nablara/sim/sunpath';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { plate } from '../shared/shapes.ts';

/** The sky is a half ball of this size, and the pole on the ground is this high. */
const [SKY, POLE] = [2.35, 0.62];
const PIECES = 96;
/** East, up and north to scene directions. You look south, so west is on the right. */
const at = ([e, u, n]: readonly number[], far: number): [number, number, number] => [
  -(e ?? 0) * far,
  (u ?? 0) * far,
  (n ?? 0) * far,
];

const world: SceneMaker<SkyParams, SkyState> = (kit) => {
  const dark = kit.color('ground');
  const field = kit.add(island(0, 3.1, between(dark, kit.color('land'), 0.62), dark));
  const lamp = kit.light([0, 1, 0], 1);
  kit.solid(
    {
      soft: [new BoxGeometry(0.62, 0.36, 0.42).translate(-1.05, 0.18, -0.55)],
      field: [
        plate(
          [
            [-0.38, 0.36],
            [0.38, 0.36],
            [0, 0.62],
          ],
          0.48,
        ).translate(-1.05, 0, -0.55),
      ],
      line: [new BoxGeometry(0.1, 0.2, 0.01).translate(-1.05, 0.1, -0.335)],
      land: Array.from({ length: 9 }, (_, i) =>
        new ConeGeometry(0.13 + 0.05 * scatter(i, 1), 0.42 + 0.2 * scatter(i, 2), 9).translate(
          1 + 0.75 * scatter(i, 3),
          0.22,
          -1.25 + 1.5 * scatter(i, 4),
        ),
      ),
    },
    { edge: null },
  );
  kit.solid({ ink: [new CylinderGeometry(0.022, 0.022, POLE, 12).translate(0, POLE / 2, 0)] }, { edge: null });
  // The shadow of the pole: a thin strip on the ground.
  const strip = new BufferAttribute(new Float32Array(12), 3);
  const shape = new BufferGeometry().setAttribute('position', strip).setIndex([0, 1, 2, 1, 3, 2]);
  const shadow = new Mesh(
    shape,
    new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.75, side: DoubleSide }),
  );
  shadow.frustumCulled = false;
  kit.add(shadow);
  // The horizon with its four directions, and the ways of the Sun.
  const ring = Array.from({ length: PIECES }, (_, i) => {
    const [a, b] = [(i * 2 * Math.PI) / PIECES, ((i + 1) * 2 * Math.PI) / PIECES];
    return [
      [SKY * Math.cos(a), 0.004, SKY * Math.sin(a)],
      [SKY * Math.cos(b), 0.004, SKY * Math.sin(b)],
    ] as const;
  }).flat();
  kit.lines(ring, 'field', 0.8);
  for (const [name, x, z] of [
    ['South', 0, -1],
    ['North', 0, 1],
    ['West', 1, 0],
    ['East', -1, 0],
  ] as const)
    kit.label(name, [x * SKY * 1.08, 0.02, z * SKY * 1.08]);
  const ways = kit.moving(PIECES * 2, 'line');
  const today = kit.curve(PIECES, 'plus', 3);
  const gold = new Color('#ffd27a');
  const sun = kit.ball(0.12, gold, { lit: false });
  const glow = kit.shine(1.5, gold, 0.9);
  const [low, high] = [new Color(0.32, 0.36, 0.46), new Color(1.35, 1.3, 1.15)];
  let shown = '';
  return {
    draw(s, p) {
      const [e = 0, u = 0, n = 0] = s.sun;
      const now = `${p.place} ${p.day}`;
      if (now !== shown) {
        shown = now;
        const arc = (north: number, draw: (a: readonly number[], b: readonly number[]) => void) => {
          for (let i = 0; i < PIECES; i++) {
            const [a, b] = [
              sunward(p.place, north, (i * 24) / PIECES),
              sunward(p.place, north, ((i + 1) * 24) / PIECES),
            ];
            if (a[1] >= 0 && b[1] >= 0) draw(at(a, SKY), at(b, SKY));
          }
        };
        ways.wipe();
        for (const north of [TILT, -TILT])
          arc(north, (a, b) => ways.line(...(a as [number, number, number]), ...(b as [number, number, number])));
        ways.show();
        // The way of today, without a gap: from sunrise to sunset.
        const points: number[] = [];
        const north = sunNorth(onItsWay(p.day).angle, TILT);
        for (let i = 0; i <= PIECES; i++) {
          const v = sunward(p.place, north, (i * 24) / PIECES - 12);
          if (v[1] >= -0.02) points.push(...at([v[0], Math.max(0, v[1]), v[2]], SKY));
        }
        today.visible = points.length > 5;
        if (today.visible) today.through(points);
      }
      const [x, y, z] = at(s.sun, SKY);
      sun.position.set(x, y, z);
      glow.position.set(x, y, z);
      sun.visible = glow.visible = u > -0.03;
      const day = Math.min(1, Math.max(0, (u + 0.12) / 0.45));
      glow.material.opacity = 0.35 + 0.55 * day;
      (field.material as MeshBasicMaterial).color.lerpColors(low, high, day);
      lamp.position.set(x, Math.max(0.05, y), z);
      lamp.intensity = 0.1 + 3.6 * day * Math.max(0.25, u);
      // Longer than the field, a shadow just runs into the dark.
      shadow.visible = u > 0.01;
      if (!shadow.visible) return;
      const flat = Math.hypot(e, n) || 1e-6;
      const long = Math.min(2.6, (POLE * flat) / u);
      const [dx, dz] = [e / flat, -n / flat];
      const half = 0.022;
      strip.setXYZ(0, -dz * half, 0.006, dx * half).setXYZ(1, dz * half, 0.006, -dx * half);
      strip
        .setXYZ(2, dx * long - dz * half, 0.006, dz * long + dx * half)
        .setXYZ(3, dx * long + dz * half, 0.006, dz * long - dx * half);
      strip.needsUpdate = true;
    },
  };
};
export default world;
