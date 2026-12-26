import type { Kit, SceneMaker } from '@nablara/lab/kit';
import { COPPER, Contours, limb, type Point } from '@nablara/scene/pieces';
import { COIL, type LoopParams, type LoopState } from '@nablara/sim/magnets';
import { magnetWires, potential } from '@nablara/sim/wires';
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import { painted, pipe, plate } from '../shared/shapes.ts';
import { COIL_SHOWN } from './index.ts';

/** Half the width of the coil, and half its length. The axle lies along z, and the field between the magnets along x. */
const W = 0.72;
const L = 0.95;
/** Metres in one scene unit. */
const UNIT = COIL.long / (2 * L);
/** The magnets: two pieces of a pipe around the coil. */
const [INNER, OUTER, WIDE] = [0.92, 1.3, 1];
const FLOOR = -1.42;
/** The ring stands here, and the battery lies here. */
const [RING, CELLS] = [L + 0.34, L + 0.8];
/** How far the parts move when they are taken apart: the magnets to the sides, the rest to the front. */
const AWAY = { magnets: 0.95, ring: 0.5, brushes: 1.1 };
const DOTS = 26;
/** The field is drawn this far up, and to each side. */
const [HIGHEST, SIDE] = [1.9, 3];
/** Between two field lines, T times scene units: 0.3 tesla gives fourteen lines between the magnets. */
const STEP = 0.041;
/** Every current is spread out this far, so that the lines stay smooth right beside it. */
const SOFT = 0.09;

/** The slice of the magnet on the right, against the clock. `thinner` takes something off all around. */
const slice = (n: number, thinner = 0): [number, number][] => {
  const arc = (r: number, from: number, to: number) =>
    Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const turn = from + ((to - from) * i) / n;
      return [r * Math.cos(turn), r * Math.sin(turn)];
    });
  const [inner, outer, wide] = [INNER + thinner, OUTER - thinner, WIDE - thinner];
  return [...arc(outer, -wide, wide), ...arc(inner, wide, -wide)];
};
/** The same slice, turned round, is the magnet on the left. */
const round = (points: readonly (readonly [number, number])[]) => points.map(([x, y]): [number, number] => [-x, -y]);

/** The potential of both magnets, for a field of 1 tesla in the middle when they are together. */
function magnetsAt(apart: number, grid: Contours): Float64Array {
  // The lines bend sharply at the surface. A little thinner than it looks, the magnet hides that.
  const right = slice(24, 0.06);
  const at = (away: number) =>
    [right, round(right)].flatMap((part, i) =>
      magnetWires(
        part.map(([x, y]) => [x + (i ? -away : away), y]),
        1,
      ),
    );
  const middle = potential(at(0), 0, 1e-3, SOFT) / 1e-3;
  const wires = at(apart * AWAY.magnets);
  const { wide, high } = grid;
  const all = new Float64Array(wide * high);
  // The picture is the same to the left and to the right.
  for (let j = 0; j < high; j++)
    for (let i = 0; i <= wide / 2; i++) {
      const value = potential(wires, grid.x(i), grid.y(j), SOFT) / middle;
      all[j * wide + i] = all[(j + 1) * wide - 1 - i] = value;
    }
  return all;
}

