import assert from 'node:assert/strict';
import test from 'node:test';
import {
  JUMBO,
  liftShare,
  TakeoffSolver,
  type TakeoffState,
  WingFlow,
  WingSolver,
  type WingState,
} from '../src/solvers/wing.ts';

test('a flat, thin plate lifts by 2π sin(angle), the exact answer', () => {
  for (const angle of [0.05, 0.1, 0.2]) {
    const { lift } = new WingFlow({ angle, curve: 0, thick: 0 });
    assert.ok(Math.abs(lift / (2 * Math.PI * Math.sin(angle)) - 1) < 1e-12);
  }
});

test('the pressures on the skin add up to density × wind × circulation, straight up', () => {
  const flow = new WingFlow({ angle: 0.12, curve: 0.04, thick: 0.1 });
  const skin = flow.skin(4000);
  let [up, back] = [0, 0];
  for (let i = 1; i < skin.length; i++) {
    const [x0, y0, a] = skin[i - 1] as [number, number, number];
    const [x1, y1, b] = skin[i] as [number, number, number];
    const pressure = 0.5 * (1 - ((a + b) / 2) ** 2); // where the density and the wind are 1
    // Going from the back over the top, the outside is on the right.
    up += pressure * (x1 - x0);
    back += pressure * (y0 - y1);
  }
  assert.ok(Math.abs(up / flow.round - 1) < 0.01, `${up} instead of ${flow.round}`);
  assert.ok(Math.abs(back) < 0.01 * up, `${back}`);
});

test('smoke follows the lines of the flow', () => {
  const params = { angle: 0.15, curve: 0.04, speed: 20 };
  const solver = new WingSolver();
  solver.reset(params, 1);
  const flow = new WingFlow(params);
  const start = solver.read({} as WingState);
  const before = [0, 8, 15, 24].map((i) => flow.stream([start.zeta[i * 2] ?? 0, start.zeta[i * 2 + 1] ?? 0]));
  // Until the next row starts.
  for (let i = 0; i < 18; i++) solver.step();
  const { zeta, next } = solver.read({} as WingState);
  assert.ok(next > 0.2);
  for (const [n, i] of [0, 8, 15, 24].entries())
    assert.ok(Math.abs(flow.stream([zeta[i * 2] ?? 0, zeta[i * 2 + 1] ?? 0]) - (before[n] ?? 0)) < 1e-4);
});

test('air above the wing arrives first', () => {
  const flow = new WingFlow({ angle: 0.12, curve: 0.04 });
  // The line that splits at the nose has the number 0. These two start just above and just below it.
  const start = (stream: number) => {
    let [low, high] = [-0.9, 0.9];
    while (high - low > 1e-9) {
      const middle = (low + high) / 2;
      if (flow.stream(flow.circle([-1, middle])) < stream) low = middle;
      else high = middle;
    }
    return flow.circle([-1, low]);
  };
  const passes = (stream: number) => {
    let at = start(stream);
    let time = 0;
    while (flow.place(at)[0] < 0.7) {
      const [u, v] = flow.drift(at);
      at = [at[0] + u * 1e-3, at[1] + v * 1e-3];
      time += 1e-3;
    }
    return time;
  };
  const [above, below] = [passes(0.02), passes(-0.02)];
  assert.ok(above < below - 0.2, `${above} ${below}`);
});

test('an airliner leaves the ground when lift carries its weight', () => {
  const solver = new TakeoffSolver();
  solver.reset({ nose: 0.19, mass: 350e3 }, 1);
  let state = solver.read({} as TakeoffState);
  while (!state.height) {
    solver.step();
    state = solver.read(state);
    assert.ok(state.along < 5000);
  }
  // Its engines push up a little too.
  const needed = 350e3 * 9.81 - JUMBO.push * (1 - 0.0034 * state.speed) * Math.sin(0.19);
  const exact = Math.sqrt((2 * needed) / (1.225 * JUMBO.wing * liftShare(0.19)));
  assert.ok(Math.abs(state.speed / exact - 1) < 0.01, `${state.speed} instead of ${exact}`);
});
