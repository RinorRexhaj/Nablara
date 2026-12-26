import assert from 'node:assert/strict';
import test from 'node:test';
import { gives } from '@nablara/sim/carbon';
import diamond from '../src/diamond/index.ts';
import gas, { FULL_FLOW } from '../src/gas/index.ts';

test('gas: the heat that crosses the flask’s gap at the start is what the lab calls 100%', () => {
  const { world } = gas;
  const solver = world.solver();
  solver.reset({ ...world.start }, 1);
  const steps = Math.round(1.2e-9 / solver.dt);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < steps; i++) {
    solver.step();
    // The first part is for the gas to settle between its walls.
    if (i > steps / 4 && i % 50 === 0) {
      sum += (solver.read({} as never) as { flow: number }).flow;
      count++;
    }
  }
  assert.ok(Math.abs(sum / count / FULL_FLOW - 1) < 0.06, `${sum / count} W/m²`);
});

test('diamond: it stands as many times the push of graphite as the lab says', () => {
  const said = JSON.stringify(diamond.idea.goals).match(/about (\d+) times as much/)?.[1];
  assert.ok(
    Math.abs(gives(1) / gives(0) / Number(said) - 1) < 0.03,
    `${gives(1) / gives(0)}, and the lab says ${said}`,
  );
});
