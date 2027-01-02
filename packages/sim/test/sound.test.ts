import assert from 'node:assert/strict';
import test from 'node:test';
import {
  arrivesAt,
  BREAKS,
  coneBehind,
  firstArrival,
  GLASS,
  GlassSolver,
  type GlassState,
  HIGH_SOUND,
  JetSolver,
  type JetState,
  jetArriving,
  PASS_FROM,
  PassSolver,
  type PassState,
  SIREN,
  SOUND,
  SourceSolver,
  type SourceState,
  SwingSolver,
  type SwingState,
  soundAge,
  sourceArriving,
  steadyGlass,
  steadySwing,
} from '../src/solvers/sound.ts';

const near = (a: number, b: number, share: number, what = '') =>
  assert.ok(Math.abs(a / b - 1) < share, `${what} ${a} instead of ${b}`);

test('a listener in front hears a higher note and one behind a lower one, exactly as Doppler says', () => {
  for (const share of [-0.5, 0, 0.3, 0.8]) {
    const behind = share < 0 ? 1 : 0;
    const solver = new SourceSolver(12, [
      [-14, 0],
      [14, 0],
    ]);
    solver.reset({ speed: share * SOUND, rate: 100 }, 1);
    // Time for the sound to get there, but not for the source itself.
    while (solver.read({} as SourceState).time < 0.078 + (Math.abs(share) < 0.7 ? 0.03 : 0)) solver.step();
    const { heard } = solver.read({} as SourceState);
    const fast = Math.abs(share);
    near(heard[behind] ?? 0, 100 / (1 + fast), 1e-3, `behind at ${share}`);
    near(heard[1 - behind] ?? 0, 100 / (1 - fast), 1e-3, `in front at ${share}`);
  }
});

test('faster than sound, no crest arrives before the source has passed', () => {
  const solver = new SourceSolver(15, [[0, -6]]);
  solver.reset({ speed: 2 * SOUND, rate: 100 }, 1);
  const state = {} as SourceState;
  while (solver.read(state).arrived[0] === 0) solver.step();
  // The edge of the cone lies this far behind the source.
  near(state.x, 6 * Math.sqrt(3), 0.15);
});

test('an ambulance: every crest that is sent is also heard', () => {
  const p = { speed: 40, away: 6 };
  const solver = new PassSolver();
  solver.reset(p, 1);
  let [heard, steps] = [0, 0];
  const state = {} as PassState;
  while (solver.read(state).x < 60) {
    heard += state.heard * solver.dt;
    solver.step();
    steps++;
  }
  // What was sent between the moments when the first and the last heard sound left.
  const sent = SIREN * (steps * solver.dt - soundAge(state.x, p.away, p.speed) + soundAge(PASS_FROM, p.away, p.speed));
  near(heard, sent, 1e-3);
  near(state.high, SIREN / (1 - 40 / SOUND), 0.01);
  near(state.low, SIREN / (1 + 40 / SOUND), 0.01);
  // Close to the road the note falls faster.
  const far = new PassSolver();
  far.reset({ speed: 40, away: 20 }, 1);
  while (far.read({} as PassState).x < 90) far.step();
  assert.ok(far.read({} as PassState).fell > 2.5 * state.fell && state.fell > 0);
});

test('the boom comes when the most crowded sound arrives, and none comes below the speed of sound', () => {
  for (const p of [
    { mach: 1.4, high: 12000 },
    { mach: 2, high: 17000 },
  ]) {
    // Look for the earliest of all sounds, sent from anywhere on the way.
    let first = Infinity;
    for (let x = -80000; x < 20000; x += 5) first = Math.min(first, arrivesAt(x, p));
    const solver = new JetSolver();
    solver.reset(p, 1);
    const state = {} as JetState;
    while (solver.read(state).boom < 0) solver.step();
    near(state.delay, first, 1e-4);
    near(coneBehind(p) / (p.mach * HIGH_SOUND), first, 1e-4);
  }
  const slow = new JetSolver();
  slow.reset({ mach: 0.9, high: 10000 }, 1);
  for (let i = 0; i < 30 * 400; i++) slow.step();
  assert.equal(slow.read({} as JetState).boom, -1);
});

