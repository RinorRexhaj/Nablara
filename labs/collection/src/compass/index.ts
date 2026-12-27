import { lab, part } from '@nablara/lab/define';
import { CITIES_ARE, EARTH_IS, withEarth } from '@nablara/scene/earth/pictures';
import {
  EARTH_HERE,
  groundField,
  NeedleSolver,
  type NeedleState,
  type PlaceParams,
  type TableParams,
  TableSolver,
  type TableState,
  tableField,
} from '@nablara/sim/magnets';

const DEGREE = Math.PI / 180;
/** From −180 to 180. */
const degrees = (angle: number) => Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) / DEGREE);
const settled = (s: NeedleState) => Math.cos(s.angle - s.wanted) > 0.985 && Math.abs(s.turning) < 1.5;
const tesla = (s: NeedleState) => `${Math.round(s.strength * 1e6)} millionths of a tesla`;
const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** One unit of the scene is so many metres. */
export const UNIT = 0.1;
/** Where the little needles stand on the table, m from the compass: to the east and to the north. None stands under it. */
export const SPOTS = Array.from({ length: 11 * 17 }, (_, i): [east: number, north: number] => [
  ((i % 17) - 8) * 0.056,
  (Math.floor(i / 17) - 5) * 0.06,
]).filter(([east, north]) => Math.hypot(east, north) > 0.085);
/** The part of the magnet in the field at the compass, T. */
const share = (p: TableParams) => {
  const [north, east] = tableField(p);
  return Math.hypot(north - EARTH_HERE, east);
};

const MICRO = { unit: 'µT', size: 1e-6, decimals: 0 };

