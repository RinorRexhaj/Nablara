import type { SceneMaker } from '@nablara/lab/kit';
import { type Ahead, type NeighboursParams, NeighboursSolver, type Pair, STARS } from '@nablara/sim/galaxies';
import { Color, Group, OrthographicCamera, Vector3 } from 'three';
import { END } from './index.ts';

/** 100,000 light years, in the solver's unit. */
const SCALE = 30.66;
/** Distance of the Sun from the middle of our galaxy. */
const SUN = 8.2;
const NAMES = ['Our galaxy', 'Andromeda'];
/** Every how many steps of the solver we know a place ahead. */
const EACH = 3;
/** The most pieces that one path is drawn with. */
const PIECES = 300;
/** A new piece starts where the path has turned by this much, in radians. */
const BEND = 0.06;
/** How strong the lines are where a galaxy has been, and where it will go. */
const [BEHIND, AHEAD] = [0.16, 0.7];

type Spot = readonly [number, number, number];

/** Which places to draw a path through: many in the bends, few where it is straight. The first pass is always one. */
function corners(way: readonly number[], pass: number): number[] {
  const last = way.length / 3 - 1;
  const going = (i: number) => [0, 1, 2].map((k) => (way[3 * i + 3 + k] ?? 0) - (way[3 * i + k] ?? 0));
  const kept = [0];
  let from = going(0);
  for (let i = 1; i < last && kept.length < PIECES - 2; i++) {
    const to = going(i);
    const along = from.reduce((sum, v, k) => sum + v * (to[k] ?? 0), 0);
    if (i !== pass && along > Math.cos(BEND) * Math.hypot(...from) * Math.hypot(...to)) continue;
    kept.push(i);
    from = to;
  }
  return [...kept, last];
}

