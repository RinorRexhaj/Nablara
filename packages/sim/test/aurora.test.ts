import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seeded } from '../src/random.ts';
import {
  type Air,
  airAbove,
  airAt,
  CEILING,
  density,
  energyAt,
  energyAtHeight,
  energyLeft,
  FLOOR,
  fall,
  fate,
  follow,
  glowAt,
  noGlow,
  range,
  speedOf,
  spreadAt,
  stirs,
  stop,
  WAITS,
} from '../src/solvers/aurora.ts';

const sum = (values: Iterable<number>) => [...values].reduce((total, value) => total + value, 0);
/** The height, in km, of the middle of the kilometre with the most in it. */
const peak = (values: Float64Array) => FLOOR + values.indexOf(Math.max(...values)) + 0.5;
/** The lowest kilometre with a tenth of the most in it. */
const lowest = (values: Float64Array) => FLOOR + values.findIndex((value) => value > Math.max(...values) / 10);
/** The speed at which the spread of energies has this typical energy, keV. */
const speedFor = (typical: number) => {
  let [slow, fast] = [1e5, 2.9e8];
  for (let i = 0; i < 60; i++) {
    const middle = (slow + fast) / 2;
    if (spreadAt(middle) < typical) slow = middle;
    else fast = middle;
  }
  return slow;
};
const SPEEDS = Array.from({ length: 19 }, (_, i) => (10 + 5 * i) * 1e6);

test('aurora: the air takes all the energy that comes down, at every speed on the slider', () => {
  for (const speed of SPEEDS) {
    const { taken, below, nitrogen, green, red } = glowAt(speed);
    assert.ok(Math.abs(sum(taken) + below - 1) < 1e-9, `${speed} m/s: ${sum(taken) + below}`);
    for (const light of [taken, nitrogen, green, red]) assert.ok(light.every((value) => value >= 0));
  }
});

test('aurora: the air is that of the U.S. Standard Atmosphere', () => {
  // Height in km, kg/m³ and K, as published in its tables: https://www.pdas.com/bigtables.html
  const rows = [
    [60, 3.0968e-4, 247.021],
    [70, 8.2829e-5, 219.585],
    [80, 1.8458e-5, 198.639],
    [90, 3.44e-6, 186.867],
    [100, 5.6044e-7, 195.081],
    [110, 9.6734e-8, 240],
    [120, 2.2199e-8, 360],
    [150, 2.0752e-9, 634.392],
    [175, 6.3382e-10, 769.811],
    [200, 2.5407e-10, 854.559],
    [250, 6.0706e-11, 941.33],
    [300, 1.9159e-11, 976.008],
    [400, 2.8028e-12, 995.825],
  ] as const;
  for (const [height, published, temperature] of rows) {
    const air = airAt(height);
    assert.ok(Math.abs(density(air) / published - 1) < 0.045, `${height} km: ${density(air)} for ${published}`);
    assert.ok(Math.abs(air.temperature - temperature) < 8, `${height} km: ${air.temperature} K`);
  }
});

test('aurora: an electron stops where the air it has crossed is as much as its range, which is an exact height', () => {
  // Air that thins out evenly by e every 8 km. All the air above a height is then the density there times 8 km.
  const [thins, ground] = [8, 1.2e25];
  const even = (height: number): Air => ({
    nitrogen: ground * Math.exp(-height / thins),
    atoms: 0,
    oxygen: 0,
    temperature: 200,
  });
  const above = airAbove(even);
  const at = (height: number) => density(even(height)) * thins * 1000;
  for (const height of [70, 100, 130])
    assert.ok(Math.abs((above[height - FLOOR] as number) / at(height) - 1) < 0.002, `air above ${height} km`);
  for (const energy of [1, 5, 20])
    for (const slant of [1, 0.5, 0.2]) {
      const taken = new Float64Array(CEILING - FLOOR);
      assert.equal(stop(energy, slant, 1, taken, above), 0);
      const exact = thins * Math.log(at(0) / (range(energy) * slant));
      const last = FLOOR + taken.findIndex((value) => value > 0);
      assert.ok(exact >= last - 0.02 && exact <= last + 1.02, `${energy} keV at ${slant}: ${exact} km, not ${last}`);
    }
});

