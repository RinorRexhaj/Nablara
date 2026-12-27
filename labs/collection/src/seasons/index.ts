import { lab, part } from '@nablara/lab/define';
import { dayLength, onItsWay, SkySolver, sunNorth, sunshine, TILT, YEAR, YearSolver } from '@nablara/sim/sunpath';

const DEG = Math.PI / 180;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const LONG = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** A day of the year as people say it. Day 0 is the first of January. */
function date(day: number): string {
  let left = Math.floor(((day % YEAR) + YEAR) % YEAR);
  for (const [i, long] of LONG.entries()) {
    if (left < long) return `${left + 1} ${MONTHS[i]}`;
    left -= long;
  }
  return '31 December';
}
const hours = (v: number) => `${v.toFixed(1)} hours`;
/** How far north the Sun stands overhead on a day, and the sunshine on level ground, kWh for each square metre. */
const overhead = (day: number) => sunNorth(onItsWay(day).angle, TILT);
const kilowattHours = (place: number, day: number) => sunshine(place, overhead(day), onItsWay(day).far) / 3.6e6;

export default lab({
  id: 'seasons',
  name: 'Seasons',
  question: 'Why is it hot in summer?',
  card: ['Tilt Earth’s axis', 'follow the Sun across the sky'],
  idea: part({
    title: 'Earth leans, always the same way',
    intro: 'Follow Earth around the Sun for a year. The pink lines are the day of two places, one north and one south.',
    solver: () => new YearSolver(),
    start: { tilt: 23.5 * DEG, real: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'tilt',
        label: 'Tilt of Earth’s axis',
        min: 0,
        max: 45,
        step: 0.5,
        ends: ['Upright', 'Leaning'],
        unit: '°',
        size: DEG,
        live: true,
      },
      {
        kind: 'choice',
        key: 'real',
        label: 'Way around the Sun',
        options: [
          { value: 1, text: 'As it is' },
          { value: 0, text: 'Perfect circle' },
        ],
        live: true,
      },
    ],
    pace: 12,
    timeLabel: '12 days a second',
    stepTime: 2,
    again: 'New year',
    goals: [
      {
        text: 'Take the seasons away',
        praise: 'Without the tilt, every day is twelve hours long everywhere, all year. So the tilt makes the seasons.',
        reached: (_, p) => p.tilt < 0.6 * DEG,
        by: [{ tilt: 0 }],
      },
      {
        text: 'Give the northern place a day without a night',
        praise:
          'Lean Earth by 40 degrees, and this happens as far south as Prague. In reality it happens near the poles.',
        reached: (s) => s.north > 23.9,
        by: [{ tilt: 42 * DEG }, 16],
      },
    ],
    say: (s, p) => {
      if (p.tilt < 0.6 * DEG)
        return 'Upright, day and night are equally long everywhere. There are no seasons any more.';
      if (s.north < 10.5 && s.far < 0.99)
        return 'It is winter in the north, though Earth is closest to the Sun now. So distance isn’t the reason!';
      if (s.north < 10.5)
        return 'The north leans away from the Sun: short days in the north, and long ones in the south.';
      if (s.north > 13.5) return 'The north leans toward the Sun. Its days are long, and sunlight falls on it steeply.';
      return 'Earth leans neither toward the Sun nor away from it. Day and night are nearly equal everywhere.';
    },
    readouts: [
      { label: 'Date', value: (s) => date(s.time) },
      { label: 'Day in the north and south', value: (s) => `${s.north.toFixed(1)} and ${s.south.toFixed(1)} h` },
      { label: 'Distance to the Sun', value: (s) => `${(s.far * 149.6).toFixed(1)} million km` },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'Day at 50° north and south' },
      { mark: 'area', color: 'shade', text: 'Night' },
      { mark: 'line', color: 'ink', text: 'Earth’s axis' },
    ],
    views: [
      { name: '3D', from: [0, 0.75, 1.3], fit: [2.95, 1.9] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3, 2.55], flat: true },
    ],
    unseen:
      'Earth circles the Sun with a tilted axis that always points the same way. In June the north leans toward the Sun, and its days are long. In December it leans away, and its days are short.',
    simplified: [
      'Earth and the Sun are drawn far too large. In truth the Sun is 109 times as wide as Earth, and 107 of its own widths away.',
      'Earth doesn’t spin here: it would turn twelve times a second.',
      'Air bends the light a little and makes each day about ten minutes longer. That is left out.',
    ],
    rule: [
      'Two things make summer: long days, and sunlight that falls steeply and so is spread over less ground.',
      '= cos(*half of the day*) = −tan(*place*) · tan(*sun*)',
      'Here *place* is how far north you are, and *sun* how far north the Sun stands overhead.',
    ],
    picture: { seconds: 14, frame: [-0.3, 0, 0.8] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'One day under your sky',
    intro: 'Choose a place and a day. The Sun moves over the sky, and the shadow of a pole moves over the ground.',
    place: 'A field, anywhere on Earth',
    solver: () => new SkySolver(),
    start: { place: 50 * DEG, day: 79 },
    controls: [
      {
        kind: 'slider',
        key: 'place',
        label: 'How far north you are',
        min: -90,
        max: 90,
        step: 1,
        ends: ['South Pole', 'North Pole'],
        unit: '°',
        size: DEG,
        live: true,
      },
      {
        kind: 'slider',
        key: 'day',
        label: 'Day of the year',
        min: 0,
        max: 364,
        step: 1,
        ends: ['January', 'December'],
        unit: '',
        live: true,
        say: date,
      },
    ],
    pace: 5400,
    timeLabel: 'A day in 16 seconds',
    stepTime: 1200,
    again: 'Midnight',
    goals: [
      {
        text: 'Get the Sun straight overhead at noon',
        praise:
          'Now the pole has no shadow at all. This only ever happens in the belt around the equator, the tropics.',
        reached: (_, p) => Math.abs(p.place - overhead(p.day)) < 1.2 * DEG,
        by: [{ place: 23 * DEG, day: 171 }],
      },
      {
        text: 'Find a place and a day where the Sun never rises',
        praise: 'Polar night. Half a year later, the same place has weeks in which the Sun never sets.',
        reached: (_, p) => dayLength(p.place, overhead(p.day)) === 0,
        by: [{ place: 80 * DEG, day: 354 }],
      },
      {
        text: 'Find more than 13 kilowatt hours of sunshine in one day',
        praise: 'The South Pole in December! The Sun is low, but it shines all day. The snow throws most of it back.',
        reached: (_, p) => kilowattHours(p.place, p.day) > 13,
        by: [{ place: -90 * DEG, day: 354 }],
      },
    ],
    say: (s, p) => {
      const long = dayLength(p.place, overhead(p.day));
      if (long === 0) return 'Polar night: the Sun stays below the horizon all day.';
      if (long === 24) return 'The Sun circles above the horizon and never sets.';
      if ((s.sun[1] ?? 0) < 0) return 'It is night. The Sun is under the horizon.';
      if (Math.abs(p.place - overhead(p.day)) < 1.2 * DEG) return 'At noon the Sun stands straight overhead here.';
      return long > 13
        ? 'A long day with a high Sun. Much warmth reaches the ground.'
        : long < 11
          ? 'A short day with a low Sun. The shadows are long, and little warmth reaches the ground.'
          : 'Day and night are nearly equal.';
    },
    readouts: [
      { label: 'Date', value: (_, p) => date(p.day) },
      { label: 'From sunrise to sunset', value: (_, p) => hours(dayLength(p.place, overhead(p.day))) },
      { label: 'Sunshine on 1 m² that day', value: (_, p) => `${kilowattHours(p.place, p.day).toFixed(1)} kWh` },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'Way of the Sun' },
      { mark: 'line', color: 'line', text: 'June and December' },
      { mark: 'area', color: 'shade', text: 'Shadow' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.42, 1.5], fit: [3, 2.05] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.9, 2.6], flat: true },
    ],
    middle: [0, 0.55, 0],
    unseen:
      'A field under the open sky, with a house and a pole. The Sun draws an arc from east to west. In summer the arc is high and long, and in winter low and short. The shadow of the pole turns with it.',
    simplified: [
      'The sunshine is what would reach the ground without air and clouds. Air takes away a quarter of it at least.',
      'The clock follows the Sun: at 12 it stands highest. Your own clock can differ by an hour or two.',
      'The hottest weeks come a month or so after the longest day, because land and sea take time to warm up.',
    ],
    rule: [
      'The lower the Sun, the more ground one beam has to warm.',
      '= *warmth on the ground* = *sunlight* · sin(*height of the Sun*)',
      'Above the air, 1,361 watts reach each square metre that faces the Sun.',
    ],
    picture: { seconds: 10, set: { day: 150 } },
    scene: () => import('./world.ts'),
  }),
});