const idea: SceneMaker<LoopParams, LoopState> = (kit) => {
  kit.light([-2, 4, 3]);
  const magnets = [1, -1].map((side) => {
    const outline = side > 0 ? slice(14) : round(slice(14));
    const foot = new BoxGeometry(0.5, 0.42, 1.5).translate(side * 1.02, FLOOR + 0.21, 0);
    const group = kit.add(new Group());
    group.add(kit.solid({ [side > 0 ? 'body' : 'land']: [plate(outline, 2 * L)] }), kit.solid({ soft: [foot] }));
    return { side, group, name: kit.label(side > 0 ? 'S' : 'N', [0, 0, 0]) };
  });
  // What stands still: the plate, and two posts that hold the axle.
  const post = (z: number) => [
    new BoxGeometry(0.12, -FLOOR, 0.07).translate(0, FLOOR / 2, z),
    new CylinderGeometry(0.09, 0.09, 0.1, 20).rotateX(Math.PI / 2).translate(0, 0, z),
  ];
  const [back, front] = [-L - 0.3, RING + 0.32];
  kit.solid({
    body: [
      new BoxGeometry(3.1, 0.08, CELLS + 0.35 - back + 0.25).translate(
        0,
        FLOOR - 0.04,
        (CELLS + 0.35 + back - 0.25) / 2,
      ),
    ],
    soft: [...post(back)],
  });

  const coil = kit.add(new Group());
  coil.add(windings(), kit.solid({ shade: [limb([0, 0, back - 0.1], [0, 0, front + 0.08], 0.032)] }, { edge: null }));
  const ring = kit.add(new Group());
  const { split, whole } = rings();
  ring.add(split, whole);
  const power = new Power(kit, post(front));
  kit.add(power);

  const grid = new Contours(-SIDE, SIDE, FLOOR, HIGHEST, 0.05);
  const lines = kit.strokes(9000, 'field', 1.6);
  const heads = kit.strokes(400, 'field', 1.8);
  let magnetic: Float64Array = new Float64Array();
  let drawnApart = -1;
  const pushes = [kit.arrow('push', 0.1), kit.arrow('push', 0.1)];
  const current = kit.dots(DOTS, 0.1, 'minus');
  // The coil never hides its own current.
  Object.assign(current.material, { depthTest: false, depthWrite: false });
  current.renderOrder = 5;
  const corners: Point[] = [
    [0, W, L],
    [0, W, -L],
    [0, -W, -L],
    [0, -W, L],
  ];
  // The magnets can be taken by hand.
  const handles = magnets.map(({ side }) =>
    kit.handle({
      at: new Vector3(side * OUTER, 0, L),
      reach: 0.45,
      track: { line: [1, 0, 0] },
      set: ({ x }) => ({ apart: (side * x - OUTER) / AWAY.magnets }),
    }),
  );
  let flow = 0;
  let last = 0;
  return {
    begin() {
      flow = last = 0;
    },
    draw(s, p, time) {
      const { apart } = s;
      for (const [i, { side, group, name }] of magnets.entries()) {
        group.position.x = side * apart * AWAY.magnets;
        name.set(side * (1.11 + apart * AWAY.magnets), 0, L + 0.02);
        handles[i]?.at.set(side * (OUTER + apart * AWAY.magnets), 0, L * 0.6);
      }
      ring.position.z = apart * AWAY.ring;
      power.position.z = apart * AWAY.brushes;
      coil.rotation.z = ring.rotation.z = s.angle;
      split.visible = p.swap > 0;
      whole.visible = !split.visible;

      // The field of the magnets, and of the two long sides of the coil.
      if (apart !== drawnApart) magnetic = magnetsAt(apart, grid);
      drawnApart = apart;
      const [sin, cos] = [Math.sin(s.angle), Math.cos(s.angle)];
      const amps = (COIL_SHOWN * COIL.wires * s.current) / UNIT;
      const wires = [
        { x: -W * sin, y: W * cos, amps },
        { x: W * sin, y: -W * cos, amps: -amps },
      ];
      grid.fill((x, y, at) => (magnetic[at] as number) * p.field + potential(wires, x, y, SOFT));
      lines.wipe();
      heads.wipe();
      grid.trace(STEP, (ax, ay, bx, by, line) => {
        lines.line(ax, ay, 0, bx, by, 0);
        // Every other line shows its direction where it passes the middle.
        if (line % 2 || ax > 0 === bx > 0) return;
        const long = Math.hypot(bx - ax, by - ay) || 1;
        const [u, v] = [((bx - ax) / long) * 0.09, ((by - ay) / long) * 0.09];
        for (const w of [-0.5, 0.5]) heads.line(ax + u, ay + v, 0, ax - u * 0.4 - v * w, ay - v * 0.4 + u * w, 0);
      });
      lines.done();
      heads.done();

      // The upper side at angle 0 is pushed up or down, and the lower side the other way.
      const [x, y] = [-W * sin, W * cos];
      const push = s.current * p.field * 0.75;
      pushes[0]?.set(x, y, 0, 0, push, 0, 1, 0.09);
      pushes[1]?.set(-x, -y, 0, 0, -push, 0, 1, 0.09);
      flow += s.current * Math.max(0, time - last) * 2.6;
      last = time;
      const around = 4 * W + 4 * L;
      for (let i = 0; i < DOTS; i++) {
        let d = ((((i / DOTS) * around + flow) % around) + around) % around;
        let at: Point = [0, W, L];
        for (const [n, from] of corners.entries()) {
          const to = corners[(n + 1) % 4] as Point;
          const long = Math.abs(to[1] - from[1]) + Math.abs(to[2] - from[2]);
          if (d <= long) {
            at = [0, from[1] + ((to[1] - from[1]) * d) / long, from[2] + ((to[2] - from[2]) * d) / long];
            break;
          }
          d -= long;
        }
        current.put(i, -sin * at[1], cos * at[1], at[2]);
      }
      current.show(p.volts && !apart ? DOTS : 0);
      power.show(p);
    },
  };
};
export default idea;
const copper = () => new MeshLambertMaterial({ vertexColors: true });
const COPPER_HEX = `#${COPPER.getHexString()}`;
const INK = '#4a545d';

