import type { SceneMaker } from '@nablara/lab/kit';
import { farGalaxies } from '@nablara/scene/deep-sky';
import {
  type Ahead,
  ANDROMEDA,
  AXES,
  type NeighboursParams,
  NeighboursSolver,
  OURS,
  type Pair,
  STARS,
} from '@nablara/sim/galaxies';
import { Color, Group, OrthographicCamera, Vector3 } from 'three';
import { closer } from '../shared/closer.ts';
import { ABOVE, galaxiesIn, NAME, pictureOf, spanOf } from './framing.ts';
import galaxies, { END } from './index.ts';
import { GalaxyLight, MIDDLE } from './light.ts';

/** 100,000 light years, in the solver's unit. */
const SCALE = 30.66;
/** Distance of the Sun from the middle of our galaxy. */
const SUN = 8.2;
const NAMES = ['Our galaxy', 'Andromeda'];
/** What is written at the scale. */
const FAR = '100,000 light years';
/** Every how many steps of the solver we know a place ahead. */
const EACH = 3;
/** The most pieces that one path is drawn with. */
const PIECES = 300;
/** A new piece starts where the path has turned by this much, in radians. */
const BEND = 0.06;
/** How strong the lines are where a galaxy has been, and where it will go. */
const [BEHIND, AHEAD] = [0.16, 0.7];

