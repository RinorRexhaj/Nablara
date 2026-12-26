import type { SceneMaker } from '@nablara/lab/kit';
import type { LandModel } from '@nablara/scene/land';
import { Arrows, type Point, ridges, scatter, soil } from '@nablara/scene/pieces';
import { STORM, type StormParams, type StormState } from '@nablara/sim/lightning';
import { airlinerSkin, fieldAround, skinCharges } from '@nablara/sim/skin';
import { Color, Group, type Mesh, PointLight } from 'three';
import { Country } from './country.ts';
import { SIDE } from './index.ts';
import { jet } from './jet.ts';

/** Twelve squares are one scene unit, which is 300 m. */
const CELL = 1 / 12;
const UNIT = STORM.cell / CELL;
const { wide: W, high: H } = STORM;
const X = (i: number) => ((i % W) - (W - 1) / 2) * CELL;
const Y = (i: number) => Math.floor(i / W) * CELL;
const TOP = (H - 1) * CELL;
/** How long an arrow is in the calm field, and how far apart they stand. */
const [LONG, STEP] = [0.34, 0.75];
/** The rows of arrows in front of the slice with the lightning, and behind it. */
const LAYERS = [-1.8, -0.9, 0.9];
/** How many soft lights make the glow along the stroke. */
const GLOW = 90;
/** Arrows close to the plane, seen from its middle, where its metal bends the field. */
const CLOSE: Point[] = [
  ...[-0.75, -0.4, -0.05, 0.3, 0.65].flatMap((x): Point[] => [
    [x, x < -0.7 ? 0.6 : 0.3, 0],
    [x, -0.3, 0],
  ]),
  [-1.05, 0.3, 0],
  [1, 0, 0],
  ...[-0.55, 0.55].flatMap((z): Point[] => [
    [-0.05, 0.22, z],
    [-0.05, -0.28, z],
  ]),
];