/** The copper wire goes round seven times here. Its two ends lead to the ring. */
function windings(): Mesh {
  const loops = [
    [0, 0],
    ...Array.from({ length: 6 }, (_, i) => [
      0.048 * Math.cos((i * Math.PI) / 3 + 0.5),
      0.048 * Math.sin((i * Math.PI) / 3 + 0.5),
    ]),
  ].map(([off = 0, out = 0]) => loop(off, W + out, L + out));
  const ends = [1, -1].map((side) =>
    pipe(
      [
        [0, side * 0.3, L],
        [0, side * 0.13, L + 0.05],
        [0, side * 0.13, RING - 0.1],
      ],
      0.026,
      0.05,
      8,
    ),
  );
  return new Mesh(painted([[COPPER_HEX, [...loops, ...ends]]]), copper());
}
/** One turn of wire with round corners, in the plane x = `off`. */
const loop = (off: number, high: number, long: number): BufferGeometry =>
  pipe(
    [
      [off, high, 0],
      [off, high, -long],
      [off, -high, -long],
      [off, -high, long],
      [off, high, long],
      [off, high, 0],
    ],
    0.024,
    0.13,
    6,
  );

/** The ring that hands the current on: cut in two halves when it swaps the current, or two whole rings when it doesn't. */
function rings(): { split: Mesh; whole: Mesh } {
  const half = (turn: number, gap: number, long: number, z: number) =>
    new CylinderGeometry(0.17, 0.17, long, 24, 1, false, turn + gap, Math.PI - 2 * gap)
      .rotateX(Math.PI / 2)
      .translate(0, 0, z);
  const both = (gap: number, long: number, z: number) =>
    [half(Math.PI / 2, gap, long, z), half(-Math.PI / 2, gap, long, z)] as const;
  const core = new CylinderGeometry(0.1, 0.1, 0.27, 20).rotateX(Math.PI / 2).translate(0, 0, RING);
  const make = (shapes: readonly BufferGeometry[]) =>
    new Mesh(
      painted([
        [COPPER_HEX, shapes],
        ['#e8ecee', [core.clone()]],
      ]),
      copper(),
    );
  const rings = {
    split: make(both(0.2, 0.24, RING)),
    whole: make([...both(0, 0.1, RING - 0.07), ...both(0, 0.1, RING + 0.07)]),
  };
  core.dispose();
  return rings;
}

const CELL = { long: 0.42, r: 0.13, volts: 1.5, most: 6 };
/** Everything in front: the brushes on their springs, the wires, the battery, and the post that holds the axle. */
class Power extends Group {
  private readonly brushes: Mesh[];
  private readonly cells: InstancedMesh;
  private readonly wires = new Mesh<BufferGeometry, MeshLambertMaterial>();
  private shown = -1;

  constructor(kit: Kit, post: readonly BufferGeometry[]) {
    super();
    this.brushes = [1, -1].map((side) => {
      const spring: [number, number][] = [
        [side * 0.33, 0.05],
        [side * 0.36, 0.05],
        [side * 0.44, FLOOR],
        [side * 0.4, FLOOR],
      ];
      return new Mesh(
        painted([
          [INK, [new BoxGeometry(0.16, 0.11, 0.1).translate(side * 0.25, 0, 0)]],
          [COPPER_HEX, [plate(side > 0 ? spring : spring.reverse(), 0.09)]],
        ]),
        copper(),
      );
    });
    const { long, r, most } = CELL;
    const lying = (size: number, high: number, x: number) =>
      new CylinderGeometry(size, size, high, 24).rotateZ(-Math.PI / 2).translate(x, 0, 0);
    this.cells = new InstancedMesh(
      painted([
        [INK, [lying(r, long * 0.66, -long * 0.13)]],
        ['#c98f4f', [lying(r, long * 0.24, long * 0.32)]],
        ['#c3ccd1', [lying(0.045, long * 0.07, long * 0.465)]],
      ]),
      copper(),
      most,
    );
    this.cells.frustumCulled = false;
    this.wires.material = new MeshLambertMaterial({ color: INK });
    this.add(...this.brushes, this.cells, this.wires, kit.solid({ soft: [...post] }));
  }

  show({ volts, swap }: Readonly<LoopParams>): void {
    // Each whole ring has a brush of its own.
    for (const [i, brush] of this.brushes.entries()) brush.position.z = RING + (swap ? 0 : i ? 0.07 : -0.07);
    const count = Math.round(volts / CELL.volts);
    if (count === this.shown) return;
    this.shown = count;
    const n = Math.abs(count);
    this.cells.count = n;
    // Forward, the plus end leads to the brush on the left.
    const turn = new Matrix4().makeRotationY(count > 0 ? Math.PI : 0);
    for (let i = 0; i < n; i++)
      this.cells.setMatrixAt(i, turn.setPosition((i - (n - 1) / 2) * CELL.long, FLOOR + CELL.r, CELLS));
    this.cells.instanceMatrix.needsUpdate = true;
    const end = (n * CELL.long) / 2;
    const y = FLOOR + 0.03;
    this.wires.geometry.dispose();
    this.wires.geometry = painted([
      [
        '#ffffff',
        [1, -1].map((side) =>
          pipe(
            [
              [side * 0.42, y, RING],
              [side * (end + 0.2), y, RING + 0.24],
              [side * (end + 0.2), y, CELLS],
              ...(n ? [[side * end, FLOOR + CELL.r, CELLS] as Point] : []),
            ],
            0.026,
            0.12,
            8,
          ),
        ),
      ],
    ]);
  }
}
