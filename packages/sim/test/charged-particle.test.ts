import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIR_TOP,
  ChargedParticleSolver,
  EARTH_RADIUS,
  fieldAt,
  magneticAcceleration,
  makeParticleState,
  middleOfTurn,
  orbitRadius,
  type ParticleParams,
  START_RADIUS,
} from '../src/solvers/charged-particle.ts';

const chamber = (change: Partial<ParticleParams> = {}): ParticleParams => ({
  field: 1e-3,
  speed: 1e4,
  aim: 90,
  sign: 1,
  ...change,
});
const EARTH_SPEED = 5.6e7;

function launch(params: ParticleParams) {
  const solver = new ChargedParticleSolver('chamber');
  solver.reset(params);
  return solver;
}
function fly(aim: number, seconds: number, speed = EARTH_SPEED) {
  const solver = new ChargedParticleSolver('earth');
  const state = makeParticleState();
  solver.reset({ field: 0, speed, aim, sign: 1 });
  let north = 0;
  let south = 0;
  for (let i = 0; i * solver.dt < seconds && solver.read(state).status === 'flying'; i++) {
    solver.step();
    north = Math.max(north, state.position[1]);
    south = Math.min(south, state.position[1]);
  }
  return { solver, state, north, south };
}

test('the middle of the turn moves straight along the lines, however the particle turns round it', () => {
  const params = chamber({ aim: 65 });
  const solver = launch(params);
  const state = makeParticleState();
  let last = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < 600; i++) {
    solver.step();
    const { position, velocity } = solver.read(state);
    const [x, y, z] = middleOfTurn('chamber', params, position, velocity);
    assert.ok(Math.hypot(y, z) < 1e-3 * orbitRadius(params, params.field), 'it stays on the axis');
    assert.ok(x > last);
    last = x;
  }
  const still = middleOfTurn('chamber', chamber({ aim: 0 }), [0.2, 0, 0], [1e4, 0, 0]);
  assert.deepEqual(still, [0.2, 0, 0], 'without a turn it is the particle itself');

  // Around Earth: one turn takes about 57 ms here, and in it the middle hardly moves although the particle goes right round.
  const around = new ChargedParticleSolver('earth');
  around.reset({ field: 0, speed: EARTH_SPEED, aim: 90, sign: 1 });
  let farthest = 0;
  for (let i = 0; i * around.dt < 0.057; i++) {
    around.step();
    const { position, velocity } = around.read(state);
    const middle = middleOfTurn('earth', { field: 0, sign: 1 }, position, velocity);
    farthest = Math.max(farthest, Math.abs(Math.hypot(...middle) / EARTH_RADIUS - (START_RADIUS - 0.08)));
  }
  assert.ok(farthest < 0.02, `${farthest} Earth radii`);
});

test('chamber: the orbit radius is within 0.1% of the exact answer at the slider corners', () => {
  const state = makeParticleState();
  for (const field of [5e-4, 2e-3])
    for (const speed of [5e3, 1.5e4])
      for (const aim of [1, 30, 65, 90])
        for (const sign of [1, -1] as const) {
          const params = chamber({ field, speed, aim, sign });
          const solver = launch(params);
          const exact = orbitRadius(params, field);
          let steps = 0;
          for (; steps < 4000 && solver.read(state).status === 'flying'; steps++) {
            solver.step();
            const [, y, z] = solver.read(state).position;
            assert.ok(Math.abs(Math.hypot(y, z) / exact - 1) < 1e-3);
          }
          assert.ok(steps > 500);
        }
});

test('chamber: opposite charges turn opposite ways', () => {
  const plus = launch(chamber({ sign: 1 }));
  const minus = launch(chamber({ sign: -1 }));
  for (let i = 0; i < 100; i++) {
    plus.step();
    minus.step();
  }
  const a = plus.read(makeParticleState());
  const b = minus.read(makeParticleState());
  assert.ok(Math.abs(a.velocity[1]) > 1);
  assert.ok(Math.abs(a.velocity[1] + b.velocity[1]) < 1e-6);
});

