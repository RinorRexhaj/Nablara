import type { SceneMaker } from '@nablara/lab/kit';
import { fieldAt, MAGNET, PROTONS, type ProtonParams, type ProtonState } from '@nablara/sim/mri';
import { ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry } from 'three';

const APART = 0.74;
const place = (i: number) => (i - (PROTONS - 1) / 2) * APART;
const LONG = 0.62;
/** Half the gap between the magnets where they are even. It is narrower where the magnet is stronger. */
const GAP = 1.02;
const END = place(PROTONS - 1) + 0.42;

const idea: SceneMaker<ProtonParams, ProtonState> = (kit) => {
  kit.light([-2, 4, 4]);
  const gap = (x: number, uneven: number) => GAP * (uneven ? (MAGNET / fieldAt(x / APART + 3, 1)) ** 0.35 : 1);
  const magnets = [1, -1].map((side) => {
    const magnet = kit.mold(side > 0 ? 'shade' : 'line');
    return { side, magnet };
  });
  const field = kit.moving(120, 'field', 0.75);
  kit.solid(
    { plus: Array.from({ length: PROTONS }, (_, i) => new SphereGeometry(0.12, 28, 20).translate(place(i), 0, 0)) },
    { edge: null },
  );
  const arrows = Array.from({ length: PROTONS }, () => kit.arrow('going', 0.055));
  const waves = Array.from({ length: PROTONS }, () => kit.arrow('push', 0.045));
  const rings = Array.from({ length: PROTONS }, () => kit.curve(40, 'line', 2));
  // The coil that listens, at the end of the row.
  const coil = kit.solid(
    {
      minus: [0, 0.07, 0.14].map((x) =>
        new TorusGeometry(0.34, 0.022, 10, 48).rotateY(Math.PI / 2).translate(-END - 0.18 - x, 0, 0),
      ),
    },
    { edge: null },
  );
  coil.renderOrder = 1;
  kit.label('Coil', [-END - 0.25, -0.52, 0]);
  const [north, south] = [kit.label('Magnet', [0, GAP + 0.14, 0.3]), kit.label('Magnet', [0, -GAP - 0.14, 0.3])];
  let shown = -1;
  return {
    draw(s, p) {
      if (shown !== p.uneven) {
        shown = p.uneven;
        for (const { side, magnet } of magnets) {
          const shape = new Shape();
          shape.moveTo(-END, side * (GAP + 0.3));
          for (let k = 0; k <= 24; k++) {
            const x = -END + (2 * END * k) / 24;
            shape.lineTo(x, side * gap(x, p.uneven));
          }
          shape.lineTo(END, side * (GAP + 0.3));
          magnet.take(new ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false }).translate(0, 0, -0.3));
        }
        field.wipe();
        // The lines are close together where the magnet is strong.
        for (let x = -END + 0.05; x < END; ) {
          const high = gap(x, p.uneven) - 0.02;
          field.line(x, -high, -0.2, x, high, -0.2);
          field.line(x - 0.03, 0.62, -0.2, x, 0.7, -0.2);
          field.line(x + 0.03, 0.62, -0.2, x, 0.7, -0.2);
          x += (0.26 * MAGNET) / (p.uneven ? fieldAt(x / APART + 3, 1) : MAGNET);
        }
        field.show();
        north.y = GAP + 0.14;
        south.y = -GAP - 0.14;
      }
      const wave = s.left > 0 ? 0.42 : 0;
      for (let i = 0; i < PROTONS; i++) {
        const [mx, my, mz] = [s.m[3 * i] ?? 0, s.m[3 * i + 1] ?? 0, s.m[3 * i + 2] ?? 0];
        arrows[i]?.set(place(i), 0, 0, mx, my, mz, LONG);
        const across = Math.hypot(mx, mz) * LONG;
        const ring = rings[i];
        if (ring) ring.visible = across > 0.05;
        ring?.through(
          Array.from({ length: 41 }, (_, k) => {
            const angle = (2 * Math.PI * k) / 40;
            return [place(i) + across * Math.cos(angle), my * LONG, across * Math.sin(angle)];
          }).flat(),
        );
        // The radio wave turns, too. It is drawn below each proton.
        waves[i]?.set(place(i), -0.52, 0, wave * Math.cos(s.turn), 0, wave * Math.sin(s.turn), 0.75);
      }
    },
  };
};
export default idea;
