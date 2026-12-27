import { lab, part } from '@nablara/lab/define';
import { AIR, LowSolver, SeaSolver } from '@nablara/sim/hurricane';

const HOUR = 3600;
const DAY = 24 * HOUR;
const kmh = (v: number) => `${Math.round(Math.abs(v) * 3.6)} km/h`;
/** Winds from this speed on make a hurricane, and winds below the other are no storm any more, m/s. */
const [HURRICANE, STORM] = [119 / 3.6, 63 / 3.6];
const place = (v: number) => (v === 0 ? 'at the equator' : `${Math.abs(v)}° ${v > 0 ? 'north' : 'south'}`);

export default lab({
  id: 'hurricane',
  name: 'Hurricanes',
  question: 'Why do hurricanes almost never form near the equator?',
  card: ['Let air rush into a low', 'grow a hurricane over the warm sea'],
  idea: part({
    title: 'Air that misses the middle',
    intro:
      'In the middle of this hollow, the air pressure is low. Air rushes in from all sides to fill it. Move the hollow.',
    solver: () => new LowSolver(),
    start: { latitude: 0, turning: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'latitude',
        label: 'Place on Earth',
        min: -40,
        max: 40,
        step: 2,
        ends: ['South', 'North'],
        unit: '°',
        say: place,
      },
      {
        kind: 'slider',
        key: 'turning',
        label: 'How fast Earth turns',
        min: 0,
        max: 200,
        step: 20,
        ends: ['Not at all', 'Twice as fast'],
        unit: '%',
        size: 0.01,
      },
    ],
    pace: 2 * HOUR,
    timeLabel: 'Two hours a second',
    stepTime: 0.5 * HOUR,
    again: 'New low',
    ended: (s) => s.time > 3 * DAY,
    goals: [
      {
        text: 'Keep at least half of the hollow alive for a whole day',
        praise: 'The turning Earth makes the air miss the middle. It circles the hollow and can’t fill it.',
        reached: (s) => s.time > DAY && s.deep > 0.5 * LowSolver.START,
        by: [{ latitude: 24 }, 14],
      },
      {
        text: 'Make the air circle the other way round',
        praise: 'South of the equator, the ground turns the other way under the air. So all storms there do too.',
        reached: (s) => s.time > 6 * HOUR && s.wind < -8,
        by: [{ latitude: -24 }, 6],
      },
    ],
    say: (s, p) => {
      if (s.deep < 0.02 * LowSolver.START)
        return 'The hollow is full. Without spin, the air ran straight to the middle, and nothing is left of the low.';
      if (s.time < 3 * HOUR) return 'Air starts to rush in from all sides, toward the lowest pressure.';
      if (p.latitude * p.turning === 0) return 'Nothing turns the air here. It takes the shortest way in.';
      return p.latitude > 0
        ? 'The air is turned to its right, misses the middle, and circles against the clock.'
        : 'The air is turned to its left, misses the middle, and circles with the clock.';
    },
    readouts: [
      { label: 'Time', value: (s) => `${Math.floor(s.time / HOUR)} h` },
      { label: 'Wind around the middle', value: (s) => kmh(s.wind) },
      { label: 'Left of the hollow', value: (s) => `${Math.round((100 * s.deep) / LowSolver.START)}%` },
    ],
    key: [
      { mark: 'dot', color: 'plus', text: 'Air' },
      { mark: 'area', color: 'field', text: 'Hollow of low pressure' },
      { mark: 'dot', color: 'push', text: 'Its place on Earth' },
    ],
    views: [
      { name: '3D', from: [0.1, 0.75, 1.2], fit: [2.3, 1.5] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.3, 1.85], flat: true },
    ],
    unseen:
      'A wide hollow, with small dots of air around it. At the equator they run straight into the middle and fill it. Farther north they are turned aside, miss the middle, and circle around the hollow.',
    simplified: [
      'The hollow is a picture of the pressure: the deeper, the lower. Real air stays flat on the ground.',
      'The pieces of air don’t push each other. In truth they do, and so the wind is smoother.',
      'The hollow is 1,000 km wide. Earth is drawn much smaller, only to show the place.',
    ],
    rule: [
      'A piece of ground near the pole turns once a day, like a record. At the equator it doesn’t turn at all: it is only carried along.',
      '= *turning of the air* = 2 · *turning of Earth* · sin *latitude* · *speed*',
      'Air that is drawn inward also spins faster, as a skater does who pulls in the arms.',
    ],
    picture: { seconds: 4.6, set: { latitude: 20 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A storm that drinks from the sea',
    intro: 'A small low drifts over the warm Atlantic. Air takes up water there, and its heat drives the storm.',
    place: 'The Atlantic between Africa and the Caribbean',
    solver: () => new SeaSolver(),
    start: { latitude: 2, sea: 28, land: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'latitude',
        label: 'Distance from the equator',
        min: 0,
        max: 30,
        step: 1,
        ends: ['Equator', 'North'],
        unit: '°',
      },
      {
        kind: 'slider',
        key: 'sea',
        label: 'Temperature of the sea',
        min: 22,
        max: 31,
        step: 0.5,
        ends: ['Cool', 'Warm'],
        unit: '°C',
        live: true,
      },
      {
        kind: 'choice',
        key: 'land',
        label: 'Under the storm',
        options: [
          { value: 0, text: 'Sea' },
          { value: 1, text: 'Land' },
        ],
        live: true,
      },
    ],
    pace: 9 * HOUR,
    timeLabel: 'Nine hours a second',
    stepTime: 3 * HOUR,
    again: 'New low',
    goals: [
      {
        text: 'Grow a hurricane, with winds of more than 119 km/h',
        praise: 'It needs warm sea and distance from the equator. Only very few ever began within 5° of it.',
        reached: (s) => s.wind > HURRICANE,
        by: [{ latitude: 15 }, 12],
      },
      {
        text: 'Let a hurricane die: take away what feeds it',
        praise: 'Without warm sea below, no new water vapour rises. The low fills up within a day or two.',
        reached: (s) => s.peak > HURRICANE && s.wind < STORM,
        by: [{ latitude: 15 }, 12, { land: 1 }, 9],
      },
    ],
    say: (s, p) => {
      if (p.land) return 'Over land the storm gets no more water vapour, and the rough ground slows its wind.';
      if (s.wind > HURRICANE)
        return 'A hurricane! Stronger wind takes up more water, and more water makes stronger wind.';
      if (s.peak > HURRICANE) return 'The storm grows weaker. The sea gives it too little water vapour now.';
      if (s.deep < 0.4 * SeaSolver.START)
        return 'The low is nearly filled. Air ran in, but the warmth didn’t stay together.';
      return s.wind > STORM
        ? 'A storm: the air circles. Rising water vapour turns into rain, and that warms its middle.'
        : 'Air streams in over the sea and takes up water vapour on its way.';
    },
    readouts: [
      { label: 'Wind', value: (s) => kmh(s.wind) },
      { label: 'Pressure in the middle', value: (s) => `${Math.round(1010 - (s.deep * AIR) / 100)} hPa` },
      { label: 'Day', value: (s) => `${Math.floor(s.time / DAY) + 1}` },
    ],
    chart: { label: 'Wind', value: (s) => Math.abs(s.wind), from: 0, to: 70, seconds: 8 * DAY },
    key: [
      { mark: 'dot', color: 'ink', text: 'Moist air and clouds' },
      { mark: 'area', color: 'field', text: 'Sea' },
      { mark: 'area', color: 'hot', text: 'A redder sea is warmer' },
    ],
    views: [
      { name: '3D', from: [0.1, 0.85, 1.1], fit: [2.05, 1.5] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.05, 1.75], flat: true },
    ],
    unseen:
      'The sea from above, with small clouds. Away from the equator, over warm water, they begin to circle, faster and faster, and form a spiral with a clear eye in the middle. Near the equator, they only run together and disappear.',
    simplified: [
      'The storm stays at one place here. Real ones travel with the wind for days.',
      'Heights are drawn about ten times too large.',
      'How fast the rising air warms the middle is set so that storms need about as many days as real ones.',
    ],
    rule: [
      'Warm air can hold more water vapour. Rising, it gives back the heat that the sea gave it. That heat lowers the pressure, and lower pressure draws in more air.',
      '= *strongest wind* ≈ √(0.55 · *drop in pressure* / *density of the air*)',
      'The storm closest to the equator so far was Vamei in December 2001. It formed only 150 km from it.',
    ],
    picture: { seconds: 11.5, set: { latitude: 16, sea: 29 } },
    scene: () => import('./world.ts'),
  }),
});