test('aurora: the range and the energy that is left are each other’s opposite', () => {
  for (const energy of [0.01, 0.05, 0.3, 1, 4.6, 12, 31, 150])
    assert.ok(Math.abs(energyLeft(range(energy)) / energy - 1) < 1e-3, `${energy} keV`);
  // A slow electron has half its mass times its speed squared, and a fast one has more.
  assert.ok(Math.abs(energyAt(1e6) / 0.0028428 - 1) < 1e-3);
  assert.ok(Math.abs(energyAt(1.5e8) - 79.1) < 0.2);
});

test('aurora: electrons get as deep as in the formula of Fang and others, to within 6 km', () => {
  // Their fit to a full calculation with electrons that are knocked aside, for one energy and every slant:
  // Geophysical Research Letters 37, L22106 (2010), equations 1, 4 and 5 and table 1.
  const fit = [
    [1.24616, 1.45903, -0.242269, 0.0595459],
    [2.23976, -4.22918e-7, 0.0136458, 0.00253332],
    [1.41754, 0.144597, 0.0170433, 6.39717e-4],
    [0.248775, -0.15089, 6.30894e-9, 0.00123707],
    [-0.465119, -0.105081, -0.0895701, 0.012245],
    [0.386019, 0.0017543, -7.4296e-4, 4.60881e-4],
    [-0.645454, 8.49555e-4, -0.0428581, -0.00299302],
    [0.94893, 0.197385, -0.0025066, -0.00206938],
  ];
  for (const energy of [0.5, 1, 2, 5, 10, 20, 30]) {
    const c = fit.map((row) => Math.exp(sum(row.map((value, i) => value * Math.log(energy) ** i))));
    const of = (i: number) => c[i] as number;
    const theirs = Float64Array.from({ length: CEILING - FLOOR }, (_, i) => {
      const air = airAt(FLOOR + i + 0.5);
      const mass = density(air) / (air.nitrogen + air.atoms + air.oxygen);
      // The height over which the air thins out by e, in metres.
      const thins = (1.380649e-23 * air.temperature) / (mass * 9.80665 * (6371 / (6371 + FLOOR + i)) ** 2);
      const y = (2 / energy) * ((density(air) * 0.1 * thins) / 6e-6) ** 0.7;
      const share =
        of(0) * y ** of(1) * Math.exp(-of(2) * y ** of(3)) + of(4) * y ** of(5) * Math.exp(-of(6) * y ** of(7));
      return share / thins;
    });
    const ours = new Float64Array(CEILING - FLOOR);
    for (let i = 0; i < 200; i++) stop(energy, Math.sqrt((i + 0.5) / 200), 1 / 200, ours);
    assert.ok(Math.abs(sum(theirs) * 1000 - 1) < 0.07, `their energy at ${energy} keV: ${sum(theirs) * 1000}`);
    assert.ok(Math.abs(peak(ours) - peak(theirs)) < 6, `${energy} keV: ${peak(ours)} km for ${peak(theirs)}`);
  }
});

test('aurora: an atom that waits shines as often as a count of its bumps says', () => {
  // Atoms are made at an even rate, and each second a share of them shines and a share is bumped, in tiny steps.
  for (const [height, wait, name] of [
    [95, 0.8, 'green'],
    [150, 0.8, 'green'],
    [220, 100, 'red'],
    [300, 100, 'red'],
  ] as const) {
    const air = airAt(height);
    const shines = fate(air)[name];
    const bumps = (1 / shines - 1) / wait;
    let [waiting, light] = [0, 0];
    const step = wait / 2000;
    for (let i = 0; i < 40_000; i++) {
      light = waiting / wait;
      waiting += step * (1 - light - bumps * waiting);
    }
    assert.ok(Math.abs(light - shines) < 1e-3, `${name} at ${height} km: ${light} for ${shines}`);
  }
  // Red is bumped away low down, and at half its brightness somewhere between 200 and 300 km.
  assert.ok(fate(airAt(110)).red < 0.001);
  assert.ok(fate(airAt(200)).red < 0.5 && fate(airAt(300)).red > 0.5);
});