test('a swing that is pushed for long swings as far as the exact answer says', () => {
  for (const beat of [0.6, 0.95, 1.3]) {
    const p = { beat, push: 0.1 };
    const solver = new SwingSolver();
    solver.reset(p, 1);
    for (let i = 0; i < 240 * 260; i++) solver.step();
    near(solver.read({} as SwingState).most, steadySwing(p), 0.03, `at ${beat}`);
  }
});

test('a glass swings only at its own note, and breaks only when it swings too far', () => {
  for (const note of [GLASS.note, GLASS.note - 2, GLASS.note + 12]) {
    const p = { note, loud: 100, tap: 0 };
    const solver = new GlassSolver();
    solver.reset(p, 1);
    for (let i = 0; i < 1920 * 4; i++) solver.step();
    near(solver.read({} as GlassState).moves, steadyGlass(p), 0.02, `at ${note}`);
  }
  const breaks = (note: number, loud: number) => {
    const solver = new GlassSolver();
    solver.reset({ note, loud, tap: 0 }, 1);
    for (let i = 0; i < 1920 * 3; i++) solver.step();
    return solver.read({} as GlassState).broken >= 0;
  };
  assert.ok(breaks(GLASS.note, 113) && !breaks(GLASS.note, 106) && !breaks(GLASS.note + 6, 126));
  assert.ok(BREAKS > 1e-4 && BREAKS < 1e-3, `${BREAKS} m`);
});

test('what an ear hears at each moment is what the crests say', () => {
  const ear = [0, -6.5] as const;
  for (const share of [0.3, 0.7, 1.4, 2]) {
    const p = { speed: share * SOUND, rate: 900 };
    const solver = new SourceSolver(14, [ear]);
    solver.reset(p, 1);
    const state = {} as SourceState;
    const first = firstArrival(p, 14, ear);
    while (solver.read(state).arrived[0] === 0) solver.step();
    // The first crest of all arrives when the formula says, to within the time between two crests.
    near(state.last[0] ?? 0, first, 0.015, `first at ${share}`);
    assert.equal(sourceArriving(first - 0.001, p, 14, ear).length, 0);
    // Some time later, so many crests arrive in a second as the notes say.
    const count = (until: number) => {
      while (solver.read(state).time < until) solver.step();
      return state.arrived[0] ?? 0;
    };
    const from = first + 0.01;
    const [a, b] = [count(from), count(from + 0.01)];
    const said = sourceArriving(from + 0.005, p, 14, ear).reduce((sum, { hz }) => sum + hz, 0);
    near((b - a) / 0.01, said, 0.15, `rate at ${share}`);
  }
});

test('a hum falls as the source passes, and never rises on the way', () => {
  const p = { speed: 0.5 * SOUND, rate: 130 };
  let last = Infinity;
  for (let t = firstArrival(p, 14, [0, -6.5]) + 1e-6; t < 0.3; t += 0.002) {
    const [one] = sourceArriving(t, p, 14, [0, -6.5]);
    assert.ok(one && one.hz <= last + 1e-9);
    last = one.hz;
  }
  assert.ok(last < p.rate);
});

test('the village hears a jet from when the cone arrives, or all along if it is slower than sound', () => {
  for (const p of [
    { mach: 1.4, high: 10000 },
    { mach: 3, high: 18000 },
  ]) {
    const at = coneBehind(p);
    assert.equal(jetArriving(at - 10, p).length, 0);
    assert.equal(jetArriving(at + 10, p).length, 2);
    // Each of the two left the jet when it says.
    for (const { far } of jetArriving(at + 5000, p)) {
      const sent = [-1, 1].map((side) => side * Math.sqrt(far ** 2 - p.high ** 2));
      assert.ok(sent.some((x) => Math.abs(arrivesAt(x, p) - (at + 5000) / (p.mach * HIGH_SOUND)) < 1e-6));
    }
  }
  assert.equal(jetArriving(-20000, { mach: 0.9, high: 10000 }).length, 1);
});