/** Where the camera looks at first, and how far from there it stands. */
const ZOOM = 1 / Math.tan((17 * Math.PI) / 180);
const START = 1.25 * ZOOM;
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
  const sky = farGalaxies();
  if (sky) kit.add(sky);
  else kit.stars(500);
  const [cool, warm] = [new Color('#9cc4ff'), new Color('#ffcf9a')];
  const both = [OURS, ANDROMEDA].map((galaxy, n) => kit.add(new GalaxyLight(galaxy, AXES[n] ?? [0, 0, 1], n)));
  // The round middle of each: old yellow stars, so close together that one can't tell them apart.
  const middles = [OURS, ANDROMEDA].map(({ disc }) =>
    [0.75, 0.24].map((wide, k) => {
      const glow = k ? 0.5 : 0.22;
      return { wide: wide * disc, shine: kit.shine(1, MIDDLE, glow), glow };
    }),
  );
  const sun = kit.dots(1, 0.09, 'push');
  const mark = sun.material.size;
  const names = NAMES.map((name) => kit.label(name, [0, 0, 0]));
  // On some systems the letters are wider.
  const half = Math.max(NAME, ...names.map((name) => kit.names.halfWidth(name)));
  const bar = kit.moving(3, 'soft');
  const long = kit.label(FAR, [0, 0, 0]);
  const longHalf = Math.max(70, kit.names.halfWidth(long) + 6);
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
  const [front, toEye] = [new Vector3(), new Vector3()];
  const lead = closer(kit);
  /** How many pixels a kiloparsec has at each galaxy. */
  const fine = [1, 1];
  /** The star that starts where the Sun is. */
  let ours = 0;
  return {
    begin(s, p) {
      for (const light of both) light.begin(s.stars, s.cores);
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
      const things = galaxiesIn(s);
      const { camera } = kit;
      const flat = camera instanceof OrthographicCamera;
      // Who turns the scene by hand has both in the picture too.
      const named = galaxies.world.views[kit.view];
      camera.updateMatrixWorld();
      const from = spot.setFromMatrixColumn(camera.matrixWorld, 2).toArray();
      const { zoom, look } = pictureOf(s, named && !flat ? { ...named, from } : named, kit.room, half);
      const at = (list: ArrayLike<number>, i: number) =>
        [(list[i] ?? 0) * zoom, (list[i + 2] ?? 0) * zoom, -(list[i + 1] ?? 0) * zoom] as const;
      if (sky) sky.visible = !flat;
      // Close by, a disc fills the picture. Once they go through each other, both do.
      const field = flat ? 1 : (camera.projectionMatrix.elements[5] ?? ZOOM) / ZOOM;
      const together = Math.min(1, Math.max(0, (90 - s.apart) / 45));
      const disc = (n: number) => (n ? ANDROMEDA.disc : OURS.disc + (ANDROMEDA.disc - OURS.disc) * together);
      const places = [at(s.cores, 0), at(s.cores, 6)];
      lead(look, places, kit.view === 1 ? 10 : START, (n) => 2.7 * zoom * field * disc(n));
      const torn = Math.min(1, Math.max(0, (75 - s.near) / 50));
      const last = ((ahead.ways[0]?.length ?? 3) / 3 - 1) * ahead.every;
      const aged = Math.min(1, Math.max(0, (time - last - 0.2) / 3));
      camera.updateMatrixWorld();
      const [across = 1, , , , , upright = 1] = camera.projectionMatrix.elements;
      // Close to each other, they share the picture.
      const screen = ((kit.tall ** 2 * upright) / across) * (1 - 0.4 * together);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      for (const [n, light] of both.entries()) {
        const [x, y, z] = at(s.cores, n * 6);
        light.position.set(x, y, z);
        light.scale.setScalar(zoom);
        // How many pixels a kiloparsec has there.
        spot.set(x, y, z);
        seen.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(zoom).add(spot).project(camera);
        const dots = (Math.abs(seen.y - spot.project(camera).y) * kit.tall) / 2;
        fine[n] = dots;
        // A flat disc seen from its edge: many more of its stars lie behind each other.
        seen.fromArray(AXES[n] ?? [0, 0, 1]);
        const facing = Math.abs(
          spot.set(seen.x, seen.z, -seen.y).normalize().dot(toEye.setFromMatrixColumn(camera.matrixWorld, 2)),
        );
        light.draw(s.stars, s.cores, time, torn, aged, dots, screen, facing);
        for (const { wide, shine, glow } of middles[n] ?? []) {
          // Two middles in one place would be twice as bright.
          shine.material.opacity = glow * (1 - 0.55 * together * Math.max(torn, aged)) * (0.7 + 0.3 * facing);
          shine.position.set(x, y, z);
          shine.scale.setScalar(wide * zoom * 2);
        }
        names[n]?.set(x, y, z).addScaledVector(up, ((things[n]?.radius ?? 0) + (ABOVE - 10) / dots) * zoom);
      }
      // Where one galaxy is seen before the other, the lower name makes room for the upper one.
      const [one, other] = names.map((name) => spot.copy(name).project(camera).toArray());
      if (one && other) {
        const across = (Math.abs(one[0] - other[0]) * kit.room.wide) / 2;
        const apart = ((one[1] - other[1]) * kit.tall) / 2;
        const push = Math.max(0, 18 - Math.abs(apart)) * Math.min(1, Math.max(0, (2 * half - across) / 20));
        const lower = apart < 0 ? 0 : 1;
        names[lower]?.addScaledVector(up, (-push / (fine[lower] ?? 1)) * zoom);
      }
      // Without words, a name is gone from every side.
      const two = !NeighboursSolver.merged(s) && spanOf(s) >= 25;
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
        // Once they are one, nobody needs the ways that led there.
        const old = BEHIND * (1 - aged);
        for (let i = 0; i + 1 < spots.length; i++) {
          const [from, to] = [spots[i] ?? 0, spots[i + 1] ?? 0];
          if (to <= now) lines.line(...place(from), ...place(to), old);
          else if (from >= now) lines.line(...place(from), ...place(to), AHEAD);
          else {
            lines.line(...place(from), ...here, old);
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
        // It also stays above the buttons.
        low = Math.max(low, (2 * (kit.room.bottom + 26)) / kit.tall - 1);
        meeting.copy(middle).addScaledVector(up, (low - seen.y) / unit - 14 * kit.pixel);
      }
      pass.show();
      sun.put(0, ...at(s.stars, ours * 6));
      // It is a mark, not a thing: the same few pixels at every zoom.
      sun.material.size = mark * Math.min(1, kit.distance / START);
      sun.show();
      // The scale stands beside the numbers where there is room, as on a phone, or else at the lower left above the buttons. It is as far away as the nearer galaxy. So it is true for that one.
      camera.getWorldDirection(front);
      const deep = [0, 6].map((i) =>
        spot
          .set(...at(s.cores, i))
          .sub(camera.position)
          .dot(front),
      );
      const away = flat ? 10 : Math.max(0.2, Math.min(...deep.filter((d) => d > 0), 30));
      // Half of what the picture shows at that distance, across and up, and how much of that a pixel is.
      const [wide, tall] = [across, upright].map((k) => (flat ? 1 : away) / k) as [number, number];
      const pixel = (2 * tall) / kit.tall;
      const [right, high] = [0, 1].map((k) => new Vector3().setFromMatrixColumn(camera.matrixWorld, k)) as [
        Vector3,
        Vector3,
      ];
      const begin = seen.copy(camera.position).addScaledVector(front, away);
      const { corner, bottom } = kit.room;
      const beside = corner > 2 * longHalf - 10;
      // In a low picture with no room beside the numbers, there is none at all: a galaxy could be anywhere else.
      const room = beside || kit.tall > 400;
      kit.names.rename(long, room ? FAR : '');
      const inset = Math.max(12 * pixel, longHalf * pixel - (SCALE * zoom) / 2);
      begin.addScaledVector(right, beside ? wide - inset - SCALE * zoom : inset - wide);
      begin.addScaledVector(high, beside ? tall - 32 * pixel : (bottom + 14) * pixel - tall);
      const end = spot.copy(begin).addScaledVector(right, SCALE * zoom);
      const tick = 4 * pixel;
      bar.wipe();
      if (room) bar.line(begin.x, begin.y, begin.z, end.x, end.y, end.z);
      for (const { x, y, z } of room ? [begin, end] : [])
        bar.line(
          x - high.x * tick,
          y - high.y * tick,
          z - high.z * tick,
          x + high.x * tick,
          y + high.y * tick,
          z + high.z * tick,
        );
      bar.show();
      long
        .copy(begin)
        .add(end)
        .multiplyScalar(0.5)
        .addScaledVector(high, 13 * pixel);
      // Close by, the line is longer than the free part. Its words stay beside the numbers.
      if (beside) long.addScaledVector(right, Math.max(0, inset + (SCALE * zoom) / 2 - longHalf * pixel));
    },
  };
};
export default world;