test('aurora: the sky is as bright as it was measured from the ground', () => {
  // Steele and McEwen (1990), kR for every mW/m²: https://earthref.org/ERR/31865
  const light = (typical: number) => {
    const { nitrogen, green, red } = glowAt(speedFor(typical));
    return { blue: sum(nitrogen), green: sum(green), red: sum(red) };
  };
  // These two set how much light the energy makes, and so does red at 2 keV.
  assert.ok(Math.abs(light(1.8).green - 1.73) < 0.02, `${light(1.8).green}`);
  assert.ok(Math.abs(light(1.8).blue - 0.29) < 0.005, `${light(1.8).blue}`);
  // These are checks. Red against blue falls as 3.3 / E^2.1 "for a few keV", so over ten times from 1 to 4 keV.
  for (const typical of [1, 1.8, 2, 3.1, 4]) {
    const { red, blue } = light(typical);
    const measured = 3.3 * typical ** -2.1;
    assert.ok(Math.abs(red / blue / measured - 1) < 0.35, `${typical} keV: ${red / blue} for ${measured}`);
  }
  assert.ok(Math.abs(light(3.1).blue - 0.29) < 0.08);
});

test('aurora: faster electrons bring the lower edge down, from red through green to purple', () => {
  const all = SPEEDS.map((speed) => glowAt(speed));
  for (const [i, glow] of all.entries()) {
    const slower = all[i - 1];
    if (slower)
      assert.ok(lowest(glow.nitrogen) <= lowest(slower.nitrogen) && lowest(glow.green) <= lowest(slower.green));
  }
  const [slowest, fastest] = [all[0], all.at(-1)] as [(typeof all)[0], (typeof all)[0]];
  assert.ok(Math.max(...slowest.red) > 5 * Math.max(...slowest.green), 'slow electrons make it red');
  assert.ok(Math.max(...fastest.green) > 100 * Math.max(...fastest.red), 'fast ones hardly any red');
  // Green mostly from 110 to 130 km for ordinary lights, and hardly any below 95 km, where nitrogen still shines.
  const usual = glowAt(35e6);
  assert.ok(peak(usual.green) > 105 && peak(usual.green) < 130, `${peak(usual.green)} km`);
  const below = (light: Float64Array, height: number) => sum(light.slice(0, height - FLOOR)) / sum(light);
  assert.ok(below(usual.green, 95) < 0.02);
  assert.ok(below(fastest.nitrogen, 90) > 3 * below(fastest.green, 90));
});

test('aurora: after the rain begins, green is there at once and red builds up over minutes, by the exact law', () => {
  const steady = glowAt(speedFor(0.5));
  const after = (seconds: number, steps = 1) => {
    const sky = noGlow();
    for (let i = 0; i < steps; i++) follow(sky, steady, seconds / steps);
    return sky;
  };
  // One long step or many short ones: the same sky.
  const [once, often] = [after(60), after(60, 600)];
  for (const color of ['green', 'red'] as const)
    for (const [i, light] of once[color].entries()) assert.ok(Math.abs(light - (often[color][i] ?? 0)) <= 1e-9 * light);
  // At 300 km an atom waits as long as its two ways to end the wait allow: shining after 100 s, or a bump.
  const at = 300 - FLOOR;
  const wait = WAITS.red * fate(airAt(300.5)).red;
  assert.ok(wait > 50 && wait < 100);
  assert.ok(Math.abs((after(wait).red[at] ?? 0) / (steady.red[at] ?? 1) - (1 - Math.exp(-1))) < 1e-9);
  assert.ok(sum(after(4).green) > 0.85 * sum(steady.green), 'nearly all the green after four seconds');
  assert.ok(sum(after(4).red) < 0.2 * sum(steady.red), 'and hardly any red');
  assert.ok(sum(after(600).red) > 0.99 * sum(steady.red), 'all of it after ten minutes');
});

/** Light in kR for every mW/m², made by so many keV of electrons that shone so many times. */
const kilorayleighs = (times: number, energy: number) => (times / energy) * (6.2415e12 / 1e13);

