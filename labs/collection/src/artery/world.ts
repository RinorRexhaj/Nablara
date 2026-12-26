import type { SceneMaker } from '@nablara/lab/kit';
import { between, solid } from '@nablara/scene/pieces';
import { HEART_CELLS, type HeartParams, type HeartState, shape, widthOf } from '@nablara/sim/artery';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  Vector2,
} from 'three';
import { pipe } from '../shared/shapes.ts';

/** The artery is 5.4 units long here, and 0.42 units in radius. */
const [LEFT, LONG, R, LOW] = [-2.7, 5.4, 0.42, -0.72];
const WALL = 0.13;
const ACROSS = 72;
/** Colours of the real things. */
const [BLOOD, SKIN, FAT, MUSCLE, PALE] = ['#e0525a', '#c47a74', '#e8c26a', '#a63d3f', '#8fa6bf'].map(
  (v) => new Color(v),
) as [Color, Color, Color, Color, Color];

/** The back half of a round shell along x, open toward you. `inner` and `outer` give its radii, `from` and `to` its ends. */
function trough(inner: (share: number) => number, outer: (share: number) => number, from = 0, to = 1): BufferGeometry {
  const ROUND = 28;
  const at: number[] = [];
  const faces: number[] = [];
  // Behind and below: from straight up at the back, around, to straight ahead.
  const angle = (k: number) => Math.PI * (0.5 + k / ROUND) + 0.12;
  for (const [side, radius] of [inner, outer].entries())
    for (let i = 0; i <= ACROSS; i++)
      for (let k = 0; k <= ROUND; k++) {
        const share = from + ((to - from) * i) / ACROSS;
        const [r, a] = [radius(share), angle(k)];
        at.push(LEFT + share * LONG, r * Math.sin(a), r * Math.cos(a));
        if (i === ACROSS || k === ROUND) continue;
        const n = side * (ACROSS + 1) * (ROUND + 1) + i * (ROUND + 1) + k;
        const quad = [n, n + 1, n + ROUND + 1, n + 1, n + ROUND + 2, n + ROUND + 1];
        faces.push(...(side ? quad : quad.toReversed()));
      }
  // The cut faces between both shells.
  const half = (ACROSS + 1) * (ROUND + 1);
  for (let i = 0; i < ACROSS; i++)
    for (const k of [0, ROUND]) {
      const a = i * (ROUND + 1) + k;
      const b = a + ROUND + 1;
      const quad = [a, b, a + half, b, b + half, a + half];
      faces.push(...(k ? quad.toReversed() : quad));
    }
  const shapeOf = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(faces);
  shapeOf.computeVertexNormals();
  return shapeOf;
}

const world: SceneMaker<HeartParams, HeartState> = (kit) => {
  kit.light([-2, 4, 5]);
  const wall = kit.mold(SKIN);
  wall.position.y = LOW;
  wall.take(
    trough(
      () => R,
      () => R + WALL,
    ),
  );
  const plaque = kit.mold(FAT);
  plaque.position.y = LOW;
  const mesh = kit.moving(1400, 'ink', 0.95);
  mesh.position.y = LOW;
  const cells = kit.dots(HEART_CELLS, 0.1, BLOOD);
  kit.label('Artery', [LEFT + 0.45, LOW + 0.68, 0]);
  // The heart, a little to the back.
  const heart = kit.add(new Group());
  heart.position.set(0.1, 0.72, -0.9);
  const muscle = new MeshLambertMaterial({ color: MUSCLE });
  const outline: Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    outline.push(new Vector2(Math.max(0.001, 0.62 * Math.sin(Math.PI * t ** 0.72) ** 0.8), -0.95 + 1.45 * t));
  }
  const body = new Mesh(new LatheGeometry(outline, 40), muscle);
  body.rotation.z = -0.42;
  heart.add(body);
  const tops = solid(
    [
      [
        between(MUSCLE, SKIN, 0.55),
        [
          new SphereGeometry(0.34, 24, 16).translate(-0.42, 0.42, 0.05),
          new SphereGeometry(0.3, 24, 16).translate(0.5, 0.42, -0.05),
        ],
      ],
      [
        SKIN,
        [
          pipe(
            [
              [0.05, 0.3, 0],
              [0.02, 0.85, 0],
              [0.34, 1.02, 0],
              [0.62, 0.72, -0.1],
            ],
            0.13,
            0.25,
          ),
        ],
      ],
      [
        new Color('#6d83a8'),
        [
          pipe(
            [
              [-0.2, 0.35, 0.16],
              [-0.12, 0.72, 0.2],
              [0.3, 0.8, 0.16],
            ],
            0.1,
            0.2,
          ),
        ],
      ],
    ],
    null,
  );
  heart.add(tops);
  // The artery runs over the heart like this.
  heart.add(
    solid(
      [
        [
          BLOOD,
          [
            pipe(
              [
                [0.1, 0.42, 0.42],
                [0.02, 0.05, 0.62],
                [-0.02, -0.35, 0.52],
                [-0.16, -0.72, 0.3],
              ],
              0.028,
              0.15,
            ),
          ],
        ],
      ],
      null,
    ),
  );
  kit.label('Heart', [0.95, 1.0, -0.9]);
  let shown = '';
  return {
    draw(s, p) {
      const width = widthOf(p);
      const now = `${width} ${p.stent}`;
      if (now !== shown) {
        shown = now;
        plaque.visible = p.narrow > 0.005;
        // With a stent, the fat is pressed into the wall.
        const thick = p.stent ? 0.95 : 1;
        plaque.take(
          trough(
            (x) => R * Math.min(thick, shape(p.stent ? 0.93 : 1 - p.narrow, x)),
            () => R * thick + 0.004,
            0.206,
            0.794,
          ),
        );
        mesh.wipe();
        if (p.stent) {
          const [from, to, rows, round] = [0.27, 0.73, 18, 14];
          for (let i = 0; i < rows; i++)
            for (let k = 0; k < round; k++)
              for (const lean of [0, 1]) {
                const point = (a: number, b: number): [number, number, number] => {
                  const angle = Math.PI * (0.5 + b / round) + 0.12;
                  const r = R * 0.92;
                  return [LEFT + (from + ((to - from) * a) / rows) * LONG, r * Math.sin(angle), r * Math.cos(angle)];
                };
                mesh.line(...point(i, k + lean), ...point(i + 1, k + 1 - lean));
              }
        }
        mesh.show();
      }
      for (let i = 0; i < HEART_CELLS; i++) {
        const along = s.along[i] ?? 0;
        const r = (s.off[i] ?? 0) * R * shape(width, along);
        const angle = s.angle[i] ?? 0;
        cells.put(i, LEFT + along * LONG, LOW + r * Math.sin(angle), r * Math.cos(angle));
      }
      cells.show();
      const share = Math.min(1, Math.max(0, (s.flow / s.need - 0.35) / 0.55));
      muscle.color.lerpColors(PALE, MUSCLE, share);
      // It draws together with every beat.
      const beat = 1 - 0.055 * Math.max(0, Math.cos(2 * Math.PI * s.beats)) ** 2;
      heart.scale.setScalar(0.84 * beat);
    },
  };
};
export default world;