export default lab({
  id: 'compass',
  name: 'Compass',
  question: 'Why does a compass point north?',
  card: ['Turn a compass with a magnet', 'carry it around Earth'],
  idea: part<TableParams, TableState>({
    title: 'A needle that feels magnets',
    intro: 'The needle of a compass is a tiny magnet. Drag a stronger one over the table, or turn it by its dark end.',
    solver: () => new TableSolver(SPOTS),
    start: { away: 0.28, around: 90 * DEGREE, turn: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'away',
        label: 'Distance of the magnet',
        min: 12,
        max: 28,
        step: 1,
        ends: ['Close', 'Far'],
        unit: 'cm',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'around',
        label: 'Round the compass',
        min: 0,
        max: 360,
        step: 5,
        ends: ['North', 'Once round'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'turn',
        label: 'Turn the magnet',
        min: -180,
        max: 180,
        step: 5,
        ends: ['To the left', 'To the right'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.05,
    again: 'Start over',
    goals: [
      {
        text: 'Make the needle point at the magnet',
        praise:
          'The needle follows Earth’s field and the magnet’s together. The closer the magnet, the more its part counts.',
        // With a weak magnet in the north it would point there anyway.
        reached: (s, p) =>
          settled(s) && Math.cos(s.angle - p.around) > 0.965 && (Math.cos(s.angle) < 0.94 || share(p) > 2 * EARTH_HERE),
        by: [{ away: 0.12, turn: 90 * DEGREE }],
      },
      {
        text: 'Make the needle point south',
        praise: 'Beside a magnet, its field runs backward: from its north end round to its south end.',
        reached: (s) => settled(s) && Math.cos(s.angle) < -0.9,
        by: [{ turn: 0, away: 0.12 }],
      },
    ],
    say: (s, p) => {
      if (Math.abs(s.turning) > 2) return 'The needle swings to and fro, and comes to rest along the field.';
      if (share(p) < 0.4 * EARTH_HERE)
        return 'The magnet is far away and hardly matters. The needle follows Earth’s own field, and that points north.';
      if (Math.cos(s.angle) < -0.7)
        return 'The needle points south. Here the magnet’s field runs backward, and beats Earth’s.';
      return 'The needle lies along the field right here: Earth’s and the magnet’s together.';
    },
    readouts: [
      { label: 'The needle points', value: (s) => WAYS[((Math.round(degrees(s.angle) / 45) % 8) + 8) % 8] ?? '' },
      { label: 'Field at the needle', value: tesla },
    ],
    formula: {
      line: 'tan({turn}) = {east} / {north}',
      terms: {
        turn: { word: 'turn', sign: 'α', value: (s) => s.wanted, unit: '°', size: DEGREE, decimals: 0 },
        east: { word: 'east part', sign: 'E', value: (s) => s.strength * Math.sin(s.wanted), ...MICRO },
        north: { word: 'north part', sign: 'N', value: (s) => s.strength * Math.cos(s.wanted), ...MICRO },
      },
    },
    key: [
      { mark: 'arrows', color: 'field', text: 'Little needles, sharp end north' },
      { mark: 'area', color: 'ink', text: 'North end of compass and magnet' },
    ],
    views: [
      { name: '3D', from: [0, 1.25, 1.5], fit: [4.3, 2.5] },
      { name: 'From above', from: [0, 1, 0.001], fit: [4.9, 3.75], flat: true },
    ],
    unseen:
      'A compass and a bar magnet on a table full of little needles. Far from the magnet the needles point north. When the magnet comes close, they swing round and lie along its field.',
    simplified: [
      'The magnet acts like a very small one in its middle. Close to its ends, a real bar magnet has a more tangled field.',
      'The little needles don’t pull on one another. Real ones as close together as these would.',
      'Iron in the table or in your phone would turn the needle too. Here there is none.',
    ],
    rule: [
      'A magnet turns until it lies along the field. The further it is from that, the harder the field turns it.',
      '= *twist* = *m* · *B* · sin(*angle*)',
      'Twice as far from the magnet, its field is eight times weaker.',
    ],
    picture: { seconds: 6, set: { away: 0.2, turn: 60 * DEGREE }, frame: [0.14, 0.02, 0.72] },
    scene: () => import('./idea.ts'),
  }),
  world: part<PlaceParams, NeedleState>({
    title: 'Earth is a magnet',
    intro: 'Deep inside Earth, moving liquid iron makes a huge magnet. Carry a compass that can also tip up and down.',
    place: 'A compass on Earth',
    solver: () => new NeedleSolver<PlaceParams>(groundField),
    start: { latitude: 50 * DEGREE, way: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'latitude',
        label: 'Where you are',
        min: -90,
        max: 90,
        step: 2,
        ends: ['South end', 'North end'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'choice',
        key: 'way',
        label: 'Earth’s magnet',
        options: [
          { value: 1, text: 'As it is today' },
          { value: -1, text: 'Turned round' },
        ],
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.05,
    again: 'Start over',
    goals: [
      {
        text: 'Find a place where the needle lies level',
        praise: 'Halfway between the ends, the field runs along the ground. A normal compass works best here.',
        reached: (s) => settled(s) && Math.abs(Math.sin(s.angle)) < 0.06,
        by: [{ latitude: 0 }],
      },
      {
        text: 'Find a place where the needle points straight down',
        praise: 'The magnetic pole! A normal compass is no use here. North is under your feet.',
        reached: (s) => settled(s) && Math.sin(s.angle) > 0.998,
        by: [{ latitude: 90 * DEGREE }],
      },
      {
        text: 'Make the compass point to the south',
        praise: 'Earth’s magnet has turned round many times. The last time was almost 800,000 years ago.',
        reached: (s, p) => p.way < 0 && settled(s),
        by: [{ way: -1 }],
      },
    ],
    say: (s, p) => {
      if (Math.abs(s.turning) > 2) return 'The needle swings to and fro, and comes to rest along Earth’s field.';
      if (p.way < 0) return 'Earth’s magnet is turned round, and every compass with it.';
      const dip = degrees(s.angle);
      if (dip > 86) return 'The needle points straight into the ground. This is Earth’s magnetic pole in the north.';
      if (dip < -86) return 'The needle points straight up. This is Earth’s magnetic pole in the south.';
      if (Math.abs(dip) < 4) return 'The needle lies level and points north.';
      return dip > 0
        ? 'The needle points north, and down into the ground.'
        : 'The needle points north, and up into the sky.';
    },
    readouts: [
      {
        label: 'It tips',
        // The same tip whether the needle points north or south.
        value: (s) => `${Math.abs(degrees(Math.asin(Math.sin(s.wanted))))}° ${s.wanted >= 0 ? 'down' : 'up'}`,
      },
      { label: 'Field', value: tesla },
    ],
    formula: {
      line: 'tan({tip}) = 2 · tan({latitude})',
      terms: {
        tip: {
          word: 'tip',
          sign: 'I',
          value: (s) => Math.atan(Math.tan(s.wanted)),
          unit: '°',
          size: DEGREE,
          decimals: 0,
        },
        latitude: {
          word: 'latitude',
          sign: 'x',
          value: (_, p) => p.latitude,
          unit: '°',
          size: DEGREE,
          decimals: 0,
        },
      },
    },
    key: [
      { mark: 'arrows', color: 'field', text: 'Which way Earth’s field points' },
      { mark: 'area', color: 'ink', text: 'North end of the needle' },
    ],
    views: [
      { name: '3D', from: [0.75, 0.35, 1.7], fit: [2.2, 1.72] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.2, 1.72], flat: true },
    ],
    nearest: 1.7,
    fromBelow: true,
    unseen:
      'Earth with the lines of its magnetic field, which leave it in the south and return in the north. A needle at the equator lies level, and at the magnetic poles it stands upright.',
    simplified: [
      'Nothing really runs along a field. The marks only show which way it points.',
      'Earth’s field is a little lopsided. Here it is as if a plain bar magnet sat in the middle.',
      'The magnetic poles are not where Earth’s axis comes out. They lie hundreds of kilometres away, and wander.',
      'The compass is drawn thousands of kilometres wide.',
      `${EARTH_IS} ${CITIES_ARE}`,
    ],
    rule: [
      'The needle tips more the closer you are to a pole. If *x* says how far you are from the magnetic equator:',
      '= tan(*tip*) = 2 · tan(*x*)',
      'The north end of a needle is drawn to the north. So Earth’s magnet has its *south* end there.',
    ],
    picture: { seconds: 2 },
    scene: () => withEarth(import('./world.ts')),
  }),
});