test('aurora: electrons one by one, of every energy and slant, add up to exactly the glow of the sky', () => {
  const typical = 2;
  const whole = glowAt(speedFor(typical));
  const sky = noGlow();
  // The same energies and slants as in the solver, with the share of the energy that each of them brings.
  const energies = Array.from({ length: 44 }, (_, i) => 0.06 * 1.13 ** i);
  const shares = energies.map((x) => x ** 3 * Math.exp(-x));
  for (const [k, x] of energies.entries())
    for (let s = 0; s < 14; s++) {
      const made = stirs(x * typical, Math.sqrt((s + 0.5) / 14));
      const share = (shares[k] as number) / sum(shares) / 14;
      for (let i = 0; i < CEILING - FLOOR; i++) {
        const { green, red } = fate(airAt(FLOOR + i + 0.5));
        const add = (light: Float64Array, times: number) => {
          light[i] = (light[i] as number) + share * kilorayleighs(times, x * typical);
        };
        add(sky.nitrogen, made.nitrogen[i] as number);
        add(sky.green, (made.green[i] as number) * green);
        add(sky.red, (made.red[i] as number) * red);
      }
    }
  for (const color of ['nitrogen', 'green', 'red'] as const)
    for (const [i, light] of whole[color].entries())
      assert.ok(Math.abs((sky[color][i] as number) - light) <= 1e-9 * light, `${color} at ${FLOOR + i} km`);
});

test('aurora: many random electrons come close to that glow, in every colour and at every height', () => {
  for (const typical of [0.2, 2, 10]) {
    const speed = speedFor(typical);
    const whole = glowAt(speed);
    const random = seeded(7);
    let energy = 0;
    const counted = { purple: new Float64Array(CEILING - FLOOR), green: noGlow().green, red: noGlow().red };
    for (let n = 0; n < 6000; n++) {
      const one = fall(speed, random);
      energy += one.energy;
      for (const { height, shines, gas } of one.bumps) {
        assert.ok(height >= one.end - 1, 'nothing is hit below the place where it stops');
        assert.equal(gas === 'nitrogen', shines === 'purple');
        if (shines)
          counted[shines][Math.floor(height - FLOOR)] = (counted[shines][Math.floor(height - FLOOR)] ?? 0) + 1;
      }
    }
    assert.ok(Math.abs(energy / 6000 / (2 * typical) - 1) < 0.04, `${energy / 6000} keV each, not ${2 * typical}`);
    for (const [color, light] of [
      ['purple', whole.nitrogen],
      ['green', whole.green],
      ['red', whole.red],
    ] as const) {
      // In ten layers with a tenth of the light in each. Five times the spread of a count is hardly ever passed by chance.
      const total = sum(light);
      let [layer, times] = [0, 0];
      for (const [i, one] of light.entries()) {
        layer += one;
        times += counted[color][i] as number;
        if (layer < total / 10) continue;
        const expected = (layer * energy) / kilorayleighs(1, 1);
        const off = Math.abs(times - expected) / Math.sqrt(expected);
        // The energies differ from one electron to the next, which moves the count of a layer by some percent more.
        assert.ok(
          off < 5 + 0.05 * Math.sqrt(expected),
          `${color}, ${typical} keV, ${FLOOR + i} km: ${times} for ${expected}`,
        );
        [layer, times] = [0, 0];
      }
    }
  }
});

test('aurora: an electron has less and less energy on its way, and none where it stops', () => {
  const random = seeded(3);
  for (let n = 0; n < 40; n++) {
    const one = fall(4e7, random);
    let before = energyAtHeight(one, CEILING);
    assert.ok(Math.abs(before / one.energy - 1) < 1e-3, 'all of it is there before it meets any air');
    for (let height = CEILING; height > one.end; height -= 0.5) {
      const left = energyAtHeight(one, height);
      assert.ok(left <= before * (1 + 1e-9) && left >= 0, `${left} keV at ${height} km after ${before}`);
      before = left;
    }
    assert.ok(energyAtHeight(one, one.end + 0.01) < 0.35 * one.energy);
  }
  for (const speed of [1e6, 4e7, 1e8]) assert.ok(Math.abs(speedOf(energyAt(speed)) / speed - 1) < 1e-6);
});

test('aurora: the waits of single atoms are as long as in the sky', () => {
  const [random, waits] = [seeded(11), [] as number[]];
  for (let n = 0; n < 9000; n++)
    for (const { height, wait, gas } of fall(speedFor(0.3), random).bumps)
      if (gas === 'oxygen' && height > 298 && height < 302 && wait > 5) waits.push(wait - 5); // green's are far shorter
  const mean = sum(waits) / waits.length;
  const theirs = WAITS.red * fate(airAt(300)).red;
  assert.ok(waits.length > 100 && Math.abs(mean / theirs - 1) < 4 / Math.sqrt(waits.length), `${mean} s for ${theirs}`);
});