export const world =
  (land: LandModel | null): SceneMaker<StormParams, StormState> =>
  (kit) => {
    kit.daylight({
      sun: [-3, 4, 3],
      clear: 9,
      gone: 44,
      low: new Color('#b9c1c4'),
      high: new Color('#5c6871'),
      sunlight: 0xe8eef2,
      shine: 1.5,
      fill: 1.25,
      above: 0xd5dde2,
      below: 0x6f7566,
    });
    kit.add(
      ridges([
        { out: 52, high: 7, color: new Color('#9fabb0') },
        { out: 44, high: 4.6, color: new Color('#8c9c9b') },
      ]),
      soil(0, 7),
    );
    const country = kit.add(new Country(TOP, land));

    const plane = kit.add(new Group());
    const { skin, glass, dark } = jet();
    const body = kit.solid({ line: skin }, { edge: null });
    body.material.dispose();
    const finishes = [kit.finish('plastic'), kit.finish('metal')];
    plane.add(body, kit.solid({ ink: [...glass, ...dark] }, { edge: null }));

    const slice: { at: Point; cell: number }[] = [];
    const beside: Point[] = [];
    const cells = Math.round(STEP / CELL);
    for (let y = 5; y < H - 2; y += cells)
      for (let x = 7; x < W - 2; x += cells) {
        const cell = y * W + x;
        slice.push({ at: [X(cell), Y(cell), 0], cell });
        // Every other row stands half a step aside, so that they don't hide one another.
        for (const [n, z] of LAYERS.entries()) beside.push([X(cell) + (n % 2 ? 0 : STEP / 2), Y(cell), z]);
      }
    const field = kit.add(new Arrows(slice.length + beside.length + CLOSE.length, kit.color('field'), 0.72));
    const patches = airlinerSkin();
    const charges = skinCharges(patches);
    /** The calm field at each of these places, 1 far from the plane. */
    let calm: Point[] = [];
    let close: Point[] = [];
    let worked = '';

    const white = new Color('#ffffff');
    const branches = kit.strokes(1500, new Color('#e4e9ff'), 1.6, false);
    const halo = kit.dots(GLOW, 0.55, new Color('#b9c6ff'), { soft: true, opacity: 0.34 });
    const main = kit.curve(500, white, 4.5);
    const lamp = kit.add(new PointLight(0xd5dcff, 0, 14, 1));
    const point = (i: number): Point => [
      X(i) + (scatter(i, 7) - 0.5) * CELL * 0.8,
      Y(i) + (scatter(i, 8) - 0.5) * CELL * 0.6,
      (scatter(Math.floor(i / W / 4), 9) - 0.5) * 0.12,
    ];
    return {
      draw(s, p) {
        country.pass(s.flown / UNIT);
        country.lie(kit.view === SIDE);
        country.look(kit.camera);
        (body as Mesh).material = finishes[p.metal] ?? body.material;
        const [px, py] = [(Math.round(p.across) - (W - 1) / 2) * CELL, Math.round(p.up) * CELL];
        plane.position.set(px, py, 0);

        const now = `${px} ${p.metal}`;
        if (now !== worked) {
          worked = now;
          const near = (at: Point): Point => (p.metal ? fieldAround(at, patches, charges) : [0, 1, 0]);
          calm = beside.map(([x, y, z]) => near([x - px, y - py, z]));
          close = CLOSE.map(near);
        }
        field.wipe();
        const put = ([x, y, z]: Point, u: number, v: number, w: number, full = 1) => {
          const size = Math.hypot(u, v, w);
          field.put(x, y, z, u, v, w, LONG * full * Math.min(1.9, size));
        };
        for (const { at, cell } of slice) {
          // The arrows close to the plane stand here.
          if (Math.abs(at[0] - px) < 1.1 && Math.abs(at[1] - py) < 0.45) continue;
          const v = (n: number) => s.volts[n] ?? 0;
          // From plus to minus: the ground here is plus, and the cloud minus. 1 is the field without a plane.
          const half = (H - 1) / 2;
          put(at, (v(cell - 1) - v(cell + 1)) * half, (v(cell - W) - v(cell + W)) * half, 0);
        }
        // The stroke is worked out in the slice alone. While it is there, only the slice shows its field.
        if (s.time > 0.05) {
          for (const [i, at] of beside.entries()) put(at, ...(calm[i] as Point), s.time);
          for (const [i, [x, y, z]] of CLOSE.entries()) put([x + px, y + py, z], ...(close[i] as Point), 0.75 * s.time);
        }
        field.done();

        branches.wipe();
        for (let n = 1; n < s.tree.length; n++) branches.line(...point(s.tree[n] ?? 0), ...point(s.from[n] ?? 0));
        branches.done();
        const way = s.stage === 2 ? throughAll(s, p, point) : [];
        main.visible = halo.visible = way.length > 3;
        if (main.visible) {
          main.through(way);
          const far = way.length / 3 - 1;
          for (let i = 0; i < GLOW; i++) {
            const k = 3 * Math.round((i / (GLOW - 1)) * far);
            halo.put(i, way[k] ?? 0, way[k + 1] ?? 0, way[k + 2] ?? 0);
          }
          halo.show();
        }
        lamp.position.set(px, 2.6, 0.9);
        lamp.intensity = 26 * s.flash;
        country.glow(0.75 * s.flash + (s.stage === 1 ? 0.12 : 0), kit.camera.position.y < TOP);
      },
    };
  };

/** The way from the ground back to the cloud, which lights up when it is complete. */
function throughAll(s: StormState, p: Readonly<StormParams>, point: (i: number) => Point): number[] {
  const way: number[] = [];
  const parent = new Map<number, number>(s.tree.map((cell, n) => [cell, s.from[n] ?? cell]));
  let at = s.tree.at(-1) ?? 0;
  for (let i = 0; i < 480; i++) {
    way.push(...point(at));
    const next = parent.get(at);
    if (next === at) break;
    if (next !== undefined) at = next;
    else {
      // It left the metal here. It came in where the first branch touched the skin.
      const entry = s.tree.find(
        (cell) =>
          Math.abs((cell % W) - p.across) < 11 &&
          Math.abs(Math.floor(cell / W) - p.up) < 4 &&
          parent.has(cell) &&
          cell !== at,
      );
      if (entry === undefined || entry === at) break;
      at = entry;
    }
  }
  return way;
}
