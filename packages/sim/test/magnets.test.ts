import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BETZ,
  CAR,
  COIL,
  CRANK,
  CrankSolver,
  type CrankState,
  DriveSolver,
  type DriveState,
  groundField,
  LoopSolver,
  type LoopState,
  NeedleSolver,
  type NeedleState,
  swingTime,
  type TableParams,
  TableSolver,
  type TableState,
  TurbineSolver,
  type TurbineState,
  tableField,
} from '../src/solvers/magnets.ts';
import { magnetWires, potential } from '../src/solvers/wires.ts';

const EAST = Math.PI / 2;

const wait = (solver: { step(): void; dt: number }, seconds: number) => {
  for (let i = 0; i < seconds / solver.dt; i++) solver.step();
};

test('a needle swings as often as the exact law says, and keeps its energy', () => {
  const solver = new NeedleSolver<{ b: number; to: number }>(({ b, to }) => [b * Math.cos(to), b * Math.sin(to)], 0);
  solver.reset({ b: 40e-6, to: 0.05 }, 1);
  solver.setParams({ to: 0 });
  const before = solver.invariants().energy as number;
  let crossed = 0;
  let [first, last] = [0, 0];
  let state = solver.read({} as NeedleState);
  for (let i = 1; i < 40 / solver.dt; i++) {
    const old = state.angle;
    solver.step();
    state = solver.read(state);
    if (old < 0 && state.angle >= 0) {
      if (!crossed) first = i;
      crossed++;
      last = i;
    }
  }
  const period = ((last - first) * solver.dt) / (crossed - 1);
  assert.ok(Math.abs(period / swingTime(40e-6) - 1) < 1e-3, `${period} ${swingTime(40e-6)}`);
  assert.ok(Math.abs((solver.invariants().energy as number) - before) < 1e-2 * 1.75e-2);
});

test('the field over a round magnet dips with twice the tangent of the latitude', () => {
  for (const degrees of [-70, -20, 10, 45, 80]) {
    const latitude = (degrees * Math.PI) / 180;
    const [north, down] = groundField({ latitude, way: 1 });
    assert.ok(Math.abs(down / north - 2 * Math.tan(latitude)) < 1e-9);
  }
  // Twice as strong at the poles as at the equator.
  assert.ok(
    Math.abs(
      Math.hypot(...groundField({ latitude: Math.PI / 2, way: 1 })) /
        Math.hypot(...groundField({ latitude: 0, way: 1 })) -
        2,
    ) < 1e-9,
  );
});

test('a bar magnet is twice as strong off its end as off its side', () => {
  const side = tableField({ away: 0.2, around: EAST, turn: 0 })[0] - 20e-6;
  const end = tableField({ away: 0.2, around: EAST, turn: EAST })[1];
  assert.ok(Math.abs(end / -side - 2) < 1e-9);
  assert.ok(Math.abs(end - (2e-7 * 1) / 0.2 ** 3) < 1e-12);
});

test('on the table, every needle swings as a compass would at its place, and lies along the field in the end', () => {
  const spots = [
    [0.05, 0.02],
    [-0.3, 0.2],
    [0.12, -0.11],
  ] as const;
  const table = new TableSolver(spots);
  const far = { away: 0.3, around: EAST, turn: 0 };
  const near = { away: 0.15, around: 0.7, turn: 2 };
  table.reset(far, 1);
  table.setParams(near);
  const alone = [[0, 0] as const, ...spots].map(([east, north]) => {
    const solver = new NeedleSolver<TableParams>((p) => tableField(p, east, north));
    solver.reset(far, 1);
    solver.setParams(near);
    return solver;
  });
  const angles = () => {
    const { angle, angles } = table.read({} as TableState);
    return [angle, ...angles];
  };
  for (let i = 0; i < 480 * 2; i++) for (const solver of [table, ...alone]) solver.step();
  assert.deepEqual(
    angles(),
    alone.map((solver) => solver.read({} as NeedleState).angle),
  );
  wait(table, 14);
  for (const [i, [east, north]] of [[0, 0] as const, ...spots].entries()) {
    const [alongNorth, alongEast] = tableField(near, east, north);
    assert.ok(Math.cos((angles()[i] as number) - Math.atan2(alongEast, alongNorth)) > 1 - 1e-6);
  }
});

test('a motor without rubbing or load runs up to the speed whose own voltage balances the battery', () => {
  const solver = new LoopSolver();
  const settings = { volts: 6, field: 0.4, swap: 1, apart: 0 };
  solver.reset(settings, 1);
  wait(solver, 6);
  const { turning } = solver.read({} as LoopState);
  // ∫ |sin| (V − k |sin| ω) = rubbing: with k = N A B, 2V/π − k ω/2 = rub ω R / k.
  const k = COIL.wires * COIL.area * settings.field;
  const wanted = (2 * settings.volts) / Math.PI / (k / 2 + (COIL.rub * COIL.ohms) / k);
  assert.ok(Math.abs(turning / wanted - 1) < 0.03, `${turning} ${wanted}`);
});

test('without swapping the current, the coil only lines up with the magnets', () => {
  const solver = new LoopSolver();
  solver.reset({ volts: 6, field: 0.4, swap: 0, apart: 0 }, 1);
  wait(solver, 16);
  const { angle, turning } = solver.read({} as LoopState);
  assert.ok(Math.abs(angle) < 0.05 && Math.abs(turning) < 0.05, `${angle} ${turning}`);
});

