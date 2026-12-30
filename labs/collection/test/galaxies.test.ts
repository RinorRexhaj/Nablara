import assert from 'node:assert/strict';
import test from 'node:test';
import type { View } from '@nablara/scene/viewpoint';
import { ANDROMEDA, LIGHT_YEARS, NeighboursSolver, OURS, type Pair, PassingSolver } from '@nablara/sim/galaxies';
import { OrthographicCamera, Vector3 } from 'three';
import { ABOVE, framingOfIdea, galaxiesIn, NAME, pictureOf, spanOf, U } from '../src/galaxies/framing.ts';
import galaxies, { END } from '../src/galaxies/index.ts';
import { camera } from './viewer.ts';

/** The pictures, and how much of them the boxes cover, as measured in the browser. The idea has one more number at the top. */
const ROOMS = {
  'a computer': { wide: 1020, tall: 755, top: 64, bottom: 52 },
  'a small computer': { wide: 880, tall: 575, top: 64, bottom: 52 },
  'an embed': { wide: 504, tall: 289, top: 50, bottom: 44 },
  'a small embed': { wide: 388, tall: 199, top: 50, bottom: 44 },
  'a phone, 375 × 667': { wide: 375, tall: 267, top: 50, bottom: 45 },
  'a phone, 360 × 740': { wide: 360, tall: 296, top: 50, bottom: 44 },
  'a phone, 428 × 746': { wide: 428, tall: 298, top: 50, bottom: 44 },
  'a phone on its side': { wide: 512, tall: 214, top: 50, bottom: 44 },
};
type Room = (typeof ROOMS)['a computer'];

/** What a galaxy and its name take up in the picture, in pixels from its upper left. Seen by the lab's camera, not by its framing. */
function seen(at: Vector3, radius: number, words: boolean, view: View, look: readonly number[], room: Room, back = 1) {
  const eye = camera(view, look, room.wide / room.tall);
  const target = new Vector3(...look);
  eye.position.sub(target).multiplyScalar(back).add(target);
  if (eye instanceof OrthographicCamera) eye.zoom = 1 / back;
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
  const screen = (point: Vector3) => {
    const { x, y } = point.project(eye);
    return [((x + 1) / 2) * room.wide, ((1 - y) / 2) * room.tall] as const;
  };
  const [x, y] = screen(at.clone());
  const up = new Vector3().setFromMatrixColumn(eye.matrixWorld, 1);
  const size = y - screen(at.clone().addScaledVector(up, radius))[1];
  const side = Math.max(size, words ? NAME : 0);
  return { left: x - side, right: x + side, top: y - size - (words ? ABOVE : 0), bottom: y + size };
}

function clear(box: ReturnType<typeof seen>, room: Room, what: string) {
  const { left, right, top, bottom } = box;
  const free = left >= 0 && right <= room.wide && top >= room.top && bottom <= room.tall - room.bottom;
  const words = `${what}: ${[left, right, top, bottom].map(Math.round).join(', ')}`;
  assert.ok(free, words);
}

const place = (s: Pair, n: number, scale: number) =>
  new Vector3(s.cores[6 * n], s.cores[6 * n + 2], -(s.cores[6 * n + 1] ?? 0)).multiplyScalar(scale);

for (const side of [0, 57, 100, 150])
  test(`at ${side} km/s sideways, both galaxies and their names are in the free part of the picture for the whole run`, () => {
    const solver = new NeighboursSolver();
    solver.reset({ side }, 1);
    const last = new Map<string, number>();
    let s = solver.read({} as Pair);
    while (s.time <= END) {
      for (const view of galaxies.world.views)
        for (const [name, room] of Object.entries(ROOMS)) {
          const { zoom, look } = pictureOf(s, view, room);
          const what = `${name}, ${view.name}, after ${s.time.toFixed(1)} billion years`;
          // Once they go through each other, they have no edge of their own any more. Then their middles count, and the names while they show.
          const one = s.apart < 90;
          const words = !NeighboursSolver.merged(s) && spanOf(s) >= 25;
          for (const [n, { disc }] of [OURS, ANDROMEDA].entries()) {
            const radius = one ? (galaxiesIn(s)[n]?.radius ?? 0) : disc;
            clear(seen(place(s, n, zoom), radius * zoom, words, view, look, room), room, `${what}, galaxy ${n}`);
          }
          // It never jumps to another size, not even when they fall into each other: this is a thirtieth of a second.
          const before = last.get(name + view.name) ?? zoom;
          assert.ok(Math.abs(Math.log(zoom / before)) < 0.15, `${what}: from ${before} to ${zoom}`);
          last.set(name + view.name, zoom);
        }
      for (let i = 0; i < 5; i++) solver.step();
      s = solver.read(s);
    }
  });

test('in the idea, both galaxies are in the free part of the picture until the end, with every setting', () => {
  for (const near of [30, 60, 120, 150])
    for (const mass of [0.1, 1, 2]) {
      const params = { ...galaxies.idea.start, near: (near * 1000) / LIGHT_YEARS, mass };
      const solver = galaxies.idea.solver();
      assert.ok(solver instanceof PassingSolver);
      solver.reset(params as never, 1);
      let s = solver.read({} as Pair);
      while (s.time <= 2) {
        for (const view of galaxies.idea.views)
          for (const [name, { top, ...rest }] of Object.entries(ROOMS)) {
            const room = { ...rest, top: top + 23 };
            const { back, look } = framingOfIdea(s, mass, view, room);
            for (const [n, radius] of [20, 20 * Math.sqrt(mass)].entries())
              clear(
                seen(place(s, n, 1 / U), radius / U, false, view, look, room, back),
                room,
                `${near}, ${mass}, ${name}, ${view.name}, ${s.time.toFixed(2)}, galaxy ${n}`,
              );
          }
        for (let i = 0; i < 10; i++) solver.step();
        s = solver.read(s);
      }
    }
});

test('a picture without a size, as before the page is laid out, gives no place that is not a number', () => {
  const solver = new NeighboursSolver();
  solver.reset({ side: 57 }, 1);
  const s = solver.read({} as Pair);
  for (const [wide, tall] of [
    [0, 0],
    [1, 1],
    [40, 700],
  ] as const)
    for (const top of [0, 50]) {
      const room = { wide, tall, top, bottom: top };
      const { zoom, look } = pictureOf(s, galaxies.world.views[0], room);
      const { back, look: other } = framingOfIdea(s, 1, galaxies.idea.views[0], room);
      const all = [zoom, back, ...look, ...other];
      assert.ok(all.every(Number.isFinite) && zoom > 0 && back > 0, `${wide} × ${tall}, ${top}: ${all}`);
    }
});
