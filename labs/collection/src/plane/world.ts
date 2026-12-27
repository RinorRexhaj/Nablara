import type { SceneMaker } from '@nablara/lab/kit';
import type { LandModel } from '@nablara/scene/land';
import { Arrows, type Point, ridges, scatter, soil } from '@nablara/scene/pieces';
import type { StormModel } from '@nablara/scene/sky';
import { STORM, type StormParams, type StormState } from '@nablara/sim/lightning';
import { AdditiveBlending, Color, Group, type Mesh, PointLight } from 'three';
import { Country } from './country.ts';
import { along, CELL, calm, EVEN, inSlice, REACH, rows, STEP, UNIT } from './field.ts';
import { SIDE, UP } from './index.ts';
import { jet } from './jet.ts';

const { wide: W, high: H } = STORM;
const X = (i: number) => ((i % W) - (W - 1) / 2) * CELL;
const Y = (i: number) => Math.floor(i / W) * CELL;
const TOP = (H - 1) * CELL;
/** How long an arrow is in the calm field, and at most. */
const [LONG, LONGEST] = [0.34, 0.65];
/** How many soft lights make the glow along the stroke. */
/** The soft light around the stroke is a row of dots, so wide and at most so many. They lie close enough to melt together. */
const GLOW = { wide: 1, most: 160, apart: 0.16 };

export const world =
  (land: LandModel | null, storm: StormModel | null): SceneMaker<StormParams, StormState> =>
  (kit) => {
    kit.daylight({
      // Low light comes in under the edge of the cloud. Everything else is in its shade.
      sun: [-4.6, 2.3, 3.6],
      clear: 8,
      gone: 46,
      low: new Color('#c6cbc8'),
      high: new Color('#4d5963'),
      exposure: 1,
      sunlight: 0xffe2b8,
      shine: 3,
      fill: 1.5,
      above: 0xaebdca,
      below: 0x74795f,
    });
    // Above it is the dark cloud, and all around it the bright gap below that.
    kit.surround([0.12, 1.25, 0.12, 1.25]);
    kit.add(
      ridges([
        { out: 52, high: 7, color: new Color('#bcc3c3') },
        { out: 44, high: 4.6, color: new Color('#aeb8b7') },
      ]),
      soil(0, 7, 120, 0x5c594f),
    );
    const country = kit.add(new Country(TOP, land, storm));

    const plane = kit.add(new Group());
    const { skin, glass, dark } = jet();
    const body = kit.solid({ line: skin }, { edge: null });
    body.material.dispose();
    const finishes = [kit.finish('plastic'), kit.finish('metal')];
    // The glass lies on the skin, so the skin's shadow is enough.
    const black = kit.solid({ ink: [...glass, ...dark] }, { edge: null });
    black.castShadow = false;
    plane.add(body, black);

    const lines = rows(UP * CELL);
    const field = kit.add(new Arrows(lines.length * Math.ceil((2 * REACH) / STEP), kit.color('field'), 0.72));
    // On film their blue would be nearly black.
    field.material.toneMapped = false;
    field.material.emissive.copy(kit.color('field')).multiplyScalar(0.12);
    const around = calm(lines, UP * CELL);

    const white = new Color('#ffffff');
    const branches = kit.strokes(1500, new Color('#e4e9ff'), 1.6, false);
    const halo = kit.dots(GLOW.most, GLOW.wide, new Color('#a3b4ff'), { soft: true, exact: true });
    halo.material.blending = AdditiveBlending;
    halo.material.fog = halo.material.toneMapped = false;
    // After the land, parts of which are drawn late, too.
    halo.renderOrder = 5;
    const main = kit.curve(500, white, 4.5);
    const lamp = kit.add(new PointLight(0xd5dcff, 0, 14, 1));
    const point = (i: number): Point => [
      X(i) + (scatter(i, 7) - 0.5) * CELL * 0.8,
      Y(i) + (scatter(i, 8) - 0.5) * CELL * 0.6,
      (scatter(Math.floor(i / W / 4), 9) - 0.5) * 0.12,
    ];
    return {
      draw(s, p, time) {
        country.pass(s.flown / UNIT);
        country.flow(time);
        country.look(kit.camera, kit.view === SIDE);
        (body as Mesh).material = finishes[p.metal] ?? body.material;
        const [px, py] = [(Math.round(p.across) - (W - 1) / 2) * CELL, Math.round(p.up) * CELL];
        plane.position.set(px, py, 0);

        field.wipe();
        for (const [n, { y, z, aside }] of lines.entries()) {
          // The stroke is worked out in the slice alone. While it is there, only the slice shows its field. From the side, the other
          // rows would lie right over it.
          if (z && (s.time < 0.02 || kit.view === SIDE)) continue;
          along(s.flown / UNIT, aside, (x, full) => {
            const [u, v, w] = p.metal ? around(n, x - px) : EVEN;
            const [a, b] = z ? [0, 0] : inSlice(s.volts, x, y);
            const [e, f, g] = [a + (u - a) * s.time, b + (v - b) * s.time, w * s.time];
            field.put(x, y, z, e, f, g, full * Math.min(LONGEST, LONG * Math.hypot(e, f, g)));
          });
        }
        field.done();

        branches.wipe();
        for (let n = 1; n < s.tree.length; n++) branches.line(...point(s.tree[n] ?? 0), ...point(s.from[n] ?? 0));
        if (s.tree.length)
          for (let n = 0; n < INSIDE; n++) branches.line(...point(inside(s, n)), ...point(inside(s, n + 1)));
        branches.done();
        const way = s.stage === 2 ? throughAll(s, p, point) : [];
        main.visible = halo.visible = way.length > 3;
        if (main.visible) {
          main.through(way);
          halo.show(strewn(way, (i, x, y, z) => halo.put(i, x, y, z)));
          halo.material.opacity = 0.035 + 0.085 * s.flash;
        }
        lamp.position.set(px, 2.6, 0.9);
        lamp.intensity = 26 * s.flash;
        country.glow(0.75 * s.flash + (s.stage === 1 ? 0.12 : 0));
      },
    };
  };

