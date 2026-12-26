import assert from 'node:assert/strict';
import test from 'node:test';
import { Dice } from '../src/random.ts';
import { AIR_MOLECULE, BOLTZMANN, bounceOff, GasSolver, type GasState } from '../src/solvers/gas.ts';

const SIDE = 21.5e-9;
const BOX = { size: [SIDE, SIDE, SIDE], count: 240, most: 400, group: 20, memory: 60e-12 } as const;
const START = { heat: 300, right: 0, room: 1, pumped: 0, share: 1 };
const state = () => ({}) as GasState;

/** The average push after the gas has settled. */
function push(params: Partial<typeof START>) {
  const solver = new GasSolver(BOX);
  solver.reset(START, 1);
  solver.setParams(params);
  for (let i = 0; i < 6000; i++) solver.step();
  let sum = 0;
  for (let i = 0; i < 12_000; i++) {
    solver.step();
    sum += solver.read(state()).pressure;
  }
  return { pressure: sum / 12_000, state: solver.read(state()) };
}

test('the counted push is the gas law’s, hot or cold, squeezed or pumped full', () => {
  for (const params of [{}, { heat: 600 }, { room: 0.5 }, { pumped: 4 }]) {
    const { heat, room, pumped } = { ...START, ...params };
    const law = ((BOX.count + pumped * BOX.group) * BOLTZMANN * heat) / (SIDE ** 3 * room);
    const { pressure } = push(params);
    assert.ok(Math.abs(pressure / law - 1) < 0.04, `${JSON.stringify(params)}: ${pressure} instead of ${law}`);
  }
});

test('the speeds follow Maxwell’s curve: the average is √(8kT/πm)', () => {
  const { going } = push({}).state;
  let sum = 0;
  for (let i = 0; i < 240; i++) sum += Math.hypot(...going.slice(i * 3, i * 3 + 3));
  const exact = Math.sqrt((8 * BOLTZMANN * 300) / (Math.PI * AIR_MOLECULE));
  assert.ok(Math.abs(sum / 240 / exact - 1) < 0.08, `${sum / 240} instead of ${exact}`);
});

test('so few molecules that they never meet carry heat as the exact answer says, and none carry none', () => {
  const [hot, cold] = [400, 200];
  const size = [20e-9, 100e-9, 100e-9] as const;
  const solver = new GasSolver({ size, count: 120, most: 120, group: 0, memory: 4e-9 });
  solver.reset({ ...START, heat: hot, right: cold }, 1);
  for (let i = 0; i < 80_000; i++) solver.step();
  // As many go right as go left. Those from the hot wall are faster, so there are fewer of them at any moment.
  const perVolume = 120 / (size[0] * size[1] * size[2]);
  const crossing =
    (perVolume * Math.sqrt((2 * BOLTZMANN) / (Math.PI * AIR_MOLECULE))) / (1 / hot ** 0.5 + 1 / cold ** 0.5);
  const exact = crossing * 2 * BOLTZMANN * (hot - cold);
  const { flow } = solver.read(state());
  assert.ok(Math.abs(flow / exact - 1) < 0.06, `${flow} instead of ${exact}`);
  solver.reset({ ...START, heat: hot, right: cold, share: 0 }, 1);
  for (let i = 0; i < 100; i++) solver.step();
  assert.equal(solver.read(state()).flow, 0);
});

test('molecules that meet keep their energy and their momentum', () => {
  const dice = new Dice(3);
  const at = Float64Array.from({ length: 300 }, () => dice.between(-1, 1));
  const going = Float64Array.from({ length: 300 }, () => dice.normal());
  const total = () => {
    const sums = [0, 0, 0, 0];
    for (const [i, v] of going.entries()) {
      sums[i % 3] = (sums[i % 3] as number) + v;
      sums[3] = (sums[3] as number) + v * v;
    }
    return sums;
  };
  const before = [...going];
  const sums = total();
  bounceOff(at, going, 100, 0.4);
  assert.ok(going.some((v, i) => v !== before[i]));
  for (const [i, sum] of total().entries()) assert.ok(Math.abs(sum - (sums[i] as number)) < 1e-9);
});
