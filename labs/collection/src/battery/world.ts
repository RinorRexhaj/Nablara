import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet, scatter } from '@nablara/scene/pieces';
import { type ChargeParams, type ChargeState, SHELLS } from '@nablara/sim/lithium';
import {
  BackSide,
  ConeGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';

const R = 1.45;
const PIXELS = 120;
const [IONS, SPIKES] = [70, 90];
const UP = new Vector3(0, 1, 0);
/** Directions on the half of the grain that is still there: it is cut open toward you. */
const way = (i: number, salt: number): Vector3 => {
  const up = 1.9 * scatter(i, salt) - 0.95;
  const turn = Math.PI + Math.PI * scatter(i, salt + 1);
  const out = Math.sqrt(1 - up * up);
  return new Vector3(out * Math.cos(turn), up, out * Math.sin(turn) * 0.75).normalize();
};

const world: SceneMaker<ChargeParams, ChargeState> = (kit) => {
  kit.light([-2, 4, 5]);
  kit.stars(0);
  // The rear half of the ball, and the cut face with its colours.
  const half = new Mesh(
    new SphereGeometry(R, 56, 40, 0, Math.PI).rotateY(Math.PI),
    new MeshLambertMaterial({ color: kit.color('line'), side: BackSide }),
  );
  const outside = new Mesh(
    new SphereGeometry(R * 1.004, 56, 40, 0, Math.PI).rotateY(Math.PI),
    new MeshLambertMaterial({ color: kit.color('line') }),
  );
  const face = new Sheet(PIXELS, PIXELS, 2 * R, 2 * R);
  face.position.z = 0.003;
  kit.add(half, outside, face);
  const fill = kit.range('shade', 'plus');
  const ions = kit.dots(IONS, 0.075, 'plus');
  const ways = Array.from({ length: IONS }, (_, i) => way(i, 1));
  const spikes = new InstancedMesh(
    new ConeGeometry(0.035, 1, 7).translate(0, 0.5, 0),
    new MeshLambertMaterial({ color: kit.color('soft') }),
    SPIKES,
  );
  spikes.frustumCulled = false;
  kit.add(spikes);
  const thorns = Array.from({ length: SPIKES }, (_, i) => way(i, 7));
  const turns = thorns.map((v) => new Quaternion().setFromUnitVectors(UP, v));
  const [matrix, at, size] = [new Matrix4(), new Vector3(), new Vector3()];
  return {
    draw(s, p, time) {
      face.show((i, j) => {
        const r = Math.hypot((i + 0.5) / PIXELS - 0.5, (j + 0.5) / PIXELS - 0.5) * 2;
        if (r > 1) return [fill(1), 0];
        const at = r * SHELLS - 0.5;
        const low = Math.max(0, Math.floor(at));
        const [a, b] = [s.shells[low] ?? 0, s.shells[Math.min(SHELLS - 1, low + 1)] ?? 0];
        return [fill(a + (b - a) * Math.min(1, Math.max(0, at - low))), Math.min(1, (1 - r) * 45)];
      });
      // Ions drift in through the liquid. More of them come with more power.
      const many = Math.round(IONS * Math.min(1, p.rate / 3.1));
      for (let i = 0; i < many; i++) {
        const share = (time / 420 + scatter(i, 5)) % 1;
        const r = R * (1.02 + 0.85 * (1 - share) ** 1.3);
        const v = ways[i] as Vector3;
        ions.put(i, v.x * r, v.y * r, v.z * r);
      }
      ions.show(many);
      const metal = Math.min(1, s.metal / 0.12);
      const count = Math.round(SPIKES * Math.min(1, metal * 3));
      for (let i = 0; i < count; i++) {
        const long = 0.05 + 0.75 * metal * (0.35 + 0.65 * scatter(i, 9));
        at.copy(thorns[i] as Vector3).multiplyScalar(R);
        spikes.setMatrixAt(i, matrix.compose(at, turns[i] as Quaternion, size.set(1, long, 1)));
      }
      spikes.count = count;
      spikes.instanceMatrix.needsUpdate = true;
    },
  };
};
export default world;
