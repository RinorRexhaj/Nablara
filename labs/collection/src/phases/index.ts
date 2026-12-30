import { lab, part } from '@nablara/lab/define';
import { MOON_IS, withMoon } from '@nablara/scene/moon/pictures';
import { lit, MoonSkySolver, PhaseSolver } from '@nablara/sim/moon';

const DEG = Math.PI / 180;
const percent = (v: number) => `${Math.round(100 * v)}%`;
/** What people call the Moon at an angle from the Sun, seen from the north. */
function name(angle: number): string {
  const turn = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const share = lit(turn);
  if (share < 0.02) return 'new moon';
  if (share > 0.985) return 'full moon';
  const waxing = turn < Math.PI;
  if (Math.abs(share - 0.5) < 0.06) return waxing ? 'first half moon' : 'last half moon';
  return share < 0.5 ? (waxing ? 'young crescent' : 'old crescent') : waxing ? 'growing moon' : 'shrinking moon';
}
const clock = (time: number) => {
  const minutes = Math.floor((((time + 12) % 24) * 60) / 10) * 10;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};
/** Whether a direction in the sky is well above the horizon. */
const up = (way: readonly number[]) => (way[1] ?? 0) > 0.17;

export default lab({
  id: 'phases',
  name: 'Phases of the Moon',
  question: 'Why does the Moon change its shape?',
  card: ['Lead the Moon around Earth', 'find it in the sky'],
  idea: part({
    title: 'Half of the Moon is always lit',
    intro:
      'Take the Moon and lead it around Earth. The Sun always lights one half of it, but you see that half from different sides.',
    solver: () => new PhaseSolver(),
    start: { age: 4, shadow: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'age',
        label: 'Days since new moon',
        min: 0,
        max: 29.5,
        step: 0.1,
        ends: ['New moon', 'New moon again'],
        unit: 'days',
        live: true,
      },
      {
        kind: 'choice',
        key: 'shadow',
        label: 'Earth’s shadow',
        options: [
          { value: 0, text: 'Hide' },
          { value: 1, text: 'Show' },
        ],
        live: true,
      },
    ],
    pace: 0,
    goals: [
      {
        text: 'Make a half moon',
        praise: 'Sun, Earth and Moon form a right angle. Half of the half that you see is lit: a quarter of the Moon.',
        reached: (s) => Math.abs(s.lit - 0.5) < 0.03,
        by: [{ age: 7.4 }],
      },
      {
        text: 'Find the only place where Earth’s shadow can reach the Moon',
        praise: 'Only at full moon. So Earth’s shadow has nothing to do with half moons and crescents.',
        reached: (s, p) => p.shadow === 1 && Math.abs(s.angle - Math.PI) < 0.12,
        by: [{ shadow: 1, age: 14.8 }],
      },
    ],
    say: (s, p) => {
      const share = s.lit;
      if (p.shadow && Math.abs(s.angle - Math.PI) < 0.12)
        return 'Here the Moon can enter the shadow. Mostly it passes a little above or below it.';
      if (share < 0.02) return 'New moon: the lit half faces away from Earth, so you see nothing of it.';
      if (share > 0.985) return 'Full moon: Earth sees the whole lit half.';
      if (Math.abs(share - 0.5) < 0.06) return 'You look at the Moon from the side, and see half of its lit half.';
      return share < 0.5
        ? 'Most of the lit half faces away from Earth. A thin crescent is left.'
        : 'You see more than half of the lit side, but not yet all of it.';
    },
    readouts: [
      { label: 'You see', value: (s) => name(s.angle) },
      { label: 'Lit part of its face', value: (s) => percent(s.lit) },
    ],
    key: [
      { mark: 'line', color: '#e8a21c', text: 'Sunlight' },
      { mark: 'dash', color: 'field', text: 'You look along here' },
      { mark: 'area', color: 'shade', text: 'Earth’s shadow' },
    ],
    views: [
      { name: '3D', from: [0, 0.95, 1.1], fit: [3.5, 1.85], aside: 0.95 },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.5, 1.75], aside: 0.95, flat: true },
    ],
    nearest: 2.2,
    unseen:
      'Sunlight comes from the left. The Moon circles Earth, and its left half is always lit. The half of its way over the night side of Earth is drawn thicker, with the full moon in its middle. A picture on the right shows how it looks from Earth: a crescent, a half moon or a full moon.',
    simplified: [
      'The Moon is really 30 Earth widths away, and the Sun is 390 times as far as the Moon.',
      'You look from the northern half of Earth. In the south, the Moon stands on its head.',
      MOON_IS,
    ],
    rule: [
      'What counts is the angle between the Sun and the Moon, as seen from Earth.',
      '= *lit part* = (1 − cos(*angle*)) / 2',
      'From new moon to new moon it takes 29.5 days.',
    ],
    picture: { seconds: 0, set: { age: 10 }, frame: [0.2, 0, 1] },
    scene: () => withMoon(import('./idea.ts')),
  }),
  world: part({
    title: 'Look for the Moon tonight',
    intro:
      'It is evening on a beach. Watch the sky from three places. The clock runs by itself. When does the Moon rise and set, and which side of it is lit?',
    place: 'On a beach by the open sea',
    day: true,
    solver: () => new MoonSkySolver(),
    start: { age: 9, place: 50 * DEG },
    controls: [
      {
        kind: 'slider',
        key: 'age',
        label: 'Days since new moon',
        min: 0,
        max: 29,
        step: 1,
        ends: ['New moon', 'New moon again'],
        unit: 'days',
        live: true,
      },
      {
        kind: 'choice',
        key: 'place',
        label: 'You are in',
        options: [
          { value: 50 * DEG, text: 'Europe' },
          { value: 0, text: 'Kenya' },
          { value: -35 * DEG, text: 'Australia' },
        ],
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'One hour a second',
    stepTime: 0.25,
    again: 'Evening',
    goals: [
      {
        text: 'See the Sun and the Moon in the sky together',
        praise: 'The Moon spends as many hours in the day sky as in the night sky. It is only harder to notice there.',
        reached: (s) => up(s.sun) && up(s.moon) && lit(s.angle) > 0.1,
        by: [{ age: 22 }, 14],
      },
      {
        text: 'Find a moon that lies on its back like a bowl',
        praise: 'Near the equator, the Sun sets straight down. So it lights the young moon from below.',
        reached: (s, p) =>
          p.place === 0 &&
          (s.moon[1] ?? 0) > 0.1 &&
          (s.sun[1] ?? 0) < 0 &&
          lit(s.angle) < 0.35 &&
          lit(s.angle) > 0.02 &&
          Math.sin(s.toward) < -0.9,
        by: [{ age: 4, place: 0 }, 1],
      },
      {
        text: 'Find a half moon in the evening whose left side is lit',
        praise:
          'In Australia people look north to see the Moon, and their heads point the other way. So all is turned around.',
        reached: (s, p) =>
          p.place < 0 &&
          Math.abs(lit(s.angle) - 0.5) < 0.16 &&
          (s.moon[1] ?? 0) > 0.1 &&
          Math.cos(s.toward) < -0.3 &&
          s.time % 24 > 5 &&
          s.time % 24 < 11,
        by: [{ age: 7, place: -35 * DEG }, 1],
      },
    ],
    say: (s) => {
      const [day, moon] = [(s.sun[1] ?? 0) > 0, (s.moon[1] ?? 0) > 0];
      if (day && moon)
        return lit(s.angle) < 0.03
          ? 'The new moon stands near the Sun. Nobody can see it.'
          : 'The Sun and the Moon are both up. Look for a pale moon in the blue sky.';
      if (day) return 'It is day, and the Moon is below the horizon.';
      return moon
        ? 'The Moon shines in the night. Its lit side always points to where the Sun is.'
        : 'It is night, and the Moon is below the horizon. You see many stars.';
    },
    readouts: [
      { label: 'Time', value: (s) => clock(s.time) },
      { label: 'Moon', value: (s) => name(s.angle) },
    ],
    key: [
      { mark: 'dash', color: 'line', text: 'Way of the Sun and the Moon' },
      { mark: 'sun', color: '#e58a00', text: 'Sun' },
    ],
    views: [
      { name: 'On the beach', from: [0.02, 0.05, 1], fit: [4.6, 4.6], field: 74, rise: 0.33 },
      { name: 'The Moon', from: [0, 0, 1], fit: [0.045, 0.045], field: 18, eyes: true },
    ],
    middle: [0, 1.7, 0],
    nearest: 2.4,
    farthest: 14,
    unseen:
      'Someone stands on a small beach with open sea all round and looks at the sky. The Sun and the Moon move over it from east to west. By day the sky is blue and the Moon pale. At night there are stars, and the Moon lights a path on the water. The full moon rises when the Sun sets. A crescent stands near the Sun, and its lit side points to it.',
    simplified: [
      'The Moon and the Sun are drawn twelve times as wide as they look in the sky. Moonlight is drawn far stronger than it is.',
      'The waves of the sea are only drawn, on a clock of their own.',
      'In Europe the first view looks south, in Australia north, and in Kenya west, where the Moon sets.',
      'This is a day when spring or autumn begins. On other days the arcs are higher or lower.',
      'The Moon’s way also swings up to 5 degrees around that of the Sun.',
      MOON_IS,
    ],
    rule: [
      'The Moon falls behind the Sun by about 12 degrees a day. So it rises some 50 minutes later each day.',
      '= *Moon rises* = *sunrise* + *days since new moon* · 49 min',
    ],
    picture: { seconds: 1 },
    scene: async () => {
      const [{ world }, model] = await Promise.all([
        withMoon(import('./world.ts')),
        import('@nablara/scene/figure').then(({ loadFigure }) => loadFigure()),
      ]);
      return { default: world(model) };
    },
  }),
});
