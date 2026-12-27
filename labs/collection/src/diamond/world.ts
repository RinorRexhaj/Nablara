import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet } from '@nablara/scene/pieces';
import { comesBack, fibre, type PencilParams, type PencilState, SHEET, scribble } from '@nablara/sim/carbon';
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group } from 'three';

/** One scene unit is 5 mm. */
const UNIT = 0.005;
const [WIDE, DEEP] = [(SHEET.columns * SHEET.cell) / UNIT, (SHEET.rows * SHEET.cell) / UNIT];

const world: SceneMaker<PencilParams, PencilState> = (kit) => {
  kit.outdoors(-0.06, 6, { share: 0.3, light: [-3, 6, 3] });
  kit.solid({ soft: [new BoxGeometry(WIDE + 0.04, 0.04, DEEP + 0.04).translate(0, -0.03, 0)] }, { edge: null });
  const paper = new Sheet(SHEET.columns, SHEET.rows, WIDE, DEEP);
  paper.rotation.x = -Math.PI / 2;
  kit.add(paper);
  // A sharpened pencil: lead, wood and paint. Its tip is at the origin, and it leans to the right.
  const pencil = kit.add(new Group());
  pencil.add(
    kit.solid(
      {
        shade: [new ConeGeometry(0.2, 0.62, 28).rotateX(Math.PI).translate(0, 0.31, 0)],
        soft: [new CylinderGeometry(0.52, 0.2, 1, 28).translate(0, 1.12, 0)],
        field: [new CylinderGeometry(0.53, 0.53, 5, 6).translate(0, 4.1, 0)],
      },
      { edge: null },
    ),
  );
  pencil.rotation.set(-0.28, 0, -0.62);
  // White paper with a hint of its fibres, and graphite on it.
  const white = new Color('#e9eceb');
  const tones = Array.from({ length: 64 }, (_, i) => white.clone().lerp(new Color('#17191b'), (i / 63) ** 0.75));
  let shown = -1;
  return {
    begin() {
      shown = -1;
    },
    draw(s) {
      const [x, z] = scribble(Math.min(1, s.share));
      const lifted = s.share >= 1 ? 0.35 : 0;
      pencil.position.set(x / UNIT + lifted, 0.01 + lifted, z / UNIT);
      if (shown === s.share) return;
      shown = s.share;
      paper.show((i, j) => {
        const row = SHEET.rows - 1 - j;
        const layers = s.layers[row * SHEET.columns + i] ?? -1;
        const rough = 0.07 * (1 - fibre(i, row));
        const dark = 1 - (layers > 0 ? comesBack(layers) : 1) * (1 - rough);
        return [tones[Math.round(63 * Math.min(1, dark))] ?? white, 1];
      });
    },
  };
};
export default world;