test('taken apart, the motor has no current and only runs out', () => {
  const solver = new LoopSolver();
  solver.reset({ volts: 6, field: 0.4, swap: 1, apart: 0 }, 1);
  wait(solver, 3);
  const { turning } = solver.read({} as LoopState);
  solver.setParams({ apart: 0.05 });
  wait(solver, 1);
  const after = solver.read({} as LoopState);
  assert.ok(after.current === 0);
  assert.ok(Math.abs(after.turning / (turning * Math.exp(-COIL.rub / COIL.heavy)) - 1) < 1e-3);
});

test('a round magnet has the exact field: the same everywhere inside, and that of a line of dipoles outside', () => {
  const [radius, strength] = [0.02, 1e6];
  const round = Array.from({ length: 720 }, (_, i): [number, number] => {
    const turn = (i * 2 * Math.PI) / 720;
    return [radius * Math.cos(turn), radius * Math.sin(turn)];
  });
  const wires = magnetWires(round, strength);
  const field = (x: number, y: number) => {
    const d = 1e-5;
    return [
      (potential(wires, x, y + d) - potential(wires, x, y - d)) / (2 * d),
      -(potential(wires, x + d, y) - potential(wires, x - d, y)) / (2 * d),
    ] as [number, number];
  };
  const mu = 4e-7 * Math.PI;
  for (const [x, y] of [
    [0, 0],
    [0.01, 0.004],
    [-0.003, -0.012],
  ] as const) {
    const [along, across] = field(x, y);
    assert.ok(Math.abs(along / ((mu * strength) / 2) - 1) < 1e-3 && Math.abs(across) < 1e-3, `${along} ${across}`);
  }
  for (const [x, y] of [
    [0.05, 0],
    [0, 0.04],
    [0.03, -0.03],
  ] as const) {
    const r = Math.hypot(x, y);
    const size = ((mu * strength) / 2) * (radius / r) ** 2;
    const wanted = [(size * (x * x - y * y)) / r ** 2, (size * 2 * x * y) / r ** 2];
    const found = field(x, y);
    for (const i of [0, 1]) assert.ok(Math.abs((found[i] as number) - (wanted[i] as number)) < 2e-3 * size);
  }
});

test('a wire has the field of Ampère’s law outside, and one that grows evenly from its middle inside', () => {
  const wires = [{ x: 0, y: 0, amps: 50 }];
  const across = (x: number) => -(potential(wires, x + 1e-6, 0, 0.004) - potential(wires, x - 1e-6, 0, 0.004)) / 2e-6;
  assert.ok(Math.abs(across(0.01) / ((2e-7 * 50) / 0.01) - 1) < 1e-4);
  assert.ok(Math.abs(across(0.002) / ((2e-7 * 50 * 0.002) / 0.004 ** 2) - 1) < 1e-4);
});

test('an electric car wastes and wins back energy, and none gets lost on the way', () => {
  const solver = new DriveSolver();
  solver.reset({ pedal: 1 }, 1);
  let at100 = 0;
  while (solver.read({} as DriveState).speed < 100 / 3.6) {
    solver.step();
    at100 += solver.dt;
  }
  assert.ok(at100 > 4.5 && at100 < 8, `${at100}`);
  solver.setParams({ pedal: -0.6 });
  wait(solver, 14);
  const { used, back, speed } = solver.read({} as DriveState);
  assert.ok(speed < 0.2, `${speed}`);
  assert.ok(back > 0.5 * used && back < used);
  assert.ok(Math.abs((solver.invariants().energy as number) / used) < 1e-9);
  assert.ok(CAR.grip * CAR.most > 300);
});

test('a generator makes the exact voltage, and every joule in the lamp comes from the hand', () => {
  const solver = new CrankSolver();
  solver.reset({ speed: 2, wires: 400, lamp: 1 }, 1);
  wait(solver, 4);
  let top = 0;
  let mean = 0;
  const n = 1 / 2 / solver.dt;
  for (let i = 0; i < n; i++) {
    solver.step();
    const { volts, amps } = solver.read({} as CrankState);
    top = Math.max(top, volts);
    mean += amps ** 2 / n;
  }
  const peak = 400 * CRANK.field * CRANK.area * 4 * Math.PI;
  assert.ok(Math.abs(top / peak - 1) < 1e-3, `${top} ${peak}`);
  assert.ok(Math.abs(mean / (peak ** 2 / 2 / (CRANK.lamp + 400 * CRANK.wire) ** 2) - 1) < 2e-3);
  assert.ok(Math.abs(solver.invariants().energy as number) < 1e-9);
});

test('twice the wind gives eight times the power, and never more than nature allows', () => {
  const power = (wind: number) => {
    const solver = new TurbineSolver();
    solver.reset({ wind, blade: 50 }, 1);
    wait(solver, 400);
    const { power, share } = solver.read({} as TurbineState);
    assert.ok(
      share < BETZ && Math.abs(power / TurbineSolver.wind({ wind, blade: 50 }) - 0.45) < 0.005,
      `${power} ${share}`,
    );
    return power;
  };
  assert.ok(Math.abs(power(10) / power(5) - 8) < 0.1);
});
