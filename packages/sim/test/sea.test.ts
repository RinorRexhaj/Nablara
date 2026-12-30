import assert from 'node:assert/strict';
import test from 'node:test';
import { commonest, energyBetween, exactEnergy, speedOf, waterAt, wavesOf } from '../src/solvers/sea.ts';

const G = 9.81;
const SEA = { wind: 6, fetch: 30_000, from: 5, to: 60, many: 20 };

test('the energy of the sea is the exact integral of its spectrum, and a sharp peak holds half as much again', () => {
  const top = commonest(6, 20_000);
  const all = (sharp: number) => energyBetween(top * 0.3, top * 60, 6, 20_000, 60_000, sharp);
  assert.ok(Math.abs(all(1) / exactEnergy(6, 20_000) - 1) < 1e-4, `${all(1)}`);
  // Waves of about half a metre: the mean of the highest third is four times the root of the energy.
  assert.ok(Math.abs(4 * Math.sqrt(all(3.3)) - 0.56) < 0.01, `${4 * Math.sqrt(all(3.3))}`);
});

test('each wave runs as fast as deep water lets it, and long ones run faster', () => {
  for (const { kx, ky, omega } of wavesOf(SEA, 3)) {
    const k = Math.hypot(kx, ky);
    assert.ok(Math.abs(omega ** 2 / (G * k) - 1) < 1e-12);
    assert.ok(Math.abs(omega / k - speedOf((2 * Math.PI) / k)) < 1e-9);
    assert.ok(ky < 0, 'with the wind');
  }
  assert.ok(speedOf(40) > speedOf(10));
});

test('together the waves have the energy of their piece of the spectrum', () => {
  const waves = wavesOf(SEA, 3);
  const [low, high] = [SEA.to, SEA.from].map((length) => Math.sqrt((2 * Math.PI * G) / length)) as [number, number];
  const wanted = energyBetween(low, high, SEA.wind, SEA.fetch, 20_000);
  const sum = waves.reduce((all, { size }) => all + size ** 2 / 2, 0);
  assert.ok(Math.abs(sum / wanted - 1) < 0.01, `${sum} and ${wanted}`);
  // And so has the water that they make, looked at in many places.
  let mean = 0;
  for (let i = 0; i < 40_000; i++)
    mean += waterAt(waves, (i * 7919) % 100_003, (i * 6101) % 99_991, i * 0.37)[0] ** 2 / 40_000;
  assert.ok(Math.abs(mean / sum - 1) < 0.05, `${mean} and ${sum}`);
});

test('the slope of the water is how its height changes from place to place', () => {
  const waves = wavesOf(SEA, 3);
  const [, sx, sy] = waterAt(waves, 12, -7, 3);
  const h = 1e-5;
  const at = (x: number, y: number) => waterAt(waves, x, y, 3)[0];
  assert.ok(Math.abs((at(12 + h, -7) - at(12 - h, -7)) / (2 * h) - sx) < 1e-6);
  assert.ok(Math.abs((at(12, -7 + h) - at(12, -7 - h)) / (2 * h) - sy) < 1e-6);
});
