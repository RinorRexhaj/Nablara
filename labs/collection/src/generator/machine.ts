import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Spot = readonly [x: number, y: number, z: number];

/** A smooth skin over rings of points, from the first ring to the last. Its ends stay open, unless a ring is a single point. */
function skin(rings: readonly (readonly Spot[])[]): BufferGeometry {
  const many = rings[0]?.length ?? 0;
  const faces: number[] = [];
  for (let i = 1; i < rings.length; i++)
    for (let k = 0; k < many; k++) {
      const [a, b] = [(i - 1) * many + k, (i - 1) * many + ((k + 1) % many)];
      faces.push(a, b, b + many, a, b + many, a + many);
    }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(rings.flat(2), 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

const ROUND = 12;
/** Along a blade: how far out, how wide it is, how thick, how far it is turned out of the wheel's circle, and how round. */
const ALONG = [
  [0, 0.05, 0.05, 0.3, 1],
  [0.06, 0.052, 0.046, 0.3, 0.9],
  [0.13, 0.085, 0.034, 0.3, 0.35],
  [0.2, 0.1, 0.026, 0.27, 0],
  [0.32, 0.086, 0.02, 0.2, 0],
  [0.5, 0.062, 0.014, 0.12, 0],
  [0.7, 0.043, 0.009, 0.07, 0],
  [0.88, 0.029, 0.006, 0.04, 0],
  [0.97, 0.018, 0.004, 0.03, 0],
  [1, 0.003, 0.001, 0.03, 0],
] as const;

/** One blade, one unit long: a round root, then a wing that gets slimmer and turns flat. Its thick edge goes ahead, toward −z. */
function blade(): BufferGeometry {
  return skin(
    ALONG.map(([y, wide, thick, turn, round]) =>
      Array.from({ length: ROUND }, (_, k): Spot => {
        const angle = (2 * Math.PI * k) / ROUND;
        // From the front edge, 0, to the back edge, 1.
        const back = (1 - Math.cos(angle)) / 2;
        const slim = round + (1 - round) * 1.5 * (1 - back) ** 0.7;
        const [across, out] = [(back - 0.5 + (1 - round) * 0.2) * wide, 0.5 * thick * Math.sin(angle) * slim];
        return [out * Math.cos(turn) - across * Math.sin(turn), y, across * Math.cos(turn) + out * Math.sin(turn)];
      }),
    ),
  );
}

export function blades(): BufferGeometry {
  const three = [0, 1, 2].map((i) => blade().rotateX((i * 2 * Math.PI) / 3));
  const all = mergeGeometries(three);
  for (const one of three) one.dispose();
  return all;
}

/** Rings along x, each a rectangle with round corners: where, half its height, half its width, and how high its middle is. */
function hull(rings: readonly (readonly [number, number, number, number])[], corners: number): BufferGeometry {
  const many = 20;
  const bent = (v: number) => Math.sign(v) * Math.abs(v) ** corners;
  return skin(
    rings.map(([x, high, wide, up]) =>
      Array.from({ length: many }, (_, k): Spot => {
        const angle = (2 * Math.PI * k) / many;
        return [x, up + high * bent(Math.cos(angle)), wide * bent(Math.sin(angle))];
      }),
    ),
  );
}

/** The house of the machine, on top of the tower: 13 m long, and lower at its back. */
export const house = (): BufferGeometry =>
  hull(
    [
      [-0.21, 0.002, 0.002, 0.012],
      [-0.208, 0.034, 0.036, 0.012],
      [-0.19, 0.043, 0.045, 0.01],
      [-0.05, 0.052, 0.05, 0.004],
      [0.06, 0.05, 0.048, 0],
      [0.105, 0.042, 0.042, 0],
      [0.115, 0.03, 0.03, 0],
    ],
    0.55,
  );

/** The nose that the three blades stand on. The wheel's middle is at 0. */
export const nose = (): BufferGeometry =>
  hull(
    [
      [-0.045, 0.036, 0.036, 0],
      [-0.03, 0.045, 0.045, 0],
      [0.02, 0.044, 0.044, 0],
      [0.05, 0.034, 0.034, 0],
      [0.072, 0.018, 0.018, 0],
      [0.08, 0.001, 0.001, 0],
    ],
    1,
  );
