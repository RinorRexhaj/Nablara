import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARROW, HALF, HOUSING } from '../src/gyroscope/wheels.ts';

/** A number at the top of the script that builds the station, m. */
const script = readFileSync(new URL('../../../assets/station/build_station.py', import.meta.url), 'utf8');
const inScript = (name: string): number => {
  const line = script.split('\n').find((line) => line.startsWith('HIGH, APART')) ?? '';
  const [names = [], values = []] = line.split('=').map((side) => side.split(',').map((word) => word.trim()));
  return Number(values[names.indexOf(name)]);
};

test('the page puts the wheels where the station has its bearings', () => {
  const { high, apart, wheel, ring, floor, deep } = HOUSING;
  for (const [name, here] of Object.entries({
    HIGH: high,
    APART: apart,
    WHEEL: wheel,
    RING: ring,
    FLOOR: floor,
    DEEP: deep,
  }))
    assert.ok(Math.abs(inScript(name) / 20 - here) < 1e-9, `${name}: ${inScript(name)} m and ${here}`);
  assert.match(script, /HALF = 2 \* APART \+ 2\n/);
  assert.ok(Math.abs((2 * inScript('APART') + 2) / 20 - HALF) < 1e-9);
});

test('no arrow of a wheel runs into the housing or the next wheel, however far the wheels are tipped', () => {
  const { high, apart, ring, floor } = HOUSING;
  const reach = ARROW.from + ARROW.long;
  assert.ok(1.5 * apart + reach < HALF - 0.02, 'the end walls');
  assert.ok(reach < apart - ring, 'the next frame');
  assert.ok(high - reach > floor + 0.005, 'the floor');
});
