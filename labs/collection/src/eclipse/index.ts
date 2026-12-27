import { lab, part } from '@nablara/lab/define';
import { CITIES_ARE, EARTH_IS, withEarth } from '@nablara/scene/earth/pictures';
import { fullShadow, NodeSolver, ShadowSolver } from '@nablara/sim/moon';
import { GLOBE } from './place.ts';

const DEG = Math.PI / 180;
const EARTH = 6.371e6;
const minutes = (seconds: number) => `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;

export default lab({
  id: 'eclipse',
  name: 'Eclipses',
  question: 'Why isn’t there an eclipse every month?',
  card: ['Lean the Moon’s way around Earth', 'move its shadow over the land'],
  idea: part({
    title: 'The Moon mostly misses',
    intro:
      'Each month the Moon passes between Earth and the Sun. But its way leans, so its shadow mostly misses Earth.',
    solver: () => new NodeSolver(),
    start: { lean: 5.1 * DEG },
    controls: [
      {
        kind: 'slider',
        key: 'lean',
        label: 'How much the Moon’s way leans',
        min: 0,
        max: 10,
        step: 0.1,
        ends: ['Flat', 'Steep'],
        unit: '°',
        size: DEG,
        live: true,
      },
    ],
    pace: 7,
    timeLabel: 'One week a second',
    stepTime: 1,
    again: 'Start over',
    goals: [
      {
        text: 'Get three eclipses in a row, one every month',
        praise: 'If the Moon’s way were flat, its shadow would sweep over Earth at every new moon.',
        reached: (s) => s.row >= 3,
        by: [{ lean: 0 }, 14],
      },
      {
        text: 'Lean the way a little, and still get at least two eclipses, with a miss in between',
        praise: 'Twice a year, the line where the two ways cross points to the Sun. Then it is time for an eclipse.',
        reached: (s, p) => s.hits >= 2 && s.passed > s.hits + 1 && p.lean > 1 * DEG,
        by: [{ lean: 2 * DEG }, 38],
      },
    ],
    say: (s, p) => {
      if (p.lean < 0.9 * DEG) return 'The way is so flat that the shadow hits Earth at every new moon.';
      if (s.passed === 0) return 'Wait for new moon, when the Moon passes between Earth and the Sun.';
      if (Math.abs(s.miss) < 1) return 'This time the shadow hit Earth. Somewhere, day turned into night.';
      return s.miss > 0
        ? 'At the last new moon, the shadow passed above Earth. Nobody saw an eclipse.'
        : 'At the last new moon, the shadow passed below Earth. Nobody saw an eclipse.';
    },
    readouts: [
      { label: 'New moons', value: (s) => `${Math.floor(s.passed)}` },
      { label: 'Eclipses of the Sun', value: (s) => `${Math.floor(s.hits)}` },
      {
        label: 'Last shadow',
        value: (s) =>
          s.passed < 1
            ? 'not yet'
            : Math.abs(s.miss) < 1
              ? 'hit Earth'
              : `${Math.abs(s.miss).toFixed(1)} Earth radii ${s.miss > 0 ? 'above' : 'below'}`,
      },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'Way of the Moon' },
      { mark: 'area', color: 'shade', text: 'Shadow of the Moon' },
      { mark: 'dot', color: 'push', text: 'Here a shadow passed' },
    ],
    views: [
      { name: '3D', from: [0.45, 0.42, 1.5], fit: [2.95, 2.05] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.95, 2.05], flat: true },
    ],
    fromBelow: true,
    unseen:
      'Earth in the middle, and the Moon on a way around it that leans. Sunlight comes from the left. At new moon the Moon’s shadow points to Earth, but mostly it passes above or below. Only about twice a year does it hit.',
    simplified: [
      'The Moon is really nine times as far away. Heights are drawn true, so its way looks much steeper than it is.',
      'Only the middle of the shadow counts here. The half shadow around it hits Earth more often, and the Sun is then covered partly.',
    ],
    rule: [
      'The two ways cross in a line. Only when this line points to the Sun do all three stand in a row.',
      '= *miss* = *distance* · sin(*lean*) · sin(*angle to the line*)',
      'The same holds for the full moon and the shadow of Earth: then the Moon turns red.',
    ],
    picture: { seconds: 16.5, set: { lean: 3 * DEG } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'The shadow of the Moon on Earth',
    intro: 'The Moon’s shadow crosses Earth in a few hours. Beside it you see the Sun from the place with the mark.',
    place: 'An eclipse of the Sun',
    solver: () => new ShadowSolver(),
    start: { far: 3.84e8, aside: 1.2 },
    controls: [
      {
        kind: 'slider',
        key: 'aside',
        label: 'Where the shadow passes',
        min: -1.5,
        max: 1.5,
        step: 0.1,
        ends: ['Farther south', 'Farther north'],
        unit: 'Earth radii',
      },
      {
        kind: 'slider',
        key: 'far',
        label: 'Distance of the Moon',
        min: 357,
        max: 406,
        step: 1,
        ends: ['Closest', 'Farthest'],
        unit: 'thousand km',
        size: 1e6,
      },
    ],
    pace: 1200,
    stepTime: 120,
    again: 'Once more',
    ended: ShadowSolver.over,
    goals: [
      {
        text: 'Turn day into night: cover the whole Sun',
        praise:
          'The Sun is 400 times as wide as the Moon, and 390 times as far away. By chance, both look equally large.',
        reached: (s) => s.dark > 0,
        by: [{ aside: 0.3, far: 3.6e8 }, 9],
      },
      {
        text: 'Make a ring of fire',
        praise: 'When the Moon is far away, it looks a little too small to cover the Sun. A bright ring is left.',
        reached: (s, p) => Math.abs(p.aside) < 0.95 && s.large < 1 && s.apart < 1 - s.large,
        by: [{ aside: 0, far: 4.05e8 }, 9],
      },
      {
        text: 'Make it stay dark for more than five minutes',
        praise:
          'Near the equator, Earth turns along with the shadow. The longest possible eclipse lasts seven and a half minutes.',
        reached: (s) => s.dark > 300,
        by: [{ aside: 0, far: 3.57e8 }, 10],
      },
    ],
    say: (s, p) => {
      if (Math.abs(p.aside) > 1)
        return s.hidden > 0
          ? 'The full shadow misses Earth. From here, the Moon only takes a bite out of the Sun.'
          : 'The shadow passes beside Earth, and only its pale edge touches it.';
      if (s.hidden === 1)
        return 'It is dark in the middle of the day. Around the black Moon, you see the glow of the Sun’s outer air.';
      if (s.large < 1 && s.apart < 1 - s.large)
        return 'The Moon stands right in front of the Sun, but it is too far away to cover it.';
      if (s.hidden > 0)
        return 'The Moon moves in front of the Sun. In the half shadow, only a part of the Sun is hidden.';
      return ShadowSolver.over(s)
        ? 'The shadow has left Earth.'
        : 'The shadow comes from the west, at about two thousand kilometres an hour over the ground.';
    },
    readouts: [
      { label: 'Hidden part of the Sun', value: (s) => `${Math.floor(100 * s.hidden)}%` },
      {
        label: 'Width of the full shadow',
        value: (_, p) => {
          const behind = p.far - EARTH * Math.sqrt(Math.max(0, 1 - p.aside ** 2));
          return Math.abs(p.aside) >= 1
            ? 'misses Earth'
            : fullShadow(behind) > 0
              ? `${Math.round((2 * fullShadow(behind)) / 1000)} km`
              : 'does not reach Earth';
        },
      },
      { label: 'Fully covered for', value: (s) => minutes(s.dark) },
    ],
    key: [
      { mark: 'area', color: 'shade', text: 'Shadow of the Moon' },
      { mark: 'dot', color: 'push', text: 'You watch from here' },
    ],
    views: [
      { name: '3D', from: [0.12, 0.1, 1.6], fit: [3.1, 1.75] },
      { name: 'From the Sun', from: [0, 0, 1], fit: [3.1, 1.7], flat: true },
    ],
    ball: GLOBE,
    unseen:
      'Earth in full sunlight, with the shadow of the Moon moving over it: a wide pale shadow with a small black spot in its middle. Beside it, the Sun is slowly covered by the Moon, until only its glow is left.',
    simplified: [
      'The day is one when spring or autumn begins, so the Sun stands above the equator.',
      'The Moon’s edge is a perfect circle here. Real light also shines through its valleys.',
      'The black spot is drawn at its true size. Zoom in to see it well.',
      `${EARTH_IS} ${CITIES_ARE}`,
    ],
    rule: [
      'The full shadow is a cone. Its tip lies about as far behind the Moon as Earth is.',
      '= *length of the shadow* = *distance of the Sun* · *r* / (*R* − *r*)',
      'With *r* and *R* for the radii of Moon and Sun, this gives about 374,000 km.',
    ],
    picture: { seconds: 8, set: { aside: 0.3, far: 3.6e8 } },
    scene: () => withEarth(import('./world.ts')),
  }),
});