test('chamber: aiming along the field gives a straight line', () => {
  const solver = launch(chamber({ aim: 0 }));
  const state = makeParticleState();
  while (solver.read(state).status === 'flying') solver.step();
  assert.equal(state.status, 'left');
  assert.ok(Math.hypot(state.position[1], state.position[2]) < 1e-12);
});

test('chamber: the speed drifts by less than 1 part in 10^10 over 100,000 steps', () => {
  const solver = launch(chamber());
  const start = solver.invariants().speed;
  for (let i = 0; i < 100_000; i++) solver.step();
  assert.ok(Math.abs(solver.invariants().speed / start - 1) < 1e-10);
});

test('chamber: 200 points across the sliders stay finite and keep their speed', () => {
  let k = 7;
  const next = (min: number, max: number) => {
    k = (k * 16807) % 2147483647;
    return min + ((max - min) * k) / 2147483647;
  };
  for (let i = 0; i < 200; i++) {
    const params = chamber({
      field: next(5e-4, 2e-3),
      speed: next(5e3, 1.5e4),
      aim: next(0, 90),
      sign: i % 2 ? 1 : -1,
    });
    const solver = launch(params);
    for (let n = 0; n < 2000; n++) solver.step();
    const { position } = solver.read(makeParticleState());
    assert.ok(position.every(Number.isFinite), JSON.stringify(params));
    assert.ok(Math.abs(solver.invariants().speed / params.speed - 1) < 1e-10, JSON.stringify(params));
  }
});

test('the push matches the turn measured from the path, and is square to the motion', () => {
  for (const place of ['chamber', 'earth'] as const) {
    const solver = new ChargedParticleSolver(place);
    const params = { ...chamber({ aim: 50 }), speed: place === 'earth' ? EARTH_SPEED : 1e4 };
    solver.reset(params);
    for (let i = 0; i < 300; i++) solver.step();
    const before = solver.read(makeParticleState());
    const push = magneticAcceleration(place, params, before.position, before.velocity);
    solver.step();
    const after = solver.read(makeParticleState());
    const seen = after.velocity.map((v, i) => (v - (before.velocity[i] ?? 0)) / solver.dt);
    const miss = Math.hypot(...seen.map((a, i) => a - (push[i] ?? 0))) / Math.hypot(...push);
    assert.ok(miss < 0.05, `${place}: off by ${miss}`);
    const along = push.reduce((sum, a, i) => sum + a * (before.velocity[i] ?? 0), 0);
    assert.ok(Math.abs(along) / (Math.hypot(...push) * params.speed) < 1e-12, place);
  }
});

test('Earth: the field has the exact dipole strength at the equator and the poles', () => {
  const equator = fieldAt('earth', 0, EARTH_RADIUS, 0, 0, [0, 0, 0]);
  const pole = fieldAt('earth', 0, 0, EARTH_RADIUS, 0, [0, 0, 0]);
  assert.ok(equator[1] > 0, 'points north above the equator');
  assert.ok(pole[1] < 0, 'points down into the north pole');
  assert.ok(Math.abs(pole[1] / equator[1] + 2) < 1e-12, 'twice as strong at the pole');
});

test('Earth: the speed never changes, and a wide aim bounces between both hemispheres', () => {
  const { solver, state, north, south } = fly(45, 10);
  assert.equal(state.status, 'flying');
  assert.ok(Math.abs(solver.invariants().speed / EARTH_SPEED - 1) < 1e-10);
  assert.ok(Math.abs(north / -south - 1) < 0.05);
});

test('Earth: the aims that reach the air approach the exact answer as the spiral gets tighter', () => {
  const ratio = AIR_TOP / START_RADIUS;
  const exact = (Math.asin(Math.sqrt(ratio ** 3 / Math.sqrt(4 - 3 * ratio))) * 180) / Math.PI;
  const widest = (speed: number) => {
    let aim = 0;
    while (fly(aim + 0.5, (0.8 * EARTH_SPEED) / speed, speed).state.status === 'air') aim += 0.5;
    return aim;
  };
  const errors = [1, 0.5, 0.1].map((share) => Math.abs(widest(EARTH_SPEED * share) - exact)) as [
    number,
    number,
    number,
  ];
  assert.ok(errors[1] < errors[0] && errors[2] < errors[1] && errors[2] < 0.6, `off by ${errors} degrees`);
});
