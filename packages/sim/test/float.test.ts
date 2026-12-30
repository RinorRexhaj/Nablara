import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BlockSolver,
  type BlockState,
  floatsAt,
  SHIP,
  ShipSolver,
  type ShipState,
  SWELL,
  shipAt,
  swellAt,
  swellSlope,
} from '../src/solvers/float.ts';

const drop = (wide: number, load: number) => {
  const solver = new BlockSolver();
  solver.reset({ wide, load }, 1);
  for (let i = 0; i < 1000 * 15; i++) solver.step();
  return solver.read({} as BlockState);
};

test('a box floats just as deep as its own mass in water', () => {
  for (const [wide, load] of [
    [0.4, 0],
    [0.5, 10],
  ] as const) {
    const { deep, rests } = drop(wide, load);
    assert.equal(rests, 1);
    assert.ok(Math.abs(deep / floatsAt({ wide, load }) - 1) < 0.005, `${deep}`);
  }
});

test('a solid block sinks, and so does a box with too much in it', () => {
  assert.equal(drop(0.1, 0).rests, 2);
  assert.equal(drop(0.4, 12).rests, 2);
  assert.equal(drop(0.4, 4).rests, 1);
});

test('a ship rolls to and fro in the exact time, 2π k / √(g × steadiness)', () => {
  const params = { boxes: 16000, top: 0, aside: 0, waves: 0 };
  const { steady } = shipAt(params);
  const solver = new ShipSolver();
  solver.reset(params, 1);
  let state = solver.read({} as ShipState);
  const crossings: number[] = [];
  for (let i = 0; crossings.length < 3; i++) {
    const before = state.lean;
    solver.step();
    state = solver.read(state);
    if (before * state.lean < 0) crossings.push(i / 50);
  }
  const period = (crossings[2] ?? 0) - (crossings[0] ?? 0);
  const exact = (2 * Math.PI * 0.4 * SHIP.wide) / Math.sqrt(9.81 * steady);
  assert.ok(steady > 0 && Math.abs(period / exact - 1) < 0.02, `${period} instead of ${exact}`);
});

test('with all heavy boxes on top of a full load, it tips over by itself', () => {
  const run = (top: number) => {
    const solver = new ShipSolver();
    solver.reset({ boxes: 20000, top, aside: 0, waves: 0 }, 1);
    for (let i = 0; i < 50 * 400; i++) solver.step();
    return solver.read({} as ShipState);
  };
  assert.ok(shipAt({ boxes: 20000, top: 1, aside: 0, waves: 0 }).steady < 0);
  assert.ok(run(1).most > 0.15, `${run(1).most}`);
  assert.ok(run(0).most < 0.03);
});

test('the wave is as high as the setting says, and slopes under the ship just as the ship feels it', () => {
  for (let waves = 0; waves <= 8; waves++)
    for (let wave = 0; wave < 6.3; wave += 0.37) {
      const e = 0.01;
      const falls = (swellAt(-e, waves, wave) - swellAt(e, waves, wave)) / (2 * e);
      assert.ok(Math.abs(falls - swellSlope(waves, wave)) < 1e-6, `${waves} m`);
      const heights = Array.from({ length: 301 }, (_, x) => swellAt(x, waves, wave));
      assert.ok(Math.abs(Math.max(...heights) - Math.min(...heights) - waves) < 0.001);
    }
});

test('a wave of that length takes about that long from crest to crest in deep water', () => {
  assert.ok(Math.abs(Math.sqrt((2 * Math.PI * SWELL.long) / 9.81) / SWELL.time - 1) < 0.02);
});
