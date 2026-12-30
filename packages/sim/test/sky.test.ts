import assert from 'node:assert/strict';
import test from 'node:test';
import * as moon from '../src/solvers/moon.ts';
import * as sun from '../src/solvers/sunpath.ts';
import * as tides from '../src/solvers/tides.ts';

const DEG = Math.PI / 180;
const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);

test('Earth sweeps equal areas in equal times, and the seasons begin on the right days', () => {
  const area = (day: number) => {
    const [a, b] = [sun.onItsWay(day), sun.onItsWay(day + 0.01)];
    return (b.angle - a.angle) * ((a.far + b.far) / 2) ** 2;
  };
  for (const day of [0, 60, 120, 200, 300, 364]) near(area(day), area(30), 1e-6, `day ${day}`);
  const when = (angle: number) => {
    let [low, high] = [0, sun.YEAR];
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (sun.onItsWay(middle).angle < angle) low = middle;
      else high = middle;
    }
    return low;
  };
  // Day 0 is the start of January: 20 March, 21 June, 22 September and 21 December, to within a day.
  for (const [quarter, day] of [79.5, 171.8, 265.5, 355.2].entries())
    assert.ok(
      Math.abs(when((quarter * Math.PI) / 2) - day) < 1,
      `season ${quarter}: day ${when((quarter * Math.PI) / 2)}`,
    );
});

test('the sunlight of one day adds up to the exact sum', () => {
  for (const [place, day] of [
    [50, 172],
    [50, 355],
    [0, 80],
    [80, 172],
    [-35, 10],
  ] as const) {
    const solver = new sun.SkySolver();
    solver.reset({ place: place * DEG, day }, 1);
    for (let i = 0; i < 1440; i++) solver.step();
    const { angle, far } = sun.onItsWay(day);
    near(
      solver.read({} as sun.SkyState).got,
      sun.sunshine(place * DEG, sun.sunNorth(angle, sun.TILT), far),
      1e-4,
      `${place}° on day ${day}`,
    );
  }
});

test('days are twelve hours long when spring begins, and have no end in the far north in summer', () => {
  near(sun.dayLength(50 * DEG, 0), 12, 1e-12, 'spring');
  assert.equal(sun.dayLength(70 * DEG, sun.TILT), 24);
  assert.equal(sun.dayLength(70 * DEG, -sun.TILT), 0);
  // Midday: the Sun stands as high as 90 degrees less the way to the place where it is overhead.
  near(Math.asin(sun.sunward(50 * DEG, sun.TILT, 0)[1]) / DEG, 90 - 50 + 23.44, 1e-12, 'noon in June');
});

test('the lit share of the Moon follows from the angle to the Sun', () => {
  near(moon.NEW_TO_NEW, 29.5306, 1e-5, 'days from new moon to new moon');
  // Count the lit spots of a ball, seen from Earth.
  for (const age of [3, 7.4, 11, 20]) {
    const angle = moon.fromSun(age);
    let [bright, all] = [0, 0];
    for (let i = -200; i < 200; i++)
      for (let j = -200; j < 200; j++) {
        const [x, y] = [(i + 0.5) / 200, (j + 0.5) / 200];
        if (x * x + y * y > 1) continue;
        all++;
        // The viewer looks along −z. The Sun is off to the side by the angle, behind the Moon when it is new.
        bright += x * Math.sin(angle) - Math.sqrt(1 - x * x - y * y) * Math.cos(angle) > 0 ? 1 : 0;
      }
    near(bright / all, moon.lit(angle), 0.01, `day ${age}`);
  }
});

test('a young moon stands to the left of the setting Sun in the north, and above it at the equator', () => {
  const look = (place: number) => {
    const solver = new moon.MoonSkySolver();
    solver.reset({ age: 3, place: place * DEG }, 1);
    // It begins in the evening, when the Sun has just set.
    return solver.read({} as moon.MoonSkyState);
  };
  const [north, middle, south] = [look(50), look(0), look(-35)];
  // The lit side points to the Sun, which is below the horizon: down to the right, straight down, and down to the left.
  assert.ok(Math.cos(north.toward) > 0.5 && Math.sin(north.toward) < 0);
  assert.ok(Math.abs(Math.cos(middle.toward)) < 0.05 && Math.sin(middle.toward) < 0);
  assert.ok(Math.cos(south.toward) < -0.4 && Math.sin(south.toward) < 0);
});

