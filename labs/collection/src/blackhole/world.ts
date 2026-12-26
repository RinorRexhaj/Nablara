import type { SceneMaker } from '@nablara/lab/kit';
import { holeMaterial } from '@nablara/scene';
import { Sheet } from '@nablara/scene/pieces';
import {
  ACROSS,
  ALONG,
  AROUND,
  blurred,
  CRITICAL,
  FINEST,
  GIANT,
  type HoleParams,
  type HoleState,
  INNER,
  KNOT,
  lookBack,
  NARROW,
  picture,
  WIDE,
} from '@nablara/sim/blackhole';
import {
  Color,
  DataTexture,
  DataUtils,
  Group,
  HalfFloatType,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  RGFormat,
  Vector3,
} from 'three';

/** One radius of the hole in scene units, and how far the picture reaches in radii. */
const [U, HALF] = [0.25, 12];
/** The picture of the telescopes: spots, and how far it reaches. */
const [SPOTS, NEAR] = [64, 6.6];
/** Neptune's way around the Sun, in radii of the hole. */
const NEPTUNE = 4.5e9 / 1.92e10;

const world: SceneMaker<HoleParams, HoleState> = (kit) => {
  kit.stars(1400);
  const table = lookBack();
  const map = new DataTexture(Uint16Array.from(table, DataUtils.toHalfFloat), ACROSS, ALONG, RGFormat, HalfFloatType);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  const colors = [new Color('#a8330c'), new Color('#ff8a3c'), new Color('#fff0d0')] as const;
  const material = holeMaterial(
    map,
    { critical: CRITICAL, inner: INNER, narrow: NARROW, wide: WIDE, around: AROUND },
    colors,
  );
  material.addEventListener('dispose', () => map.dispose());
  const sharp = new Mesh(new PlaneGeometry(2 * HALF, 2 * HALF), material);
  const telescope = new Sheet(SPOTS, SPOTS, 2 * NEAR, 2 * NEAR);
  const flat = new Group();
  flat.scale.setScalar(U);
  flat.add(sharp, telescope);
  kit.add(flat);
  kit.lines(
    Array.from({ length: 96 }, (_, i) => {
      const turn = (Math.ceil(i / 2) * Math.PI) / 24;
      return [1.75 + NEPTUNE * U * Math.cos(turn), -1.2 + NEPTUNE * U * Math.sin(turn), 0] as const;
    }),
    'field',
  );
  const black = new Color('#000000');
  const ramp = [kit.range(black, colors[0]), kit.range(colors[0], colors[1]), kit.range(colors[1], colors[2])] as const;
  const [axis, knot, first, second] = Array.from({ length: 4 }, () => new Vector3()) as [
    Vector3,
    Vector3,
    Vector3,
    Vector3,
  ];
  let drawn = -1;
  return {
    draw(s, p) {
      const { quaternion } = kit.camera;
      flat.quaternion.copy(quaternion);
      const back = quaternion.clone().invert();
      // The axis of the disc leans toward you. The knot goes around it against the clock.
      axis.set(0, Math.sin(p.tilt), Math.cos(p.tilt));
      first.set(1, 0, 0);
      second.crossVectors(axis, first);
      knot
        .copy(first)
        .multiplyScalar(Math.cos(s.turn) * KNOT)
        .addScaledVector(second, Math.sin(s.turn) * KNOT)
        .applyQuaternion(back);
      axis.applyQuaternion(back);
      sharp.visible = p.eyes === 0;
      telescope.visible = p.eyes === 1;
      const { uniforms } = material;
      uniforms.axis?.value.copy(axis);
      uniforms.knot?.value.copy(knot);
      if (uniforms.bright) uniforms.bright.value = s.bright;
      if (!telescope.visible) return;
      // This picture only depends on the angle to the axis. Turned about the line of sight, it stays the same.
      telescope.rotation.z = Math.hypot(axis.x, axis.y) < 1e-3 ? 0 : -Math.atan2(axis.x, axis.y);
      const tilt = Math.acos(Math.min(1, Math.abs(axis.z)));
      if (Math.abs(tilt - drawn) < 0.005) return;
      drawn = tilt;
      const seen = blurred(picture({ table, tilt }, SPOTS, NEAR).spots, SPOTS, NEAR, FINEST / GIANT.wide);
      const most = seen.reduce((a, b) => Math.max(a, b), 0);
      telescope.show((i, j) => {
        const share = ((seen[j * SPOTS + i] ?? 0) / most) ** 1.6;
        const color =
          share < 0.4
            ? ramp[0](share / 0.4)
            : share < 0.8
              ? ramp[1]((share - 0.4) / 0.4)
              : ramp[2]((share - 0.8) / 0.35);
        // Soft at the rim of the picture, so the stars around it show.
        const off = Math.hypot(i - SPOTS / 2, j - SPOTS / 2) / (SPOTS / 2);
        return [color, 1 - Math.min(1, Math.max(0, off - 0.78) / 0.2)];
      });
    },
  };
};
export default world;
