import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BURNS,
  FALLS_AT,
  form,
  glowOf,
  ShellSolver,
  type ShellState,
  ShowSolver,
  type ShowState,
  STARS,
  spread,
  UP,
} from '../src/solvers/burst.ts';
import {
  comesBack,
  gives,
  KINDS,
  LAYERS,
  leaves,
  PencilSolver,
  type PencilState,
  StackSolver,
  type StackState,
} from '../src/solvers/carbon.ts';
import {
  CELLS,
  FlakeSolver,
  type FlakeState,
  partOf,
  RingSolver,
  type RingState,
  SITES,
  shakesLoose,
} from '../src/solvers/ice.ts';
import {
  CellSolver,
  type CellState,
  ChargeSolver,
  type ChargeState,
  drift,
  HOLDS,
  volts,
} from '../src/solvers/lithium.ts';

test('layers tilt by the exact amount under a push, and jump just above the exact limit', () => {
  for (const kind of [0, 1]) {
    const run = (share: number) => {
      const solver = new StackSolver();
      solver.reset({ kind, push: share * gives(kind) }, 1);
      for (let i = 0; i < 150_000; i++) solver.step();
      return solver.read({} as StackState).moved;
    };
    const step = KINDS[kind]?.step ?? 1;
    const held = run(0.6);
    // Each layer carries the whole push, so each one moves equally far against the one below.
    for (let i = 1; i < LAYERS; i++) {
      const moved = (held[i] ?? 0) - (held[i - 1] ?? 0);
      assert.ok(Math.abs(moved / ((step * Math.asin(0.6)) / (2 * Math.PI)) - 1) < 1e-3, `${kind} ${i}: ${moved}`);
    }
    assert.ok(Math.max(...run(0.97)) < step * LAYERS * 0.25);
    assert.ok(Math.max(...run(1.06)) > step * 3);
  }
  assert.ok(gives(1) / gives(0) > 150);
});

test('a pencil: what the tip loses is on the paper, and each layer of atoms swallows 2.3% of the light', () => {
  assert.ok(Math.abs(1 - Math.sqrt(comesBack(1)) - 0.0229) < 1e-4);
  const run = (graphite: number, press: number) => {
    const solver = new PencilSolver();
    solver.reset({ graphite, press }, 1);
    let guard = 0;
    while (solver.read({} as PencilState).share < 1 && guard++ < 5000) solver.step();
    const s = solver.read({} as PencilState);
    const sum = s.layers.reduce((all, v) => all + Math.max(0, v), 0);
    assert.ok(Math.abs(sum / s.lost - 1) < 1e-9);
    return s;
  };
  const [soft, hard, light] = [run(0.9, 2.5), run(0.4, 2.5), run(0.68, 0.4)];
  assert.ok(soft.dark > 0.8 && hard.thick < 10 && hard.dark > 0.1 && light.dark < 0.4);
  assert.ok(Math.abs(soft.thick / hard.thick / (leaves(0.9) / leaves(0.4)) - 1) < 1e-6);
});

test('ice: molecules come and go one by one, and warmth makes straight edges', () => {
  const grow = (warm: number, moist: number, most: number) => {
    const solver = new RingSolver();
    solver.reset({ warm, moist }, 2);
    const s = {} as RingState;
    for (let i = 0; i < 60 * 150 && solver.read(s).now < most; i++) solver.step();
    assert.equal(s.now, 6 + s.came - s.left);
    assert.equal(
      s.ice.reduce((sum, v) => sum + v, 0),
      s.now,
    );
    return { solver, s };
  };
  const [cold, warm] = [grow(0, 0.5, 400), grow(0.75, 2, 400)];
  assert.ok(cold.s.now >= 400 && cold.s.rough > 1.45, `${cold.s.rough}`);
  assert.ok(warm.s.now >= 400 && warm.s.rough < 1.35, `${warm.s.rough}`);
  // Each bond more makes leaving rarer by the same factor, as Boltzmann's law says.
  assert.ok(Math.abs(shakesLoose(2, 0.5) ** 2 / (shakesLoose(1, 0.5) * shakesLoose(3, 0.5)) - 1) < 1e-9);
  for (const { near } of SITES) assert.ok(near.length <= 3);
});