/** So many squares further up, the stroke goes on inside the cloud, or it would begin in the air where the cloud hangs less low. */
const INSIDE = 14;
const inside = (s: StormState, n: number) => (s.tree[0] ?? 0) + n * W;

/** Puts dots along a way, all equally far apart, and says how many there are. */
function strewn(way: readonly number[], put: (i: number, x: number, y: number, z: number) => void): number {
  const at = (k: number, axis: number) => way[3 * k + axis] ?? 0;
  const long = (k: number) => Math.hypot(...[0, 1, 2].map((axis) => at(k + 1, axis) - at(k, axis)));
  const pieces = way.length / 3 - 1;
  let whole = 0;
  for (let k = 0; k < pieces; k++) whole += long(k);
  const apart = Math.max(GLOW.apart, whole / (GLOW.most - 1));
  let [i, next, passed] = [0, 0, 0];
  for (let k = 0; k < pieces; k++) {
    const length = long(k);
    for (; next < passed + length && i < GLOW.most; next += apart) {
      const share = (next - passed) / length;
      const on = (axis: number) => at(k, axis) + share * (at(k + 1, axis) - at(k, axis));
      put(i++, on(0), on(1), on(2));
    }
    passed += length;
  }
  return i;
}

/** The way from the ground back to the cloud, which lights up when it is complete. */
function throughAll(s: StormState, p: Readonly<StormParams>, point: (i: number) => Point): number[] {
  const way: number[] = [];
  const parent = new Map<number, number>(s.tree.map((cell, n) => [cell, s.from[n] ?? cell]));
  let at = s.tree.at(-1) ?? 0;
  for (let i = 0; i < 480; i++) {
    way.push(...point(at));
    const next = parent.get(at);
    if (next === at) {
      for (let n = 1; n <= INSIDE; n++) way.push(...point(inside(s, n)));
      break;
    }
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
