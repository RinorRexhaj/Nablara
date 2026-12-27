import { lab, part } from '@nablara/lab/define';
import { EARTH_IS, withEarth } from '@nablara/scene/earth/pictures';
import { EARTH_TURN, GRAVITY, PendulumSolver, type PendulumState } from '@nablara/sim/pendulum';

const RPM = (2 * Math.PI) / 60;
const HOUR = 3600;
const degrees = (radians: number) => Math.round((Math.abs(radians) * 180) / Math.PI);

/** Length of the wire and of the swing to each side, m. */
export const TABLE_SWING = { length: 1, start: 0.3 };
export const HALL_SWING = { length: 67, start: 3, pegs: 36 };

const AN_HOUR = { unit: '° an hour', size: Math.PI / 180 / 3600, decimals: 1 };

export default lab({
  id: 'pendulum',
  name: 'Pendulum',
  question: 'How can a swinging weight prove that the Earth turns?',
  card: ['Swing a weight over a turning table', 'hang it in a hall anywhere on Earth'],
  idea: part<{ turn: number; from: number }, PendulumState>({
    title: 'A swing keeps its line',
    intro: 'A weight swings over a table and draws on it. Let the table turn, and look from both places.',
    solver: () => new PendulumSolver({ ...TABLE_SWING, turn: (p) => p.turn, pegs: 0, table: true, dt: 1 / 240 }),
    start: { turn: 0, from: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'turn',
        label: 'The table turns',
        min: -10,
        max: 10,
        step: 1,
        ends: ['With the clock', 'Against it'],
        unit: 'turns a minute',
        size: RPM,
        live: true,
      },
      {
        kind: 'choice',
        key: 'from',
        label: 'You stand',
        options: [
          { value: 0, text: 'In the room' },
          { value: 1, text: 'On the table' },
        ],
        live: true,
      },
    ],
    pace: 1,
    again: 'Let go',
    goals: [
      {
        text: 'Stand in the room, and let the table turn once all the way round',
        praise: 'The swing never turned. It kept its line, and the table turned away under it.',
        reached: (s, p) => p.from === 0 && Math.abs(s.floor) > 2 * Math.PI,
        by: [{ turn: 8 * RPM }],
      },
      {
        text: 'Stand on the turning table until the line has turned by a quarter',
        praise: 'From here it looks as if something turned the swing. But only you are turning.',
        reached: (s, p) => p.from === 1 && Math.abs(s.line) > Math.PI / 2,
        by: [{ turn: 8 * RPM, from: 1 }],
      },
    ],
    whatNow: 'Now you stand on Earth.',
    say: (s, p) => {
      if (Math.abs(p.turn) < 0.01) return 'It swings to and fro along one line. Nothing turns it.';
      if (p.from) return 'You turn with the table and don’t notice. To you, the line of the swing turns.';
      return s.floor === 0
        ? 'The table begins to turn.'
        : 'The table turns, and the swing keeps its line. So the drawing becomes a flower.';
    },
    readouts: [
      { label: 'The table has turned', value: (s) => `${degrees(s.floor)}°` },
      { label: 'On it, the line has turned', value: (s) => `${degrees(s.line)}°` },
    ],
    formula: {
      line: '{time} = 2π · √({length} / {fall})',
      terms: {
        time: {
          word: 'one swing',
          sign: 'T',
          value: () => 2 * Math.PI * Math.sqrt(TABLE_SWING.length / GRAVITY),
          unit: 's',
        },
        length: { word: 'length', sign: 'l', value: () => TABLE_SWING.length, unit: 'm' },
        fall: { word: 'pull of Earth', sign: 'g', value: () => GRAVITY, unit: 'm/s²' },
      },
    },
    key: [{ mark: 'path', color: 'plus', text: 'What the weight draws on the table' }],
    views: [
      { name: '3D', from: [0.9, 1, 2.2], fit: [2.1, 1.95] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [1.7, 1.45], flat: true },
    ],
    middle: [0, 1.15, 0],
    unseen:
      'A weight swings over a turning table. Seen from the room, its line stays the same. Seen from the table, the line slowly turns.',
    simplified: [
      'There is no air and no rubbing, so the swing never gets smaller.',
      'The swing is worked out as if it were very small. For a swing of this size the difference is about half a percent.',
      'The weight draws without touching the table.',
    ],
    rule: [
      'Once it moves, a swing keeps its direction in space, as long as nothing pushes it sideways. The wire only pulls toward the middle.',
      'Someone who turns with the floor sees everything else turn the other way, at the same speed.',
    ],
    picture: { seconds: 14, set: { turn: 8 * RPM } },
    scene: () => import('./idea.ts'),
  }),
  world: part<{ latitude: number }, PendulumState>({
    title: 'A hall that turns with Earth',
    intro: 'In halls like this one, the line of the swing turns by itself. Change where on Earth the hall stands.',
    place: 'Foucault’s pendulum',
    solver: () =>
      new PendulumSolver({
        ...HALL_SWING,
        turn: ({ latitude }) => EARTH_TURN * Math.sin((latitude * Math.PI) / 180),
        table: false,
        dt: 0.4,
      }),
    start: { latitude: 49 },
    controls: [
      {
        kind: 'slider',
        key: 'latitude',
        label: 'Where the hall stands',
        min: -90,
        max: 90,
        step: 1,
        ends: ['South pole', 'North pole'],
        unit: '° north',
      },
    ],
    pace: 7200,
    timeLabel: '2 hours every second',
    stepTime: 1800,
    again: 'Let go',
    ended: (_, __, time) => time > 36 * HOUR,
    goals: [
      {
        text: 'Find a place where all the pegs fall within 12 hours',
        praise: 'At a pole the hall turns once a day, like a turntable. Half a day is enough for all of them.',
        reached: (s, _, time) => time < 12.2 * HOUR && s.pegs.every((peg) => peg === 1),
        by: [{ latitude: 90 }],
      },
      {
        text: 'Find the place where the line doesn’t turn at all',
        praise: 'On the equator the hall is carried round, but its floor never turns under the weight.',
        reached: (s, p, time) => Math.abs(p.latitude) < 1 && time > 6 * HOUR && Math.abs(s.line) < 0.05,
        by: [{ latitude: 0 }],
      },
    ],
    say: (s, { latitude }) => {
      if (Math.abs(latitude) < 1) return 'On the equator the line stays where it is. Only two pegs ever fall.';
      const way = latitude > 0 ? 'with the clock' : 'against the clock';
      if (Math.abs(latitude) > 85) return `At the pole the line goes round once a day, ${way}.`;
      return s.pegs.every((peg) => peg === 1)
        ? 'All the pegs are down. The line has turned halfway round.'
        : `The line turns ${way}, and knocks over one peg after the other. In truth, the floor turns.`;
    },
    readouts: [
      {
        label: 'Since the start',
        value: (_, __, time) =>
          `${Math.floor(time / HOUR)} h ${String(Math.floor((time % HOUR) / 600) * 10).padStart(2, '0')} min`,
      },
      { label: 'The line has turned', value: (s) => `${degrees(s.line)}°` },
    ],
    formula: {
      line: '{line} = {earth} · sin({latitude})',
      terms: {
        line: { word: 'line', sign: 'ω', value: (s) => Math.abs(s.turn), ...AN_HOUR },
        earth: { word: 'Earth', sign: 'Ω', value: () => EARTH_TURN, ...AN_HOUR },
        latitude: {
          word: 'latitude',
          sign: 'φ',
          value: (_, p) => (Math.abs(p.latitude) * Math.PI) / 180,
          unit: '°',
          size: Math.PI / 180,
          decimals: 0,
        },
      },
    },
    key: [
      { mark: 'area', color: 'lit', text: 'The swing, too fast to see' },
      { mark: 'line', color: 'plus', text: 'Its line on the floor, and on the globe' },
    ],
    views: [
      { name: '3D', from: [0.75, 0.75, 2.2], fit: [2.9, 1.75] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [2.3, 1.9], flat: true },
    ],
    middle: [0, 0.75, 0],
    unseen:
      'A heavy weight on a long wire swings over a circle of pegs. Its line slowly turns and knocks them over one by one: all of them within 12 hours at a pole, and none but the first two on the equator.',
    simplified: [
      'The wire is 67 metres long, as in the hall in Paris where Léon Foucault showed this in 1851. Here the weight swings 3 metres to each side.',
      'A real one has to be nudged at each swing, or the air would stop it within a day.',
      'Over the time of one swing, the line turns so little that you couldn’t see it. That is why time runs fast here.',
      EARTH_IS,
    ],
    rule: [
      'Earth turns once in 23 hours and 56 minutes. How much of that is a turn of the floor depends on how far the hall is from the equator.',
      '= *turn of the line* = *turn of Earth* · sin(*latitude*)',
      'So the time for one full turn tells you how far north or south you are, without looking at the sky.',
    ],
    picture: { seconds: 2.25 },
    scene: () => withEarth(import('./world.ts'), ['relief']),
  }),
});
