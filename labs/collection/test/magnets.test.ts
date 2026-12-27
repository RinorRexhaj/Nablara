import assert from 'node:assert/strict';
import test from 'node:test';
import { Contours } from '@nablara/scene/pieces';
import { magnetWires, potential } from '@nablara/sim/wires';
import turbine from '../src/generator/index.ts';
import { SlidingMagnets } from '../src/motor/magnets.ts';
import { model, run } from './play.ts';

test('the field of two sliding magnets is the one that all their currents give together', () => {
  const soft = 0.09;
  const arc = (r: number, from: number, to: number) =>
    Array.from({ length: 25 }, (_, i): [number, number] => {
      const turn = from + ((to - from) * i) / 24;
      return [r * Math.cos(turn), r * Math.sin(turn)];
    });
  const right = [...arc(1.24, -0.94, 0.94), ...arc(0.98, 0.94, -0.94)];
  const grid = new Contours(-3, 3, -1.42, 1.9, 0.05);
  const sliding = new SlidingMagnets(right, grid, 0.95, soft);
  const both = (away: number) => [
    ...magnetWires(
      right.map(([x, y]) => [x + away, y]),
      1,
    ),
    ...magnetWires(
      right.map(([x, y]) => [-x - away, -y]),
      1,
    ),
  ];
  const middle = potential(both(0), 0, 1e-3, soft) / 1e-3;
  // `moved` is how far a line may lie from its place, in scene units. 0.006 is about a pixel on a large screen, and only
  // right beside a magnet that moves. Standing still, together or apart, the field is exact.
  for (const [away, moved] of [
    [0, 1e-6],
    [0.012, 0.006],
    [0.4275, 0.006],
    [0.713, 0.006],
    [0.95, 1e-6],
  ] as const) {
    const wires = both(away);
    const all = sliding.at(away);
    const exact = (x: number, y: number) => potential(wires, x, y, soft) / middle;
    let worst = 0;
    for (let j = 0; j < grid.high; j++)
      for (let i = 0; i < grid.wide; i++) {
        const [x, y] = [grid.x(i), grid.y(j)];
        const steep =
          Math.hypot(exact(x + 1e-4, y) - exact(x - 1e-4, y), exact(x, y + 1e-4) - exact(x, y - 1e-4)) / 2e-4;
        // Where the field is almost nothing, no line passes.
        if (steep > 0.02) worst = Math.max(worst, Math.abs((all[j * grid.wide + i] as number) - exact(x, y)) / steep);
      }
    assert.ok(worst < moved, `${away}: ${worst}`);
  }
});

test('the turbine makes what its blades catch in an even wind. In gusts it lags behind, and the page names the two apart', () => {
  const { world } = turbine;
  const { formula, readouts = [] } = world;
  const caught = formula?.terms.power;
  assert.ok(caught);
  /** How far the two powers get from each other in 15 seconds, as a share, once the blades have caught up. */
  const apart = (gusts: number) => {
    const wheel = model(world);
    wheel.change({ gusts });
    run(wheel, 60);
    let most = 0;
    for (let i = 0; i < 30; i++) {
      run(wheel, 0.5);
      most = Math.max(most, Math.abs(caught.value(wheel.now, { ...world.start, gusts }, 0) / wheel.now.power - 1));
    }
    return most;
  };
  assert.ok(apart(0) < 0.005, `${apart(0)}`);
  assert.ok(apart(1) > 0.1, `${apart(1)}`);
  assert.equal(caught.word, 'power caught');
  assert.ok(readouts.some(({ label }) => label === 'Power made'));
});
