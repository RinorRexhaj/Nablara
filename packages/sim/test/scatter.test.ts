import assert from 'node:assert/strict';
import test from 'node:test';
import { SPECTRUM, seen, sunlight } from '../src/colour.ts';
import { Dice } from '../src/random.ts';
import { gauss, shares } from '../src/solvers/scatter.ts';
import { airTakes, OZONE, ozoneTakes, SKY, SkySolver, type SkyState } from '../src/solvers/sky.ts';

const DEGREE = Math.PI / 180;
const sheet = (count: number, throws: number, takes: number, uneven = 0.5) => ({
  throws: Array.from({ length: count }, () => throws / count),
  takes: Array.from({ length: count }, () => takes / count),
  uneven,
});

test('no light is lost or made: what falls on a sheet of air leaves it again, and ozone only takes some away', () => {
  for (const thick of [0.02, 0.1, 0.36, 1.5, 6])
    for (const up of [0.03, 0.2, 0.5, 1]) {
      const all = shares(sheet(12, thick, 0), up);
      assert.ok(Math.abs(all[0] + all[1] + all[2] - 1) < 1e-9, `${thick} ${up}: ${all}`);
      const some = shares(sheet(12, thick, 0.05), up);
      assert.ok(some[0] + some[1] + some[2] < 1 && some[0] < all[0], `${some}`);
    }
});

test('a very thick sheet that throws light evenly sends back the exact share, by Chandrasekhar', () => {
  // His H solves 1 / H(a) = √(1 − w) + w/2 ∫ b H(b) / (a + b) db, and the share that comes back is 1 − H(a) √(1 − w).
  const [ways, w] = [gauss(40), 0.8];
  let h = ways.map(() => 1);
  const next = (a: number) =>
    1 /
    (Math.sqrt(1 - w) +
      (w / 2) * ways.reduce((sum, [b, weight], i) => sum + (weight * b * (h[i] as number)) / (a + b), 0));
  for (let round = 0; round < 200; round++) h = ways.map(([a]) => next(a));
  // Thin layers on top, where most of it happens.
  const edges = Array.from({ length: 41 }, (_, i) => 20 * (1 - i / 40) ** 3);
  const layers = edges.slice(1).map((edge, i) => (edges[i] as number) - edge);
  for (const up of [0.2, 0.5, 1]) {
    const [back] = shares({ throws: layers.map((t) => w * t), takes: layers.map((t) => (1 - w) * t), uneven: 0 }, up);
    const exact = 1 - next(up) * Math.sqrt(1 - w);
    assert.ok(Math.abs(back / exact - 1) < 0.01, `${up}: ${back} instead of ${exact}`);
  }
});

test('counting single packets of light gives the same shares', () => {
  const dice = new Dice(7);
  const [thick, sunUp, many] = [0.36, 0.5, 120_000];
  let [up, down] = [0, 0];
  for (let i = 0; i < many; i++) {
    let [deep, way, turns] = [0, -sunUp, 0];
    while (true) {
      deep -= -Math.log(1 - dice.next()) * way;
      if (deep < 0 || deep > thick) break;
      let turn = 0;
      do turn = dice.between(-1, 1);
      while (dice.next() * 2 > 1 + turn * turn);
      const round = Math.cos(dice.between(0, 2 * Math.PI));
      way = way * turn + Math.sqrt(Math.max(0, (1 - way * way) * (1 - turn * turn))) * round;
      turns++;
    }
    if (deep < 0) up++;
    else if (turns) down++;
  }
  const [wantUp, wantDown] = shares(sheet(12, thick, 0), sunUp);
  assert.ok(Math.abs(up / many - wantUp) < 0.005, `${up / many} ${wantUp}`);
  assert.ok(Math.abs(down / many - wantDown) < 0.005, `${down / many} ${wantDown}`);
});

const sky = (sun: number, air = 1, options = {}) => {
  const solver = new SkySolver(options);
  solver.reset({ sun: sun * DEGREE, air }, 1);
  return solver.read({} as SkyState);
};
const TOP = (SKY.rows - 1) * SKY.columns * 3;