const world: SceneMaker<NeighboursParams, Pair> = (kit) => {
  kit.stars(500);
  const [cool, warm] = [new Color('#9cc4ff'), new Color('#ffcf9a')];
  const both = [
    kit.dots(STARS, 0.05, cool, { soft: true, opacity: 0.95 }),
    kit.dots(STARS, 0.05, warm, { soft: true, opacity: 0.95 }),
  ];
  const glows = [kit.shine(1, cool, 0.55), kit.shine(1, warm, 0.6)];
  const sun = kit.dots(1, 0.13, 'push');
  const names = NAMES.map((name) => kit.label(name, [0, 0, 0]));
  const bar = kit.moving(3, 'soft');
  const long = kit.label('100,000 light years', [0, 0, 0]);
  // Where they will go, worked out at the start, and faintly where they have been. In the solver's units, so it zooms with the rest.
  const paths = kit.add(new Group());
  const line = (color: Color) => {
    const lines = kit.strokes(PIECES, color, 2, false, true);
    paths.add(lines);
    return lines;
  };
  const ways = [cool, warm].map((color) => line(color));
  const pass = kit.moving(1, 'soft');
  const meeting = kit.label('First pass', [0, 0, 0]);
  const [middle, up, seen, spot] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  let ahead: Ahead;
  let drawn: number[][] = [];
  /** The star that starts where the Sun is. */
  let ours = 0;
  return {
    begin(s, p) {
      ahead = NeighboursSolver.ahead(p, s, END, EACH);
      drawn = ahead.ways.map((way) => corners(way, ahead.pass));
      let best = Number.POSITIVE_INFINITY;
      for (let i = 0; i < STARS; i++) {
        const off = Math.abs(Math.hypot(...[0, 1, 2].map((k) => (s.stars[i * 6 + k] ?? 0) - (s.cores[k] ?? 0))) - SUN);
        if (off < best) [best, ours] = [off, i];
      }
    },
    draw(s, _, time) {
      // The picture zooms in as they come closer.
      const zoom = 2.25 / (0.55 * s.apart + 58);
      const at = (list: ArrayLike<number>, i: number) =>
        [(list[i] ?? 0) * zoom, (list[i + 2] ?? 0) * zoom, -(list[i + 1] ?? 0) * zoom] as const;
      for (const [n, dots] of both.entries()) {
        for (let i = 0; i < STARS; i++) dots.put(i, ...at(s.stars, (n * STARS + i) * 6));
        dots.show();
        const [x, y, z] = at(s.cores, n * 6);
        const wide = (n ? 26 : 17) * zoom;
        glows[n]?.position.set(x, y, z);
        glows[n]?.scale.setScalar(Math.max(0.16, wide));
        names[n]?.set(x, y + (n ? 34 : 19) * zoom + 0.12, z);
      }
      // Without words, a name is gone from every side.
      const two = !NeighboursSolver.merged(s) && s.apart >= 25;
      for (const [n, at] of names.entries()) kit.names.rename(at, two ? (NAMES[n] ?? '') : '');
      paths.scale.setScalar(zoom);
      const now = time / ahead.every;
      for (const [n, lines] of ways.entries()) {
        const way = ahead.ways[n] ?? [];
        const spots = drawn[n] ?? [];
        const place = (i: number) => [way[3 * i] ?? 0, way[3 * i + 2] ?? 0, -(way[3 * i + 1] ?? 0)] as const;
        // The bright part starts at the galaxy itself.
        const here = [s.cores[n * 6] ?? 0, s.cores[n * 6 + 2] ?? 0, -(s.cores[n * 6 + 1] ?? 0)] as const;
        lines.wipe();
        for (let i = 0; i + 1 < spots.length; i++) {
          const [from, to] = [spots[i] ?? 0, spots[i + 1] ?? 0];
          if (to <= now) lines.line(...place(from), ...place(to), BEHIND);
          else if (from >= now) lines.line(...place(from), ...place(to), AHEAD);
          else {
            lines.line(...place(from), ...here, BEHIND);
            lines.line(...here, ...place(to), AHEAD);
          }
        }
        lines.done();
      }
      // The two paths cross where they are at different times. So a line joins the places where both are at the first pass.
      const before = ahead.pass > now;
      pass.wipe();
      kit.names.rename(meeting, before ? 'First pass' : '');
      if (before) {
        const [a, b] = ahead.ways.map((way) => at(way, 3 * ahead.pass)) as [Spot, Spot];
        pass.line(...a, ...b);
        middle.set(a[0] + b[0], a[1] + b[1], a[2] + b[2]).divideScalar(2);
        // Its name stands below everything that the paths draw there, as seen on the screen.
        up.setFromMatrixColumn(kit.camera.matrixWorld, 1);
        seen.copy(middle).project(kit.camera);
        const unit = spot.copy(middle).add(up).project(kit.camera).y - seen.y;
        const right = spot.setFromMatrixColumn(kit.camera.matrixWorld, 0).add(middle);
        const beside = 45 * kit.pixel * Math.abs(right.project(kit.camera).x - seen.x);
        let low = seen.y;
        for (const [n, way] of ahead.ways.entries())
          for (const i of drawn[n] ?? []) {
            spot.set(...at(way, 3 * i)).project(kit.camera);
            if (Math.abs(spot.x - seen.x) < beside && spot.z < 1) low = Math.min(low, spot.y);
          }
        meeting.copy(middle).addScaledVector(up, (low - seen.y) / unit - 14 * kit.pixel);
      }
      pass.show();
      sun.put(0, ...at(s.stars, ours * 6));
      sun.show();
      // The scale stands below everything: lower down, or nearer when one looks from straight above.
      const flat = kit.camera instanceof OrthographicCamera;
      const [y, z, half] = [flat ? 0 : -1.42, flat ? 1.2 : 0, (SCALE * zoom) / 2];
      const [high, near] = flat ? [0, 0.04] : [0.04, 0];
      bar.wipe();
      bar.line(1.75 - half, y, z, 1.75 + half, y, z);
      for (const side of [-1, 1]) {
        const x = 1.75 + side * half;
        bar.line(x, y - high, z + near, x, y + high, z - near);
      }
      bar.show();
      long.set(1.75, y + (flat ? 0 : 0.13), z - (flat ? 0.13 : 0));
    },
  };
};
export default world;
