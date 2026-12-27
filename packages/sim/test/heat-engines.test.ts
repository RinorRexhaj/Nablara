import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bestShare,
  COLD_ENOUGH,
  CYLINDERS,
  FREEZING,
  FridgeSolver,
  type FridgeState,
  HEAVY_WHEEL,
  leverAt,
  MotorSolver,
  type MotorState,
  OneFireSolver,
  type OneFireState,
  pistonAt,
  ROOM,
  SPARK_HEAT,
  SqueezeSolver,
  type SqueezeState,
} from '../src/solvers/heat-engines.ts';

const wait = (solver: { step(): void; dt: number }, seconds: number) => {
  for (let t = 0; t < seconds; t += solver.dt) solver.step();
};

test('squeezed without heat, a gas warms by the exact law, and cools back when it is let go', () => {
  const solver = new SqueezeSolver();
  solver.reset({ room: 0.4, open: 0 }, 1);
  wait(solver, 3);
  const { warm, pressure } = solver.read({} as SqueezeState);
  assert.ok(Math.abs(warm - ROOM * 2.5 ** 0.4) < 1e-6);
  assert.ok(Math.abs(pressure - 2.5 ** 1.4) < 1e-6);
  solver.setParams({ room: 1 });
  wait(solver, 3);
  assert.ok(Math.abs(solver.read({} as SqueezeState).warm - ROOM) < 1e-6);
});

test('squeezed, cooled and let go, it ends colder than the room, and no energy is lost', () => {
  const solver = new SqueezeSolver();
  solver.reset({ room: 0.3, open: 1 }, 1);
  wait(solver, 12);
  solver.setParams({ open: 0, room: 1 });
  wait(solver, 3);
  const { warm } = solver.read({} as SqueezeState);
  assert.ok(Math.abs(warm - ROOM * 0.3 ** 0.4) < 0.5, `${warm}`);
  assert.ok(Math.abs(solver.invariants().energy as number) < 1e-9);
});

test('a fridge only moves heat: all of it adds up to what came through the plug', () => {
  const solver = new FridgeSolver();
  solver.reset({ on: 1, door: 0 }, 1);
  const before = solver.invariants().heat as number;
  wait(solver, 300);
  const { hot, cold, carried, power } = solver.read({} as FridgeState);
  // Never better than the best that nature allows.
  assert.ok(power > 0 && carried / power < cold / (hot - cold));
  wait(solver, 3300);
  assert.ok(Math.abs((solver.invariants().heat as number) - before) < 1e-3);
  // Its thermostat keeps the inside cool, but never freezing.
  for (let i = 0; i < 7200; i++) {
    solver.step();
    const { inside } = solver.read({} as FridgeState);
    assert.ok(inside > COLD_ENOUGH[0] - 1.5 && inside < COLD_ENOUGH[1] + 0.5, `${inside - FREEZING}`);
  }
  const { kitchen } = solver.read({} as FridgeState);
  solver.setParams({ door: 1 });
  wait(solver, 3 * 3600);
  assert.ok(solver.read({} as FridgeState).kitchen > kitchen + 2);
});

test('the crank and its lever fit together', () => {
  for (const angle of [0.4, 1.3, 2.5]) {
    const slope = (pistonAt(angle + 1e-5) - pistonAt(angle - 1e-5)) / 2e-5;
    assert.ok(Math.abs(slope / leverAt(angle) - 1) < 1e-6);
  }
});

test('one fire at the top turns the best share of its heat into motion', () => {
  const run = (fires: number) => {
    const solver = new OneFireSolver();
    solver.reset({ squeeze: 8, fire: 0 }, 1);
    let state = solver.read({} as OneFireState);
    const goTo = (angle: number) => {
      for (let i = 0; i < 4000 && state.angle < angle; i++) {
        solver.step();
        state = solver.read(state);
      }
      assert.ok(state.angle >= angle, `stuck at ${state.angle}`);
    };
    goTo(2 * Math.PI);
    solver.setParams({ fire: fires });
    goTo(3 * Math.PI - 0.01);
    return 0.5 * HEAVY_WHEEL * state.turning ** 2;
  };
  const share = (run(1) - run(0)) / SPARK_HEAT;
  assert.ok(Math.abs(share / bestShare(8) - 1) < 0.06, `${share} instead of ${bestShare(8)}`);
});

test('a car engine runs, and squeezing more gets more out of the fuel', () => {
  const share = (squeeze: number) => {
    const solver = new MotorSolver();
    solver.reset({ gas: 0.7, squeeze, load: 60 }, 1);
    wait(solver, 3);
    const { done, burned, turning } = solver.read({} as MotorState);
    assert.ok(turning > 100 && turning < 700, `${turning}`);
    return done / burned;
  };
  assert.ok(share(10) > share(7) + 0.02, `${share(10)} ${share(7)}`);
  // The cold walls take 30 percent of the heat, and a little is lost with taking in and pushing out.
  assert.ok(share(10) < 0.7 * bestShare(10) && share(10) > 0.6 * bestShare(10), `${share(10)}`);
});

test('what a picture shows of the gas is what the engine works with', () => {
  const solver = new MotorSolver();
  const settings = { gas: 0.6, squeeze: 9, load: 60 };
  solver.reset(settings, 1);
  wait(solver, 1);
  for (let i = 0; i < 400; i++) {
    solver.step();
    const s = solver.read({} as MotorState);
    for (let n = 0; n < CYLINDERS; n++) {
      const gas = MotorSolver.gasAt(MotorSolver.phase(s.angle, n), settings);
      assert.equal(gas.stage, s.stage[n]);
      if (gas.stage === 1 || gas.stage === 2)
        assert.ok(Math.abs(gas.pressure / (s.pressure[n] as number) - 1) < 0.01, `${gas.pressure} ${s.pressure[n]}`);
    }
  }
});
