import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import { type CellParams, type CellState, DRAWN } from '@nablara/sim/lithium';
import { BoxGeometry, Color, CylinderGeometry, Mesh, MeshLambertMaterial, SphereGeometry } from 'three';
import { pipe } from '../shared/shapes.ts';

const [FLOOR, HIGH, DEEP] = [-1.15, 1.7, 1];
/** Each side: from where to where its layers go. */
const [INNER, OUTER] = [0.72, 2.05];
const LAYERS = 7;
const EACH = Math.ceil(DRAWN / (LAYERS - 1));
/** The places between the layers, for one side. */
const place = (i: number, side: number): [number, number, number] => {
  const row = i % (LAYERS - 1);
  const n = Math.floor(i / (LAYERS - 1));
  const x = INNER + 0.12 + ((OUTER - INNER - 0.24) * (n + 0.5)) / EACH;
  return [side * x, FLOOR + (HIGH * (row + 0.5)) / (LAYERS - 1), (scatter(i, 1) - 0.5) * 0.7 * DEEP];
};
const TOP = 1.75;
const ELECTRONS = 26;
const WIRE = (TOP - FLOOR - HIGH) * 2 + 2 * ((INNER + OUTER) / 2);
/** A place on the wire, from the left side to the right one. */
function along(share: number): [number, number] {
  const up = TOP - FLOOR - HIGH;
  const middle = (INNER + OUTER) / 2;
  const way = (((share % 1) + 1) % 1) * WIRE;
  if (way < up) return [-middle, FLOOR + HIGH + way];
  if (way > WIRE - up) return [middle, FLOOR + HIGH + (WIRE - way)];
  return [-middle + way - up, TOP];
}

const idea: SceneMaker<CellParams, CellState> = (kit) => {
  kit.bench(FLOOR - 0.12, 2.6, 1.4, 0.4);
  // The liquid between the two sides, in an open box.
  const liquid = new Mesh(
    new BoxGeometry(2 * OUTER + 0.3, HIGH + 0.1, DEEP + 0.1),
    new MeshLambertMaterial({ color: kit.color('land'), transparent: true, opacity: 0.28, depthWrite: false }),
  );
  liquid.position.y = FLOOR + HIGH / 2 - 0.02;
  kit.add(liquid);
  const sheets = (side: number) =>
    Array.from({ length: LAYERS }, (_, i) =>
      new BoxGeometry(OUTER - INNER, 0.03, DEEP).translate(
        (side * (INNER + OUTER)) / 2,
        FLOOR + (HIGH * i) / (LAYERS - 1),
        0,
      ),
    );
  const ends = (side: number) => new BoxGeometry(0.05, HIGH + 0.06, DEEP).translate(side * OUTER, FLOOR + HIGH / 2, 0);
  kit.solid({ shade: [...sheets(-1), ends(-1), ends(1)], field: sheets(1) }, { edge: null });
  const middle = (INNER + OUTER) / 2;
  kit.solid(
    {
      line: [
        pipe(
          [
            [-middle, FLOOR + HIGH, 0],
            [-middle, TOP, 0],
            [middle, TOP, 0],
            [middle, FLOOR + HIGH, 0],
          ],
          0.03,
          0.12,
        ),
      ],
    },
    { edge: null },
  );
  // The lamp and the charger sit in the middle of the wire. Without them, the wire is cut there.
  const lamp = kit.solid({ body: [new CylinderGeometry(0.1, 0.14, 0.16, 24).translate(0, TOP, 0)] });
  const bulb = new Mesh(
    new SphereGeometry(0.2, 28, 20),
    new MeshLambertMaterial({ color: kit.color('soft'), transparent: true, opacity: 0.9 }),
  );
  bulb.position.set(0, TOP + 0.24, 0);
  kit.add(bulb);
  const charger = kit.solid({
    shade: [new BoxGeometry(0.62, 0.4, 0.3).translate(0, TOP, 0)],
    push: [
      new BoxGeometry(0.05, 0.2, 0.01).translate(0, TOP, 0.155),
      new BoxGeometry(0.2, 0.05, 0.01).translate(0, TOP, 0.155),
    ],
  });
  const gap = kit.solid({ body: [new BoxGeometry(0.5, 0.14, 0.14).translate(0, TOP, 0)] }, { edge: null });
  gap.material.color.copy(kit.color('ground')).multiplyScalar(1);
  const ions = Array.from({ length: DRAWN }, () => kit.ball(0.055, 'plus', { detail: 16 }));
  const electrons = kit.dots(ELECTRONS, 0.085, 'minus');
  const [off, on] = [kit.color('body'), new Color('#ffb53d')];
  return {
    draw(s, p, time) {
      lamp.visible = bulb.visible = p.joined === 1;
      charger.visible = p.joined === 2;
      gap.visible = p.joined === 0;
      const power = p.joined === 1 ? Math.min(1, (s.current * s.volts) / 4.5) : 0;
      bulb.material.color.copy(off).lerp(on, power);
      bulb.material.emissive.copy(on).multiplyScalar(0.7 * power);
      // How many have crossed, counted in ions. The one on its way is in between.
      const crossed = (1 - s.full) * DRAWN;
      for (const [i, ion] of ions.entries()) {
        const share = Math.min(1, Math.max(0, (crossed - i * (1 - 1 / DRAWN)) / 2.2));
        const [ax, ay, az] = place(DRAWN - 1 - i, -1);
        const [bx, by, bz] = place(i, 1);
        const smooth = share * share * (3 - 2 * share);
        ion.position.set(ax + (bx - ax) * smooth, ay + (by - ay) * smooth, az + (bz - az) * smooth);
      }
      // One electron for each ion, all along the wire.
      const moved = ((1 - s.full) * DRAWN) / ELECTRONS;
      const some = time < 0 ? 0 : ELECTRONS;
      let n = 0;
      for (let i = 0; i < some; i++) {
        const [x, y] = along(moved * 3 + i / ELECTRONS);
        if (Math.abs(x) < 0.34 && y > TOP - 0.01) continue;
        electrons.put(n++, x, y, 0.05);
      }
      electrons.show(n);
    },
  };
};
export default idea;
