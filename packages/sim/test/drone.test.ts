import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DRONE,
  DRONE_DRAG,
  DroneSolver,
  type DroneState,
  type FlightPlan,
  HANGS,
  StandSolver,
  type StandState,
} from '../src/solvers/drone.ts';

const stand = (fl: number, fr: number, bl: number, br: number) => {
  const solver = new StandSolver();
  solver.reset({ fl, fr, bl, br }, 1);
  for (let i = 0; i < 500 * 12; i++) solver.step();
  return solver.read({} as StandState);
};

test('on the stand it leans until its weight pulls back as hard as the propellers push', () => {
  const { forward, right, turning } = stand(2.5, 2.5, 3, 3);
  const exact = Math.asin((1 * DRONE.arm) / (DRONE.mass * 9.81 * HANGS));
  assert.ok(Math.abs(forward - exact) < 1e-3, `${forward} instead of ${exact}`);
  assert.ok(Math.abs(right) < 1e-9 && Math.abs(turning) < 1e-9);
});

test('more push on one diagonal turns it round and keeps it level', () => {
  const { forward, right, turning } = stand(3.5, 2.5, 2.5, 3.5);
  assert.ok(Math.abs(forward) < 1e-9 && Math.abs(right) < 1e-9);
  assert.ok(Math.abs(turning - (0.016 * 2) / 0.02) < 1e-3);
});

test('to hang still in the wind, it leans and pushes harder by exactly what the drag asks for', () => {
  const wind = 9;
  const drag = DRONE_DRAG * wind ** 2;
  const weight = DRONE.mass * 9.81;
  const solver = new DroneSolver(10);
  solver.reset({ power: Math.hypot(drag, weight) / weight, lean: Math.atan2(drag, weight), wind }, 1);
  for (let i = 0; i < 500 * 60; i++) solver.step();
  const { speed, rise } = solver.read({} as DroneState);
  assert.ok(Math.abs(speed) < 1e-3 && Math.abs(rise) < 1e-3, `${speed} ${rise}`);
});

/** A house as high and as wide as the one in the lab, and a drone that reaches out by 1 m. */
const HOUSE = { from: 17, to: 23, high: 4.5, reach: 1 };
const G = 9.81;
/** Flies for some seconds, and looks at every step. */
const fly = (plan: FlightPlan, seconds: number, look: (s: DroneState) => void = () => {}, from = 7) => {
  const solver = new DroneSolver(from, HOUSE);
  solver.reset(plan, 1);
  const s = {} as DroneState;
  for (let i = 0; i < 500 * seconds; i++) {
    solver.step();
    look(solver.read(s));
  }
  return { solver, s: solver.read(s) };
};

test('it sinks through still air as the exact answer says, until it lands on the ground', () => {
  const power = 0.8;
  const pull = (1 - power) * G;
  const last = Math.sqrt(((1 - power) * DRONE.mass * G) / DRONE_DRAG);
  /** How deep it has fallen after so many seconds, with drag that grows with the square of the speed. */
  const exact = (t: number) => (last ** 2 / pull) * Math.log(Math.cosh((pull * t) / last));
  const { s } = fly({ power, lean: 0, wind: 0 }, 2);
  assert.ok(Math.abs(7 - s.height - exact(2)) < 0.006, `${7 - s.height} instead of ${exact(2)}`);
  // It touches down in the step in which the exact answer reaches the ground.
  const touches = (last / pull) * Math.acosh(Math.exp((7 * pull) / last ** 2));
  let landed = 0;
  let steps = 0;
  fly({ power, lean: 0, wind: 0 }, 5, ({ on }) => {
    steps++;
    if (on && !landed) landed = steps / 500;
  });
  assert.ok(Math.abs(landed - touches) < 0.005, `${landed} s instead of ${touches} s`);
});

test('it is never inside the house, whatever it is told', () => {
  let [broke, landed] = [0, 0];
  for (const lean of [-30, -12, 0, 8, 14, 25, 30])
    for (const power of [0.8, 0.95, 1, 1.05, 1.3])
      for (const wind of [0, 6, 12]) {
        const plan = { power, lean: (lean * Math.PI) / 180, wind };
        const { s } = fly(plan, 14, (now) => {
          const { from, to, high, reach } = HOUSE;
          const beside = now.along <= from - reach || now.along >= to + reach;
          assert.ok(beside || now.height >= high, `${JSON.stringify(plan)}: ${now.along}, ${now.height}`);
        });
        broke += s.broken;
        landed += s.on && !s.broken && s.height > 0 ? 1 : 0;
      }
  assert.ok(broke > 3 && landed > 0, `${broke} hit a wall, and ${landed} stand on the roof`);
});

test('it lands on the roof, stands there level, and takes off again', () => {
  const solver = new DroneSolver(7, { ...HOUSE, from: -3, to: 3 });
  solver.reset({ power: 0.8, lean: 0.1, wind: 0 }, 1);
  const s = {} as DroneState;
  for (let i = 0; i < 500 * 4; i++) solver.step();
  solver.read(s);
  assert.deepEqual([s.on, s.broken, s.height, s.speed], [1, 0, HOUSE.high, 0]);
  assert.ok(Math.abs(s.lean) < 1e-9 && s.still === 0, 'standing on a roof is no standing still in the wind');
  solver.setParams({ power: 1.1, lean: 0 });
  for (let i = 0; i < 500; i++) solver.step();
  assert.ok(solver.read(s).height > HOUSE.high + 0.3 && !s.on);
});

test('blown back against the other wall, or down on the edge of the roof, it falls and stays down', () => {
  const behind = new DroneSolver(3, { ...HOUSE, from: -9, to: -3 });
  behind.reset({ power: 1, lean: 0, wind: 9 }, 1);
  const s = {} as DroneState;
  for (let i = 0; i < 500 * 6; i++) behind.step();
  assert.deepEqual([behind.read(s).broken, s.on, s.height], [1, 1, 0]);
  assert.ok(s.along >= -3 + HOUSE.reach);
  behind.setParams({ power: 1.3 });
  for (let i = 0; i < 500; i++) behind.step();
  assert.equal(behind.read(s).height, 0);

  const edge = new DroneSolver(6, { ...HOUSE, from: 0.5, to: 6 });
  edge.reset({ power: 0.8, lean: 0, wind: 0 }, 1);
  let last = 0;
  for (let i = 0; i < 500 * 6; i++) {
    edge.step();
    assert.ok(Math.abs(edge.read(s).along - last) < 0.01, 'it never jumps');
    last = s.along;
  }
  assert.deepEqual([s.broken, s.on, s.height], [1, 1, 0]);
});
