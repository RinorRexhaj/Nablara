import type { SceneMaker } from '@nablara/lab/kit';
import { holeMaterial } from '@nablara/scene';
import { deepSky } from '@nablara/scene/deep-sky';
import { Sheet } from '@nablara/scene/pieces';
import {
  ACROSS,
  ALONG,
  AROUND,
  bends,
  blurred,
  CRITICAL,
  FAR_BEND,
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
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  RedFormat,
  RGFormat,
  Vector3,
} from 'three';

/** One radius of the hole in scene units. */
const U = 0.25;
/** The picture of the telescopes: spots, and how far it reaches. */
const [SPOTS, NEAR] = [64, 6.6];
/**
 * How far away the eye stands in the flat view, whose lines of sight are side by side. It is where the camera is as soon as someone turns
 * that view, so the sky behind the hole stays as it is.
 */
const CLOSER = 1.05 / Math.tan((17 * Math.PI) / 180);
/** Neptune's way around the Sun, in radii of the hole. */
const NEPTUNE = 4.5e9 / 1.92e10;

/** The even light of M87's old stars, where there are fewest and most of them. */
const [LOW, HIGH] = ['#0b0a0b', '#2e2217'];

const world: SceneMaker<HoleParams, HoleState> = (kit) => {
  // The telescopes can't see what is behind the hole, so plain stars are enough there.
  const plain = kit.stars(1400);
  const numbers = (from: Float32Array, wide: number, high: number, format: typeof RGFormat | typeof RedFormat) => {
    const map = new DataTexture(Uint16Array.from(from, DataUtils.toHalfFloat), wide, high, format, HalfFloatType);
    map.magFilter = map.minFilter = LinearFilter;
    map.needsUpdate = true;
    return map;
  };
  const map = numbers(lookBack(true), ACROSS, ALONG, RGFormat);
  const bend = numbers(bends(), ACROSS, 1, RedFormat);
  const behind = deepSky('m87');
  const colors = [new Color('#a8330c'), new Color('#ff8a3c'), new Color('#fff0d0')] as const;
  const material = holeMaterial(
    map,
    { critical: CRITICAL, inner: INNER, narrow: NARROW, wide: WIDE, around: AROUND },
    colors,
    {
      bend,
      beyond: FAR_BEND,
      picture: behind,
      low: new Color(LOW),
      high: new Color(HIGH),
      toward: new Vector3(-0.85, 0.3, -0.25).normalize(),
    },
  );
  material.addEventListener('dispose', () => {
    for (const one of [map, bend, behind]) one?.dispose();
  });
  // It fills the screen, so it has no edge. Everything else is drawn over it.
  const sharp = kit.add(new Mesh(new PlaneGeometry(2, 2), material));
  sharp.frustumCulled = false;
  sharp.renderOrder = -2;
  const table = lookBack();
  const telescope = new Sheet(SPOTS, SPOTS, 2 * NEAR, 2 * NEAR);
  const flat = new Group();
  flat.scale.setScalar(U);
  flat.add(telescope);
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
      telescope.visible = plain.visible = p.eyes === 1;
      const { uniforms } = material;
      // What the camera sees of a sheet through the middle of the hole.
      const eye = kit.camera as PerspectiveCamera | OrthographicCamera;
      const far = eye instanceof OrthographicCamera ? CLOSER : eye.position.length();
      const high = eye instanceof OrthographicCamera ? eye.top : far * Math.tan((eye.fov * Math.PI) / 360);
      const wide = eye instanceof OrthographicCamera ? eye.right : high * eye.aspect;
      uniforms.reach?.value.set(wide / U, high / U);
      if (uniforms.far) uniforms.far.value = far / U;
      uniforms.turn?.value.setFromMatrix4(eye.matrixWorld);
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
