import type { SceneMaker } from '@nablara/lab/kit';
import { solid } from '@nablara/scene/pieces';
import { BOWL, BREAKS, bowl, type GlassParams, type GlassState, PIECES } from '@nablara/sim/sound';
import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  TetrahedronGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';

/** One scene unit is 6 cm. The rim's swing is drawn 30 times larger than it is. */
const UNIT = 0.06;
const LARGER = 30;
const [ROUND, HIGH] = [64, 18];

const world: SceneMaker<GlassParams, GlassState> = (kit) => {
  kit.outdoors(-0.02, 6, { share: 0.34, light: [3, 6, 5] });
  // The bowl, which bends, and the stem and foot, which don't.
  const shape = new BufferGeometry();
  const at = new BufferAttribute(new Float32Array((ROUND + 1) * (HIGH + 1) * 3), 3);
  shape.setAttribute('position', at);
  const faces: number[] = [];
  for (let j = 0; j < HIGH; j++)
    for (let i = 0; i < ROUND; i++) {
      const k = j * (ROUND + 1) + i;
      faces.push(k, k + 1, k + ROUND + 1, k + 1, k + ROUND + 2, k + ROUND + 1);
    }
  shape.setIndex(faces);
  const clear = () =>
    new MeshLambertMaterial({
      color: kit.color('field'),
      emissive: kit.color('field').multiplyScalar(0.18),
      transparent: true,
      opacity: 0.32,
      side: DoubleSide,
      depthWrite: false,
    });
  const cup = new Mesh(shape, clear());
  cup.frustumCulled = false;
  kit.add(cup);
  const profile = [
    [0.034, 0],
    [0.033, 0.003],
    [0.006, 0.008],
    [0.004, 0.02],
    [0.0035, 0.075],
    [0.006, 0.086],
    [0.012, 0.09],
  ] as const;
  kit.add(
    new Mesh(
      new LatheGeometry(
        profile.map(([x, y]) => new Vector2(x / UNIT, y / UNIT)),
        48,
      ),
      clear(),
    ),
  );
  const rim = kit.curve(ROUND + 1, 'ink', 3);
  const middle = kit.curve(ROUND + 1, 'soft', 1.5);
  // The singer's head, as large as it is next to the glass.
  const head = 0.105 / UNIT;
  const HEAD = new Vector3(-4.15, 3.25, 0);
  const mouth = [HEAD.x + 1.52, HEAD.y - 0.78] as const;
  kit.solid(
    {
      soft: [
        new SphereGeometry(head, 48, 34).scale(0.92, 1.14, 0.84).translate(...HEAD.toArray()),
        new SphereGeometry(0.2, 20, 14).scale(1.1, 1.3, 0.8).translate(HEAD.x + 1.62, HEAD.y - 0.02, 0),
        new CylinderGeometry(0.78, 0.98, 2.6, 36).translate(HEAD.x - 0.28, HEAD.y - 2.4, 0),
        new SphereGeometry(1.5, 40, 24).scale(1, 0.72, 1.75).translate(HEAD.x - 0.4, 0, 0),
      ],
      shade: [-0.5, 0.5].map((z) =>
        new TorusGeometry(0.17, 0.025, 8, 18, Math.PI)
          .rotateY(Math.PI / 2)
          .rotateX(Math.PI)
          .translate(HEAD.x + 1.44, HEAD.y + 0.42, z),
      ),
    },
    { edge: null },
  );
  // The open mouth: nothing but dark.
  const open = new SphereGeometry(0.42, 30, 22).scale(0.3, 1, 0.7).translate(mouth[0] - 0.09, mouth[1], 0);
  kit.add(solid([[kit.color('ground'), [open]]], null));
  const pieces = new InstancedMesh(new TetrahedronGeometry(0.17), clear(), PIECES);
  pieces.material.opacity = 0.6;
  pieces.frustumCulled = false;
  kit.add(pieces);
  const [matrix, place, spin, size] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3()];
  const waves = kit.moving(160, 'field');
  const [near, far] = [kit.color('field'), kit.color('ground')];
  return {
    draw(s, p, time) {
      const whole = s.broken < 0;
      cup.visible = rim.visible = whole;
      middle.visible = whole && s.moves > 0.02 * BREAKS;
      pieces.visible = !whole;
      if (whole) {
        // The rim swings to and fro between two ovals.
        const swing = (s.moves * LARGER * Math.cos(time * 9)) / UNIT;
        const ring: number[] = [];
        const rest: number[] = [];
        for (let j = 0; j <= HIGH; j++) {
          const y = BOWL.from - 0.01 + ((BOWL.to - BOWL.from + 0.01) * j) / HIGH;
          // The bowl is held at the stem, and bends most at the rim.
          const much = swing * (j / HIGH) ** 1.6;
          for (let i = 0; i <= ROUND; i++) {
            const turn = (i * 2 * Math.PI) / ROUND;
            const r = bowl(y) / UNIT + much * Math.cos(2 * turn);
            at.setXYZ(j * (ROUND + 1) + i, r * Math.cos(turn), y / UNIT, r * Math.sin(turn));
            if (j === HIGH) {
              ring.push(r * Math.cos(turn), y / UNIT, r * Math.sin(turn));
              rest.push((bowl(y) / UNIT) * Math.cos(turn), y / UNIT, (bowl(y) / UNIT) * Math.sin(turn));
            }
          }
        }
        at.needsUpdate = true;
        shape.computeVertexNormals();
        rim.through(ring);
        if (middle.visible) middle.through(rest);
      } else {
        for (let i = 0; i < PIECES; i++) {
          place.set((s.at[i * 3] ?? 0) / UNIT, (s.at[i * 3 + 1] ?? 0) / UNIT + 0.05, (s.at[i * 3 + 2] ?? 0) / UNIT);
          const turn = (s.at[i * 3 + 1] ?? 0) * 60 + i;
          spin.setFromEuler(new Euler(turn, turn * 0.7, i));
          pieces.setMatrixAt(i, matrix.compose(place, spin, size.setScalar(0.6 + (i % 5) * 0.18)));
        }
        pieces.instanceMatrix.needsUpdate = true;
      }
      // Sound from the mouth: louder is brighter.
      waves.wipe();
      const loud = (p.loud - 80) / 50;
      for (let ring = 0; ring < 7; ring++) {
        const r = 0.3 + ((ring + time * 1.4) % 7) * 0.5;
        const paint = near.clone().lerp(far, Math.min(0.95, 1 - loud * (1 - r / 4.2)));
        for (let i = 0; i < 20; i++) {
          const [a, b] = [-0.6 + i * 0.06, -0.6 + (i + 1) * 0.06];
          waves.line(
            mouth[0] + r * Math.cos(a),
            mouth[1] + r * Math.sin(a),
            0,
            mouth[0] + r * Math.cos(b),
            mouth[1] + r * Math.sin(b),
            0,
            paint,
          );
        }
      }
      waves.show();
    },
  };
};
export default world;
