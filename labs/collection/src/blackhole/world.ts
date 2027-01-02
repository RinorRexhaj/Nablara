import type { SceneMaker } from '@nablara/lab/kit';
import { holeMaterial } from '@nablara/scene';
import { Dots, Sheet } from '@nablara/scene/pieces';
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
  seenAt,
  WIDE,
} from '@nablara/sim/blackhole';
import { BROKEN, EACH, GONE, GRAINS, keptFrom, RADIUS, STRANDS } from '@nablara/sim/tornstar';
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DataTexture,
  DataUtils,
  Group,
  HalfFloatType,
  LinearFilter,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  PlaneGeometry,
  type Quaternion,
  RGFormat,
  SRGBColorSpace,
  Vector3,
} from 'three';

/** One radius of the hole in scene units, and how far the picture reaches in radii. */
const [U, HALF] = [0.25, 12];
/** The picture of the telescopes: spots, and how far it reaches. */
const [SPOTS, NEAR] = [64, 6.6];
/** Neptune's way around the Sun, in radii of the hole. */
const NEPTUNE = 4.5e9 / 1.92e10;
/** The star stands out from the gas. This is the light of one of its grains, on the screen, and how far apart they are at first. */
const [STAR, GLOW, CLOSE] = [new Color('#bcd6ff'), 0.085, (2 * RADIUS) / GRAINS];

const world: SceneMaker<HoleParams, HoleState> = (kit) => {
  kit.stars(1400);
  const table = lookBack();
  const inward = lookBack(true);
  const map = new DataTexture(Uint16Array.from(inward, DataUtils.toHalfFloat), ACROSS, ALONG, RGFormat, HalfFloatType);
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
  const star = new Dots(STRANDS * GRAINS, 0.1 * U, STAR, { soft: true, exact: true });
  star.material.blending = AdditiveBlending;
  star.renderOrder = 1;
  // The same grains, joined to strands. So the stream stays whole where it is drawn out far.
  const pairs = Array.from({ length: STRANDS * GRAINS }, (_, n) => (n % GRAINS ? [n - 1, n] : [])).flat();
  const strands = new LineSegments(
    new BufferGeometry().setAttribute('position', star.at).setAttribute('color', star.paint).setIndex(pairs),
    new LineBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false }),
  );
  strands.frustumCulled = false;
  strands.renderOrder = 1;
  star.add(strands);
  flat.add(star);
  const [place, going, light] = [new Vector3(), new Vector3(), new Color()];
  const grain = new Float64Array(EACH);
  /** Puts each grain where its bent light seems to come from. */
  function drawStar(s: HoleState, back: Quaternion): void {
    for (let n = 0; n < STRANDS * GRAINS; n++) {
      const i = (n + 1) * EACH;
      place.fromArray(s.grains, i).applyQuaternion(back);
      going.fromArray(s.grains, i + 3).applyQuaternion(back);
      const r = Math.max(GONE, place.length());
      const [aim, out] = seenAt(inward, r, Math.acos(place.z / r));
      place.toArray(grain, 0);
      going.toArray(grain, 3);
      const across = aim / (Math.hypot(place.x, place.y) || 1);
      star.put(n, place.x * across, place.y * across, 0);
      // Where the stream is thin, each grain shines for a longer piece of it, until hardly anything is left there.
      const gap = (k: number) => Math.hypot(...[0, 1, 2].map((d) => (s.grains[k + d] ?? 0) - (s.grains[i + d] ?? 0)));
      const apart = Math.max(n % GRAINS ? gap(i - EACH) : 0, (n + 1) % GRAINS ? gap(i + EACH) : 0);
      const piece = Math.min(4, Math.max(1, apart / CLOSE)) ** 0.7 * Math.min(1, Math.max(0, BROKEN - apart));
      const shine = GLOW * piece * Math.min(1.5, keptFrom(grain, 0, aim, out) ** 1.5);
      star.color(n, light.setRGB(shine * 0.62, shine * 0.8, shine, SRGBColorSpace));
    }
    // Light from two neighbours can come round the hole on different sides. No line leads across it then.
    const { array } = star.at;
    const index = strands.geometry.index;
    for (let k = 0; index && k < pairs.length; k += 2) {
      const [a, b] = [pairs[k] ?? 0, pairs[k + 1] ?? 0];
      const [x, y, u, v] = [array[3 * a] ?? 0, array[3 * a + 1] ?? 0, array[3 * b] ?? 0, array[3 * b + 1] ?? 0];
      const across =
        Math.hypot(u - x, v - y) > 0.5 &&
        Math.hypot(x + u, y + v) / 2 < 0.93 * Math.min(Math.hypot(x, y), Math.hypot(u, v));
      index.setX(k + 1, across ? a : b);
    }
    if (index) index.needsUpdate = true;
    star.show();
  }
  kit.add(flat);
  kit.lines(
    Array.from({ length: 96 }, (_, i) => {
      const turn = (Math.ceil(i / 2) * Math.PI) / 24;
      return [1.75 + NEPTUNE * U * Math.cos(turn), -1.2 + NEPTUNE * U * Math.sin(turn), 0] as const;
    }),
    'field',
  );
  const black = new Color('#000000');
  const shade = new Color();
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
      star.visible = p.eyes === 0 && s.star >= 1;
      if (star.visible) drawStar(s, back);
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
            ? shade.lerpColors(black, colors[0], share / 0.4)
            : share < 0.8
              ? shade.lerpColors(colors[0], colors[1], (share - 0.4) / 0.4)
              : shade.lerpColors(colors[1], colors[2], (share - 0.8) / 0.35);
        // Only what shines covers the stars, and the shadow of the hole itself.
        const off = (Math.hypot(i + 0.5 - SPOTS / 2, j + 0.5 - SPOTS / 2) * 2 * NEAR) / SPOTS;
        const rim = Math.min(1, Math.max(0, (NEAR - off) / 2));
        const solid = Math.max(Math.min(1, share / 0.1), Math.min(1, Math.max(0, (CRITICAL + 0.5 - off) / 0.8)));
        return [color, solid * rim];
      });
    },
  };
};
export default world;
