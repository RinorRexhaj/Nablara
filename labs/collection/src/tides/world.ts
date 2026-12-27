import type { SceneMaker } from '@nablara/lab/kit';
import { person } from '@nablara/scene/pieces';
import { type BayParams, type BayState, CELLS } from '@nablara/sim/tides';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
} from 'three';
import { plate } from '../shared/shapes.ts';

/** Heights: one scene unit is 9 m. Along the bay it is 100 km. */
const TALL = 1 / 9;
const [END, LEFT, SHOWN] = [1.05, -3.6, 1e-5];
const [BED, BACK, FRONT] = [-1.38, -0.75, 0.75];
const DECK = 1.4;

const world: SceneMaker<BayParams, BayState> = (kit) => {
  kit.outdoors(BED - 0.42, 7, { share: 0.26, light: [-3, 6, 5] });
  // The land around the end of the bay, and the ground under it.
  kit.solid(
    {
      land: [
        new BoxGeometry(8.2, 0.4, FRONT - BACK).translate((LEFT + 4.6) / 2, BED - 0.2, 0),
        plate(
          [
            [END + 0.95, BED],
            [3.4, BED],
            [3.4, 1.2],
            [END + 1.25, 1.2],
          ],
          FRONT - BACK,
        ),
      ],
    },
    { edge: 'line' },
  );
  kit.solid(
    {
      soft: [
        new BoxGeometry(1, 0.07, 0.5).translate(END + 1.1, DECK, 0.05),
        ...[0.68, 1.05].flatMap((x) =>
          [-0.15, 0.25].map((z) =>
            new CylinderGeometry(0.03, 0.03, DECK - BED, 10).translate(END + x, (DECK + BED) / 2, z),
          ),
        ),
      ],
      ink: person({ right: [0.3, 1.2, 0.2] }).map((shape) =>
        shape
          .scale(TALL, TALL, TALL)
          .rotateY(Math.PI)
          .translate(END + 0.85, DECK + 0.035, 0.05),
      ),
    },
    { edge: null },
  );
  // Marks on a pole, every five metres.
  kit.solid(
    {
      ink: [
        new CylinderGeometry(0.018, 0.018, DECK - BED, 8).translate(END + 0.45, (DECK + BED) / 2, 0.55),
        ...[-10, -5, 0, 5, 10].map((v) => new BoxGeometry(0.13, 0.018, 0.018).translate(END + 0.45, v * TALL, 0.55)),
      ],
    },
    { edge: null },
  );
  for (const v of [-10, -5, 5, 10]) kit.label(`${v < 0 ? '−' : '+'}${Math.abs(v)} m`, [END + 0.72, v * TALL, 0.6]);
  const boat = kit.add(new Group());
  boat.add(
    kit.solid(
      {
        hot: [
          plate(
            [
              [-0.42, 0.12],
              [-0.34, -0.06],
              [0.3, -0.06],
              [0.5, 0.14],
            ],
            0.26,
          ),
        ],
        soft: [
          new BoxGeometry(0.24, 0.17, 0.18).translate(-0.12, 0.2, 0),
          new CylinderGeometry(0.012, 0.012, 0.42, 8).translate(0.12, 0.32, 0),
        ],
      },
      { edge: null },
    ),
  );
  boat.position.set(END + 0.02, 0, 0.35);
  // The water, cut open: its surface, and its face toward you.
  const columns = CELLS + 2;
  const sheet = (rows: number) => {
    const at = new BufferAttribute(new Float32Array(columns * rows * 3), 3).setUsage(DynamicDrawUsage);
    const faces = Array.from({ length: columns - 1 }, (_, i) =>
      [0, 1, rows, 1, rows + 1, rows].map((k) => k + i * rows),
    ).flat();
    return { at, shape: new BufferGeometry().setAttribute('position', at).setIndex(faces) };
  };
  const [top, face] = [sheet(2), sheet(2)];
  const water = (shape: BufferGeometry, opacity: number, lit = false) => {
    const color = kit.color('field');
    const material = lit
      ? new MeshLambertMaterial({ color, transparent: true, opacity, side: DoubleSide })
      : new MeshBasicMaterial({
          color: color.multiplyScalar(0.55),
          transparent: true,
          opacity,
          side: DoubleSide,
          depthWrite: false,
        });
    const mesh = kit.add(new Mesh(shape, material));
    mesh.frustumCulled = false;
    return mesh;
  };
  water(top.shape, 0.85);
  water(face.shape, 0.6);
  const edge = kit.curve(columns - 1, 'field', 3);
  kit.lines(
    [
      [LEFT, 0, FRONT],
      [END + 0.95, 0, FRONT],
    ],
    'ink',
    0.55,
  );
  const cliff = kit.mold('land');
  kit.label('Open sea', [-3, 0.42, 0]);
  const name = kit.label('Mouth of the bay', [0, 0, 0]);
  let shown = 0;
  return {
    draw(s, p) {
      const mouth = END - p.long * SHOWN;
      const points: number[] = [];
      for (let i = 0; i < columns; i++) {
        // The first column is the open sea far out, then come the middles of all pieces, and last the end.
        const x = i === 0 ? LEFT : i === columns - 1 ? END + 0.98 : mouth + ((i - 0.5) / CELLS) * (END - mouth);
        const y = Math.max(BED + 0.01, (i === 0 ? s.sea : (s.high[Math.min(CELLS, i) - 1] ?? 0)) * TALL);
        top.at.setXYZ(i * 2, x, y, BACK).setXYZ(i * 2 + 1, x, y, FRONT);
        face.at.setXYZ(i * 2, x, y, FRONT).setXYZ(i * 2 + 1, x, BED, FRONT);
        points.push(x, y, FRONT);
      }
      top.at.needsUpdate = face.at.needsUpdate = true;
      edge.through(points);
      if (p.long !== shown) {
        shown = p.long;
        // The coast behind the bay begins at its mouth.
        cliff.take(
          new BoxGeometry(END + 1 - mouth, 1.2 - BED, 0.35).translate(
            (END + 1 + mouth) / 2,
            (1.2 + BED) / 2,
            BACK - 0.18,
          ),
        );
        name.set(mouth, 1.38, BACK);
      }
      const level = (s.high[CELLS - 1] ?? 0) * TALL;
      const floats = level - 0.0 > BED + 0.07;
      boat.position.y = floats ? level : BED + 0.06;
      boat.rotation.x = floats ? 0 : 0.22;
    },
  };
};
export default world;