test('the shadow reaches Earth about once in eight new moons, and always when the way is flat', () => {
  const run = (lean: number, years: number) => {
    const solver = new moon.NodeSolver();
    solver.reset({ lean }, 1);
    for (let i = 0; i < (years * 365.25) / solver.dt; i++) solver.step();
    return solver.read({} as moon.NodeState);
  };
  const flat = run(0, 1);
  assert.equal(flat.hits, flat.passed);
  assert.equal(flat.row, flat.passed);
  const real = run(5.145 * DEG, 200);
  const most = (moon.MOON_FAR / moon.EARTH_RADIUS) * Math.sin(5.145 * DEG);
  near(real.hits / real.passed, (2 / Math.PI) * Math.asin(1 / most), 0.03, 'share of new moons');
});

test('two discs cover each other by the exact share', () => {
  assert.equal(moon.covered(1.05, 0), 1);
  near(moon.covered(0.9, 0.05), 0.81, 1e-12, 'ring');
  // Two equal discs whose edges reach the other's middle: 2/3 − √3/(2π).
  near(moon.covered(1, 1), 2 / 3 - Math.sqrt(3) / (2 * Math.PI), 1e-12, 'half way');
});

test('near Moons make it dark for minutes, and far ones leave a ring', () => {
  const run = (far: number, aside: number) => {
    const solver = new moon.ShadowSolver();
    solver.reset({ far, aside }, 1);
    while (!moon.ShadowSolver.over(solver.read({} as moon.ShadowState))) solver.step();
    return solver.read({} as moon.ShadowState);
  };
  const close = run(3.57e8, 0);
  // The width of the full shadow over the speed at which it passes the place, which Earth carries along.
  const speed = Math.sqrt(4.0350324e14 * (2 / 3.57e8 - 1 / moon.MOON_FAR)) - (2 * Math.PI * moon.EARTH_RADIUS) / 86_164;
  near(close.dark, (2 * moon.fullShadow(3.57e8 - moon.EARTH_RADIUS)) / speed, 0.03, 'dark for');
  assert.ok(close.dark > 5 * 60 && close.dark < 7.6 * 60, `${close.dark} s`);
  const ring = run(4.05e8, 0);
  assert.equal(ring.dark, 0);
  assert.ok(ring.most > 0.8 && ring.most < 0.95, `${ring.most}`);
  assert.equal(run(3.8e8, 1.6).most, 0);
});

test('still water stands 54 cm higher under the Moon, and eight times as much at half the distance', () => {
  const range = tides.bulge(0, tides.MOON_FAR) - tides.bulge(Math.PI / 2, tides.MOON_FAR);
  near(range, 0.536, 0.01, 'range');
  near(tides.bulge(0, tides.MOON_FAR / 2), 8 * tides.bulge(0, tides.MOON_FAR), 1e-12, 'half the distance');
  near(tides.HIGH_TO_HIGH, 12.42, 1e-3, 'hours');
  // The sideways part of what is left moves the water: it is the slope of the bulge times gravity.
  const [r, angle] = [6.371e6, 0.6];
  const [x, y] = tides.leftOver(r * Math.cos(angle), r * Math.sin(angle), tides.MOON_FAR);
  const along = -x * Math.sin(angle) + y * Math.cos(angle);
  const slope = (tides.bulge(angle + 1e-4, tides.MOON_FAR) - tides.bulge(angle - 1e-4, tides.MOON_FAR)) / 2e-4 / r;
  near(along, slope * 9.81, 0.03, 'sideways pull');
});

test('the tide at the end of the bay grows by the exact amount', () => {
  for (const long of [100e3, 200e3, 300e3, 420e3]) {
    const solver = new tides.BaySolver();
    solver.reset({ long, sun: 0 }, 1);
    for (let i = 0; i < (14 * 86_400) / solver.dt; i++) solver.step();
    const { range } = solver.read({} as tides.BayState);
    near(range, 2 * tides.growth(long, tides.RATES.moon), 0.02, `${long / 1000} km`);
  }
});