test('ozone makes as much of the blue overhead as others have worked out', () => {
  // Lange and others, 2023: how much further the colour is from white with ozone than without, at the zenith.
  const white = seen(sunlight);
  const fromWhite = (sun: number, dobson: number) => {
    const { colour } = sky(sun, 1, { ozone: (OZONE * dobson) / 300 });
    const [r, g, b] = [0, 1, 2].map((n) => (colour[TOP + n] as number) * (white[n] as number)) as [
      number,
      number,
      number,
    ];
    const [x, y, z] = [
      0.4124 * r + 0.3576 * g + 0.1805 * b,
      0.2126 * r + 0.7152 * g + 0.0722 * b,
      0.0193 * r + 0.1192 * g + 0.9505 * b,
    ];
    return Math.hypot(x / (x + y + z) - 1 / 3, y / (x + y + z) - 1 / 3);
  };
  for (const [sun, dobson, share] of [
    [0, 100, 0.39],
    [0, 300, 0.66],
    [0, 500, 0.76],
    [80, 300, 0.03],
  ] as const) {
    const got = 1 - fromWhite(sun, 0) / fromWhite(sun, dobson);
    assert.ok(Math.abs(got - share) < 0.06, `sun at ${sun}°, ${dobson} units: ${got} instead of ${share}`);
  }
  // In all, ozone takes nearly 4% of orange light that comes straight down, and hardly any blue light.
  assert.ok(Math.abs(ozoneTakes(10) - 0.039) < 0.001 && ozoneTakes(2) < 0.002);
});

test('with a low sun the sky is blue overhead and warm only near the horizon', () => {
  for (const sun of [0, 3, 5, 10]) {
    const { colour } = sky(sun);
    const [r, g, b] = colour.slice(TOP, TOP + 3) as unknown as [number, number, number];
    assert.ok(b > 1.5 * g && b > 2.4 * r, `overhead at ${sun}°: ${r} ${g} ${b}`);
  }
  for (const sun of [0, 3]) {
    const [r, , b] = sky(sun).colour as unknown as [number, number, number];
    assert.ok(r > 2.5 * b, `horizon at ${sun}°: ${r} ${b}`);
  }
});

test('the sky never sends down more light than the sun sends in, whatever the air', () => {
  for (const air of [0, 1, 4])
    for (const sun of [0, 2, 10, 45, 90]) {
      const s = sky(sun, air);
      // The sum over all directions, each as it falls on level ground, in shares of the sunlight on a square that faces the sun.
      const down = [0, 0, 0];
      const height = (row: number) => ((row / (SKY.rows - 1)) ** 1.5 * Math.PI) / 2;
      for (let row = 0; row + 1 < SKY.rows; row++)
        for (let c = 0; c < SKY.columns; c++)
          for (const n of [0, 1, 2])
            for (const r of [row, row + 1])
              down[n] =
                (down[n] as number) +
                (((s.colour[(r * SKY.columns + c) * 3 + n] as number) / 2 / SKY.columns) *
                  (Math.sin(height(row + 1)) ** 2 - Math.sin(height(row)) ** 2)) /
                  4;
      // Near the horizon the round Earth lets light in from the side, so the air gets a little more than level ground would.
      const comes = Math.sin(sun * DEGREE) + 0.02;
      for (const n of [0, 1, 2])
        assert.ok(
          (down[n] as number) + (s.sun[n] as number) * Math.sin(sun * DEGREE) <= comes,
          `${air} ${sun}°: ${down}`,
        );
      if (air === 0) assert.equal(Math.max(...s.colour), 0);
    }
  // Red light finds thin air, so nearly all of it is thrown at most once. Blue light is thrown again and again.
  assert.ok(airTakes(SPECTRUM[0] as number) > 8 * airTakes(SPECTRUM.at(-1) as number));
});

test('after going back to an earlier moment, the sky is worked out anew', () => {
  const solver = new SkySolver();
  solver.reset({ sun: 1, air: 1 }, 1);
  const early = solver.snapshot();
  solver.setParams({ sun: 0.1 });
  const wanted = solver.read({} as SkyState);
  solver.restore(early);
  solver.setParams({ sun: 0.1 });
  assert.deepEqual(solver.read({} as SkyState), wanted);
});