test('a snowflake loses no water, has six equal arms, and its shape follows the weather', () => {
  const grow = (cold: number, moist: number, tip: number) => {
    const solver = new FlakeSolver();
    solver.reset({ cold, moist }, 1);
    const start = solver.water();
    const s = {} as FlakeState;
    for (let i = 0; i < 9000 && solver.read(s).tip < tip; i += 1) solver.step();
    assert.ok(Math.abs(solver.water() - start - s.came) < 1e-7, `${solver.water() - start - s.came}`);
    return s;
  };
  const [plate, star] = [grow(-10, 0.5, 40), grow(-15, 0.45, 70)];
  assert.ok(plate.full > 0.95, `${plate.full}`);
  assert.ok(star.full < 0.35, `${star.full}`);
  for (const [q, r] of [
    [7, -3],
    [20, 4],
    [CELLS, -10],
  ] as const) {
    // Turned by 60° five times, and seen in a mirror: always the same cell.
    let [a, b] = [q, r] as [number, number];
    for (let turn = 0; turn < 6; turn++) {
      [a, b] = [-b, a + b];
      assert.equal(partOf(a, b), partOf(q, r));
      assert.equal(partOf(b, a), partOf(q, r));
    }
  }
});

test('a battery: the energy of the lithium goes to the lamp and into heat, and charging needs more than it gives', () => {
  const solver = new CellSolver();
  solver.reset({ joined: 1, strong: 3 }, 1);
  const s = {} as CellState;
  while (solver.read(s).full > 0) solver.step();
  let exact = 0;
  for (let i = 0; i < 10_000; i++) exact += (volts((i + 0.5) / 10_000) * HOLDS) / 10_000;
  assert.ok(Math.abs((s.lamp + s.heat) / exact - 1) < 2e-3, `${s.lamp + s.heat} instead of ${exact}`);
  solver.setParams({ joined: 2 });
  for (let i = 0; i < 20_000 && solver.read(s).full < 0.999; i++) solver.step();
  assert.ok(s.charger > exact && s.charger < 1.15 * exact, `${s.charger / exact}`);
});

test('fast charging: the surface runs ahead by the exact amount, and no lithium is lost', () => {
  const solver = new ChargeSolver();
  solver.reset({ rate: 1, warm: 25 }, 1);
  const s = {} as ChargeState;
  while (solver.read(s).mean < 0.55) solver.step();
  // A ball with a steady flow through its surface: the surface stays ahead of the mean by j R / 5 D.
  const ahead = (1 / 3600) * (1e-5 ** 2 / (15 * drift(25)));
  assert.ok(Math.abs((s.surface - s.mean) / ahead - 1) < 0.03, `${s.surface - s.mean} instead of ${ahead}`);
  solver.setParams({ rate: 3, warm: 5 });
  for (let i = 0; i < 600; i++) solver.step();
  solver.read(s);
  assert.ok(s.metal > 0.05 && Math.abs(0.1 + s.sent - s.mean - s.metal) < 1e-9);
});

test('a burst in empty space stays a perfect form, and its middle flies on as if nothing had happened', () => {
  for (const kind of [0, 1, 2]) {
    const all = form(kind);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(all.reduce((sum, v) => sum + (v[k] ?? 0), 0)) < 1e-9);
    const solver = new ShellSolver();
    solver.reset({ fuse: 3, blow: 40, form: kind, air: 0 }, 1);
    const s = {} as ShellState;
    while (solver.read(s).time < 5) solver.step();
    const [x = 0, y = 0] = s.middle;
    assert.ok(Math.abs(x - 3 * s.time) < 1e-6 && Math.abs(y - (UP * s.time - 0.5 * 9.81 * s.time ** 2)) < 1e-6);
    if (kind === 0) {
      const size = all.reduce((sum, v) => sum + Math.hypot(...v), 0) / STARS;
      assert.ok(Math.abs(s.wide - 40 * (s.time - 3) * size) < 0.02 * s.wide, `${s.wide}`);
    }
  }
  // With air, a star falls no faster than its last speed.
  assert.ok(spread(20).down / 20 < FALLS_AT && (spread(20.1).down - spread(20).down) * 10 > 0.99 * FALLS_AT);
});

test('salts give their own colours, and too much heat washes blue out', () => {
  const [red, green, blue, yellow] = [glowOf(0, 2200), glowOf(1, 2300), glowOf(2, 2050), glowOf(3, 2200)];
  assert.ok(red.color[0] > 5 * red.color[1] && green.color[1] > 2 * green.color[0]);
  assert.ok(blue.color[2] > 1.5 * blue.color[0] && blue.pure > 0.6, `${blue.color} ${blue.pure}`);
  assert.ok(yellow.color[0] > yellow.color[1] && yellow.color[1] > 5 * yellow.color[2]);
  assert.ok(glowOf(2, 2700).pure < 0.4);
  const show = new ShowSolver();
  show.reset({ salt: 0, heat: 2200 }, 1);
  for (let i = 0; i < 600; i++) show.step();
  assert.ok(show.read({} as ShowState).fired >= 5 && BURNS > 2);
});
