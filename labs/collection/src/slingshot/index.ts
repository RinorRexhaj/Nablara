import { lab, part } from '@nablara/lab/define';
import { CAME, closest, JUPITER, PassSolver, PolesSolver, seenFrom, THEN } from '@nablara/sim/slingshot';

const R = JUPITER.radius;
const DEG = 180 / Math.PI;
const SUN = 6.957e8;
const speed = (v: number) => `${(v / 1000).toFixed(1)} km/s`;
/** Speed of the probe as Jupiter saw it come. */
const FREE = Math.hypot(CAME[0], CAME[1] - THEN.speed);

export default lab({
  id: 'slingshot',
  name: 'Gravity slingshot',
  question: 'Why did a probe to the Sun’s poles fly to Jupiter first?',
  card: ['Fly a probe past a planet without an engine', 'throw it over the poles of the Sun'],
  idea: part({
    title: 'A ride on a planet’s pull',
    intro:
      'A probe with its engine off flies past a planet that moves. Choose where it passes, and see how fast it leaves.',
    solver: () => new PassSolver(),
    start: { aim: 25 * R, planet: 13_000, ride: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'aim',
        label: 'Where it aims',
        min: -25,
        max: 25,
        step: 1,
        ends: ['In front of the planet', 'Behind it'],
        unit: 'planet radii',
        size: R,
      },
      {
        kind: 'slider',
        key: 'planet',
        label: 'Speed of the planet',
        min: 0,
        max: 20,
        step: 1,
        ends: ['At rest', 'Fast'],
        unit: 'km/s',
        size: 1000,
      },
      {
        kind: 'choice',
        key: 'ride',
        label: 'Who watches',
        options: [
          { value: 0, text: 'The Sun' },
          { value: 1, text: 'The planet' },
        ],
        live: true,
      },
    ],
    pace: 25_200,
    timeLabel: 'Seven hours a second',
    stepTime: 7200,
    again: 'Once more',
    ended: (s) => s.past === 1 || s.hit === 1,
    goals: [
      {
        text: 'Make the probe leave twice as fast as it came',
        praise: 'Behind the planet, it gets dragged along. No engine, and not a drop of fuel.',
        reached: (s) => s.past === 1 && s.speed > 2 * s.first,
        by: [{ aim: 9 * R }, 12],
      },
      {
        text: 'Use the planet as a brake',
        praise: 'In front of the planet, its pull points backward. Probes to Mercury brake like this.',
        reached: (s) => s.past === 1 && s.speed < 0.75 * s.first,
        by: [{ aim: -20 * R }, 12],
      },
      {
        text: 'Watch from the planet, and compare how fast the probe comes and goes',
        praise: 'Seen from the planet, it leaves as fast as it came. Only the direction is new.',
        reached: (s, p) => s.past === 1 && p.ride === 1 && p.planet > 0,
        by: [{ ride: 1 }, 14],
      },
    ],
    whatNow: 'Now steer a real one past Jupiter.',
    say: (s, p) => {
      if (s.hit) return 'It fell onto the planet. Aim a little farther to the side.';
      if (!s.past)
        return p.ride
          ? 'You ride along with the planet. The probe falls toward you, and swings around you.'
          : 'The planet pulls the probe toward itself, and it moves on while it pulls.';
      if (p.ride) return 'Seen from the planet, the probe leaves as fast as it came. Only its direction has changed.';
      if (p.planet === 0) return 'A planet at rest only bends the way. The probe leaves as fast as it came.';
      if (s.speed > 1.05 * s.first) return 'It leaves faster than it came. The planet has dragged it along.';
      if (s.speed < 0.95 * s.first) return 'It leaves slower than it came. The planet has pulled it back.';
      return 'It leaves about as fast as it came. A little more to one side, and that changes.';
    },
    readouts: [
      { label: 'Speed at the start', value: (s, p) => speed(p.ride ? seenFrom(p.planet) : s.first) },
      { label: 'Speed now', value: (s, p) => speed(p.ride ? s.close : s.speed) },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'Path, with a dot every four hours' },
      { mark: 'going', color: 'going', text: 'Speed' },
      { mark: 'push', color: 'push', text: 'Pull' },
    ],
    views: [
      { name: '3D', from: [0.25, 1.05, 1.1], fit: [2.95, 1.95] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.95, 2.3], flat: true },
    ],
    unseen:
      'A planet moves to the right, and a probe comes from below. When the probe passes behind the planet, it is pulled along and leaves much faster. When it passes in front, it leaves slower.',
    simplified: [
      'The planet is as heavy and as large as Jupiter. Everything is drawn to scale, except the probe.',
      'The pull of the Sun is left out. During these three days it changes little.',
      'The arrow for the pull shows only its direction.',
    ],
    rule: [
      'The planet swings the probe around without changing its speed, as the planet sees it. But the planet itself moves, and the Sun sees both speeds together.',
      '= *speed seen from the Sun* = *speed seen from the planet* + *speed of the planet*',
      'The planet loses exactly the energy that the probe gains. It is so heavy that nobody could ever measure it.',
    ],
    picture: { seconds: 9, set: { aim: 9 * R }, frame: [0, 0, 0.85] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Over the poles of the Sun',
    intro:
      'Left, the probe passes Jupiter. Right, the way around the Sun that Jupiter sends it on. Choose where it passes.',
    place: 'Jupiter, in February 1992',
    solver: () => new PolesSolver(),
    start: { north: 12 * R, ahead: 2 * R },
    controls: [
      {
        kind: 'slider',
        key: 'north',
        label: 'Over the north or the south',
        min: -14,
        max: 14,
        step: 1,
        ends: ['South', 'North'],
        unit: 'Jupiter radii',
        size: R,
      },
      {
        kind: 'slider',
        key: 'ahead',
        label: 'Behind or ahead of Jupiter',
        min: -22,
        max: 22,
        step: 1,
        ends: ['Behind', 'Ahead'],
        unit: 'Jupiter radii',
        size: R,
      },
    ],
    pace: 19_800,
    timeLabel: 'First hours, then years',
    stepTime: 6000,
    again: 'Once more',
    ended: (s) => s.hit === 1 || s.burnt === 1 || s.years > 6.2,
    goals: [
      {
        text: 'Send the probe over the poles of the Sun, within 15° of straight up',
        praise: 'So did the probe Ulysses in 1992. No rocket could have sent it there directly from Earth.',
        reached: (s) => s.past === 1 && s.stretch < 1 && Math.abs(s.lean * DEG - 90) < 15,
        by: [{ north: 8 * R, ahead: 10 * R }, 12],
      },
      {
        text: 'Throw it out of the solar system',
        praise: 'Behind Jupiter it gets so fast that the Sun can’t hold it. The Voyager probes left like this.',
        reached: (s) => s.past === 1 && s.stretch > 1,
        by: [{ north: 0, ahead: -12 * R }, 12],
      },
      {
        text: 'Make it fall into the Sun',
        praise: 'Ahead of Jupiter, it loses nearly all its speed around the Sun. Then it simply falls.',
        reached: (s) => s.burnt === 1,
        by: [{ north: 0, ahead: 21 * R }, 22],
      },
    ],
    say: (s, p) => {
      if (s.hit) return 'It fell into Jupiter, and is gone. Aim farther away from the middle.';
      if (s.burnt) return 'It fell into the Sun. Nothing is left of it.';
      if (!s.past) return 'Jupiter bends its way. Where it passes decides where it goes for the next years.';
      if (s.stretch > 1) return 'It is too fast for the Sun now. It leaves the solar system and never comes back.';
      if (s.sun < SUN) return 'It has almost no speed around the Sun any more. It falls straight toward it.';
      if (Math.abs(s.lean * DEG - 90) < 15)
        return p.north > 0
          ? 'It climbs out of the plane of the planets. First it flies under the Sun’s south pole, then over the north.'
          : 'It climbs out of the plane of the planets. First it flies over the Sun’s north pole, then under the south.';
      return s.lean > Math.PI / 2
        ? 'It now goes around the Sun the wrong way, against all the planets.'
        : 'Its new way leans, but not enough to see the poles of the Sun from above.';
    },
    readouts: [
      {
        label: 'Closest to Jupiter',
        value: (_, p) =>
          `${(Math.round(closest(FREE, Math.max(1, Math.hypot(p.north, p.ahead))) / 1e6) * 1000).toLocaleString('en')} km`,
      },
      { label: 'Its new way leans', value: (s) => `${Math.round(s.lean * DEG)}°` },
      {
        label: 'Nearest to the Sun',
        value: (s) =>
          s.sun < SUN ? 'falls into it' : s.stretch > 1 ? 'never comes back' : `${Math.round(s.sun / 1e9)} million km`,
      },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'Way of the probe' },
      { mark: 'line', color: 'line', text: 'Ways of three moons, Earth and Jupiter' },
    ],
    views: [
      { name: '3D', from: [0.12, 0.42, 1.5], fit: [3.2, 1.75] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.2, 1.75], flat: true },
    ],
    fromBelow: true,
    unseen:
      'Left, a probe flies past Jupiter and its way bends sharply downward. Right, the Sun with the rounds of Earth and Jupiter, and the new way of the probe: a long oval that stands upright and passes over both poles of the Sun.',
    simplified: [
      'Jupiter, its moons’ ways and the pass are to scale. The Sun and the probe are drawn far too large.',
      'The moons don’t pull here, and after the pass only the Sun pulls.',
      'The speed and direction of the probe are rounded, so its new way differs a little from the real one.',
    ],
    rule: [
      'Earth goes around the Sun at 30 km/s, and every probe starts with this speed. To fly over the poles, it would have to lose all of it and gain as much toward the north. No rocket can do that.',
      'Far out, at Jupiter, a probe is much slower, so Jupiter can turn its way completely.',
      '= *bend* = 2 · arcsin(1 / (1 + *r* *v*^2^ / *GM*))',
      'Here *r* is the closest distance, *v* the speed seen from Jupiter, and *GM* the strength of Jupiter’s pull.',
    ],
    picture: { seconds: 17, set: { north: 8 * R, ahead: 10 * R } },
    scene: () => import('./world.ts'),
  }),
});
