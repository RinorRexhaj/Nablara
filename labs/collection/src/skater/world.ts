import type { SceneMaker } from '@nablara/lab/kit';
import { limb, type Point } from '@nablara/scene/pieces';
import type { SpinParams, SpinState } from '@nablara/sim/spin';
import { BoxGeometry, Group, SphereGeometry } from 'three';

/** One scene unit is one metre. */
const world: SceneMaker<SpinParams, SpinState> = (kit) => {
  kit.outdoors(0, 5, { role: 'lit', share: 0.5, light: [-3, 6, 4] });
  // The marks of earlier turns on the ice.
  const marks: Point[] = [];
  for (let i = 0; i < 160; i++) {
    const [a, b] = [i * 0.16, (i + 1) * 0.16];
    const r = 0.3 + 0.05 * i ** 0.72;
    marks.push([r * Math.cos(a), 0.004, r * Math.sin(a)], [(r + 0.02) * Math.cos(b), 0.004, (r + 0.02) * Math.sin(b)]);
  }
  kit.lines(marks, 'soft', 0.35);

  const skater = kit.add(new Group());
  const body = kit.solid(
    {
      land: [new SphereGeometry(0.115, 20, 14).translate(0, 1.72, 0)],
      lit: [limb([0, 0.98, 0], [0, 1.4, 0], 0.135), limb([0, 0.95, 0], [0, 0.86, 0], 0.15)],
      soft: [
        limb([0.02, 0.9, 0], [0.03, 0.5, 0], 0.075),
        limb([0.03, 0.5, 0], [0, 0.12, 0], 0.055),
        limb([-0.05, 0.08, 0], [0.12, 0.08, 0], 0.045),
      ],
      ink: [new BoxGeometry(0.26, 0.05, 0.008).translate(0.03, 0.025, 0)],
    },
    { edge: null },
  );
  const limbs = [0.05, 0.043, 0.05, 0.043].map((radius) => kit.rod(radius, 'lit'));
  const leg = [0.07, 0.05].map((radius) => kit.rod(radius, 'soft'));
  const joints = [0.05, 0.05, 0.05, 0.05, 0.07].map((radius) => kit.ball(radius, 'land', { detail: 14 }));
  skater.add(body, ...limbs, ...leg, ...joints);
  const hands = [kit.arrow('going', 0.045), kit.arrow('going', 0.045)];

  /** Between two places, as far as the arms are out. */
  const mix = (near: Point, far: Point, share: number): Point => [
    near[0] + (far[0] - near[0]) * share,
    near[1] + (far[1] - near[1]) * share,
    near[2] + (far[2] - near[2]) * share,
  ];
  return {
    draw(s) {
      skater.rotation.y = s.turned;
      const out = s.reach;
      for (const [i, side] of [-1, 1].entries()) {
        const shoulder: Point = [0, 1.41, side * 0.17];
        const elbow = mix([0.1, 1.15, side * 0.24], [0, 1.42, side * 0.5], out);
        const hand = mix([0.17, 1.3, -side * 0.05], [0.02, 1.46, side * 0.84], out);
        limbs[i * 2]?.between(shoulder, elbow);
        limbs[i * 2 + 1]?.between(elbow, hand);
        joints[i * 2]?.position.set(...elbow);
        joints[i * 2 + 1]?.position.set(...hand);
        // The hand goes round with the body.
        const [sin, cos] = [Math.sin(s.turned), Math.cos(s.turned)];
        const [x, z] = [hand[0] * cos + hand[2] * sin, -hand[0] * sin + hand[2] * cos];
        hands[i]?.set(x, hand[1], z, s.spin * z, 0, -s.spin * x, 0.06, 0.06);
      }
      const hip: Point = [-0.02, 0.88, 0.09];
      const knee = mix([0.12, 0.56, 0.09], [-0.36, 0.78, 0.16], out);
      const foot = mix([0.02, 0.22, 0.05], [-0.78, 0.82, 0.18], out);
      leg[0]?.between(hip, knee);
      leg[1]?.between(knee, foot);
      joints[4]?.position.set(...knee);
    },
  };
};
export default world;
