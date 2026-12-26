import { lab, part } from '@nablara/lab/define';
import { FREEZING, type HotAirPlace, HotAirSolver } from '@nablara/sim/hot-air';

const gram = 1e-3;
/** A paper balloon, one metre across, in a hall. */
export const PAPER: HotAirPlace = { volume: 0.52, own: 0.08, outside: FREEZING + 20, slow: 3, ceiling: 4 };

/** Low down the wind blows to the east. The higher you go, the more it turns to the north, and at last to the west. */
export function wind(height: number): readonly [number, number] {
  const angle = -0.35 + (3.84 * Math.min(height, 900)) / 900;
  const speed = 3.5 + (2 * Math.min(height, 900)) / 900;
  return [speed * Math.cos(angle), -speed * Math.sin(angle)];
}
/** A balloon for four people on a cool, calm morning. */
export const BIG: HotAirPlace = { volume: 2800, own: 350, outside: FREEZING + 10, slow: 25, wind };
export const PEOPLE = 300;
/** Where the lake lies, and how large it is, m. */
export const LAKE = { x: 950, z: -750, half: 230 };

export default lab({
  id: 'balloon',
  name: 'Hot-air balloon',
  question: 'How do you steer a hot-air balloon?',
  card: ['Heat the air in a paper balloon', 'ride the winds to a lake'],
  idea: part({
    title: 'Warm air is thin air',
    intro: 'A paper balloon is open at the bottom. A small flame warms the air inside it.',
    solver: () => new HotAirSolver(PAPER, 1 / 240),
    start: { inside: FREEZING + 50, load: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'inside',
        label: 'Air inside',
        min: 20,
        max: 140,
        step: 5,
        ends: ['Like the hall', 'Hot'],
        unit: '°C',
        zero: FREEZING,
        live: true,
      },
      {
        kind: 'slider',
        key: 'load',
        label: 'Load',
        min: 0,
        max: 100,
        step: 10,
        ends: ['Nothing', 'A bar of chocolate'],
        unit: 'g',
        size: gram,
        live: true,
      },
    ],
    pace: 1,
    again: 'Start over',
    goals: [
      {
        text: 'Heat it until it rises to the ceiling',
        praise:
          'The balloon is as big as before, but less air fits in now. So it weighs less than the air it pushes aside.',
        reached: (s) => s.height > 3.9,
        by: [{ inside: FREEZING + 100 }],
      },
      {
        text: 'Lift a bar of chocolate: 100 grams',
        praise: 'That took a lot more heat. Each degree makes the air only a little thinner.',
        reached: (s, p) => p.load > 95 * gram && s.height > 1,
        by: [{ load: 100 * gram, inside: FREEZING + 140 }],
      },
    ],
    say: (s) => {
      if (s.height > 3.95) return 'It presses against the ceiling. Outside, it would go on rising.';
      if (s.rise > 0.03) return 'It weighs less than the air it pushes aside, so that air pushes it up.';
      if (s.rise < -0.03) return 'The air inside has cooled, and it sinks.';
      return s.push > s.weight
        ? 'Now it’s light enough. It lifts off.'
        : 'It is still heavier than the air it pushes aside.';
    },
    readouts: [
      { label: 'It weighs, air and all', value: (s) => `${Math.round((s.weight / 9.81) * 1000)} g` },
      { label: 'The air it pushes aside', value: (s) => `${Math.round((s.push / 9.81) * 1000)} g` },
    ],
    key: [
      { mark: 'dot', color: 'shade', text: 'Air: one dot for every 2 grams' },
      { mark: 'push', color: 'push', text: 'Push of the air, and weight' },
    ],
    views: [
      { name: '3D', from: [0.5, 0.12, 1.8], fit: [2.6, 2.5] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.6, 2.5], flat: true },
    ],
    middle: [0, 2.25, 0],
    unseen:
      'A paper balloon stands in a hall. When the air inside is heated, some of it leaves at the bottom. Then the balloon is lighter than the air around it, and rises.',
    simplified: [
      'All the air inside is equally warm. In truth it is hottest at the top.',
      'The paper keeps its shape and doesn’t burn. Please don’t try this with a flame in a room.',
      'The dots stand still. In truth air never does.',
    ],
    rule: [
      'Air pushes everything up with the weight of the air that would be in its place. Warm air takes up more room, so less of it fits inside.',
      '= *ρ* ∝ 1 / *T*',
      '*T* is counted from the coldest that anything can be, −273 °C. So from 20 to 100 °C the air gets only a fifth thinner.',
    ],
    picture: { seconds: 6, set: { inside: FREEZING + 90 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Steer by going up and down',
    intro: 'You can’t turn a balloon. But at each height the wind blows another way. Pick the wind you need.',
    place: 'A hot-air balloon',
    solver: () => new HotAirSolver(BIG, 0.1),
    start: { inside: FREEZING + 60, load: PEOPLE },
    controls: [
      {
        kind: 'slider',
        key: 'inside',
        label: 'Air inside',
        min: 60,
        max: 85,
        step: 0.5,
        ends: ['Let it cool', 'Burn'],
        unit: '°C',
        zero: FREEZING,
        live: true,
      },
    ],
    pace: 30,
    stepTime: 5,
    again: 'Start over',
    ended: (s) => Math.hypot(s.x, s.z) > 3000 || (s.highest > 60 && s.height === 0),
    goals: [
      {
        text: 'Fly over the lake',
        praise: 'You found the height where the wind blows to the lake, and stayed in it.',
        reached: (s) => s.height > 20 && Math.hypot(s.x - LAKE.x, s.z - LAKE.z) < LAKE.half,
        by: [{ inside: FREEZING + 78.5 }],
      },
      {
        text: 'Fly at least 800 metres away, then come back over the start',
        praise: 'Out with the low wind, and home with the high one. Pilots call this flying a box.',
        reached: (s) => s.height > 5 && s.furthest > 800 && Math.hypot(s.x, s.z) < 300,
        by: [{ inside: FREEZING + 75 }, 18.3, { inside: FREEZING + 85 }],
      },
    ],
    say: (s) => {
      if (s.height === 0)
        return s.highest > 60
          ? 'You landed. The wind can’t carry you any more.'
          : 'Warm the air, and the balloon lifts off.';
      const [x, z] = wind(s.height);
      const angle = Math.atan2(-z, x) / (Math.PI / 4);
      const way = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][
        ((Math.round(angle) % 8) + 8) % 8
      ];
      const move = s.rise > 0.6 ? 'You rise.' : s.rise < -0.6 ? 'You sink.' : 'You float at one height.';
      return `${move} Here the wind takes you to the ${way}.`;
    },
    readouts: [
      { label: 'Height', value: (s) => `${Math.round(s.height / 10) * 10} m` },
      { label: 'To the lake', value: (s) => `${(Math.hypot(s.x - LAKE.x, s.z - LAKE.z) / 1000).toFixed(1)} km` },
    ],
    key: [
      { mark: 'going', color: 'going', text: 'Wind at each height' },
      { mark: 'path', color: 'plus', text: 'Your way' },
      { mark: 'area', color: 'lit', text: 'The lake' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.95, 2], fit: [4.1, 2.6] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [4.1, 3.3], flat: true },
    ],
    middle: [0.3, 0.75, -0.4],
    unseen:
      'A balloon floats over a landscape with a lake. Low down the wind blows east, higher up north, and at the top west. By rising and sinking, the balloon can go where it wants.',
    simplified: [
      'The wind turns evenly with height here. Real pilots send up small balloons first, to see which way it blows at each height.',
      'The balloon always goes exactly with the wind, so in the basket it feels calm.',
      'It is drawn about nine times too big. Its air holds four people and weighs almost three tonnes.',
    ],
    rule: [
      'Higher up the air is thinner, so the balloon rises only until the air it pushes aside weighs as much as it does itself. Then it floats there.',
      '= *ρ*(*height*) · *V* = *m*',
      'One degree more takes this one some 80 metres higher, on a morning when all the air is equally warm.',
    ],
    picture: { seconds: 14, set: { inside: FREEZING + 78.5 } },
    scene: () => import('./world.ts'),
  }),
});
