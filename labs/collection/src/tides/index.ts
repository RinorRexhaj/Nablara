import { lab, part } from '@nablara/lab/define';
import { MOON_IS, withMoon } from '@nablara/scene/moon/pictures';
import { BaySolver, BulgeSolver, HIGH_TO_HIGH } from '@nablara/sim/tides';

const metres = (v: number) => `${v < 0 && v > -0.05 ? '0.0' : v.toFixed(1).replace('-', '−')} m`;
const HOUR = 3600;
/** How far the end of the bay is behind the sea outside, as a share of one tide. */
const behind = (s: { peak: number; seaPeak: number }) => {
  const tide = HIGH_TO_HIGH * HOUR;
  return ((((s.peak - s.seaPeak) / tide) % 1) + 1) % 1;
};

export default lab({
  id: 'tides',
  name: 'Tides',
  question: 'Why are there two tides a day?',
  card: ['See what the Moon’s pull leaves over', 'build the bay with the highest tides'],
  idea: part({
    title: 'Water on both sides',
    intro:
      'The Moon pulls at the sea, and yet the water also rises on the far side. Drag the Moon, and watch the sea follow.',
    solver: () => new BulgeSolver(),
    start: { far: 1, left: 0, round: 0 },
    controls: [
      {
        kind: 'choice',
        key: 'left',
        label: 'Show with arrows',
        options: [
          { value: 0, text: 'The Moon’s pull' },
          { value: 1, text: 'What is left of it' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'far',
        label: 'Distance of the Moon',
        min: 60,
        max: 150,
        step: 5,
        ends: ['Near', 'Far'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'round',
        label: 'Where the Moon stands',
        min: 0,
        max: 360,
        step: 5,
        ends: ['Right', 'Once around'],
        unit: '°',
        size: Math.PI / 180,
        live: true,
      },
    ],
    pace: 2,
    timeLabel: 'Two hours a second',
    stepTime: 0.5,
    again: 'Start over',
    goals: [
      {
        text: 'Find out what raises the water on the far side',
        praise: 'Earth falls toward the Moon as a whole. The near water falls faster, and the far water falls behind.',
        reached: (_, p) => p.left === 1,
        by: [{ left: 1 }],
      },
      {
        text: 'Make the tide four times as high',
        praise:
          'At 60% of the distance, it is nearly five times as high. Long ago the Moon was closer, and the tides were huge.',
        reached: (_, p) => p.far ** -3 >= 4,
        by: [{ far: 0.6 }],
      },
    ],
    say: (s, p) => {
      const place = Math.cos(s.earth - s.moon);
      if (!p.left) return 'The Moon pulls everything toward it, a little more on the near side than on the far side.';
      if (place > 0.8) return 'High water: the island faces the Moon.';
      if (place < -0.8) return 'High water again, though the Moon is on the other side of Earth!';
      return Math.abs(place) < 0.45
        ? 'Low water: here the leftover pull points down into the ground.'
        : 'The island turns with Earth, from one bulge to the next.';
    },
    readouts: [
      { label: 'Water at the island', value: (s) => `${(100 * s.level).toFixed(0).replace('-', '−')} cm` },
      {
        label: 'From high to high water',
        value: () => `${Math.floor(HIGH_TO_HIGH)} h ${Math.round((HIGH_TO_HIGH % 1) * 60)} min`,
      },
    ],
    chart: { label: 'Water at the island', value: (s) => s.level, from: -0.9, to: 1.8, seconds: 48 },
    key: [
      { mark: 'area', color: 'field', text: 'Sea' },
      { mark: 'push', color: 'push', text: 'Pull' },
      { mark: 'cone', color: 'plus', text: 'Island' },
    ],
    views: [
      { name: '3D', from: [0.1, 1.1, 1.1], fit: [2.95, 2] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.95, 2.95], flat: true },
    ],
    fromBelow: true,
    unseen:
      'Earth from above, with the sea around it and the Moon beside it. You can move the Moon around Earth. The sea bulges toward the Moon and also away from it. An island turns with Earth, and passes both bulges each day: two high waters.',
    simplified: [
      'The bulges are drawn about two million times too high. In truth they are about half a metre.',
      'All of Earth is covered with sea here. Real tides run around the coasts as long waves, and can come hours late.',
      'The Sun does the same, a little less than half as strongly. It is left out here.',
      MOON_IS,
    ],
    rule: [
      'What raises the tide isn’t the pull itself, but how much it differs from one side of Earth to the other.',
      '= *height of the tide* ~ *mass of the Moon* / *distance*³',
    ],
    picture: { seconds: 2.5, set: { left: 1, far: 0.7 }, frame: [0.22, 0, 1] },
    scene: () => withMoon(import('./idea.ts')),
  }),
  world: part({
    title: 'The bay with the highest tides',
    intro:
      'Out at sea, the tide lifts the water by a metre or so. Change the length of the bay, and see what arrives at its end.',
    place: 'The Bay of Fundy, in Canada',
    day: true,
    solver: () => new BaySolver(),
    start: { long: 150e3, sun: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'long',
        label: 'Length of the bay',
        min: 100,
        max: 450,
        step: 10,
        ends: ['Short', 'Long'],
        unit: 'km',
        size: 1000,
        live: true,
      },
      {
        kind: 'choice',
        key: 'sun',
        label: 'Who pulls at the sea',
        options: [
          { value: 1, text: 'Moon and Sun' },
          { value: 0, text: 'Only the Moon' },
        ],
        live: true,
      },
    ],
    pace: 6 * HOUR,
    timeLabel: 'Six hours a second',
    stepTime: HOUR,
    again: 'Calm sea',
    goals: [
      {
        text: 'Make the water at the end rise and fall by more than 12 metres',
        praise:
          'The bay swings along, like a swing that gets a push at just the right moment. The real one needs about 13 hours a swing.',
        reached: (s) => s.range > 12,
        by: [{ long: 300e3 }, 25],
      },
      {
        text: 'Get low water at the end while it is high water out at sea',
        praise: 'This bay is too long to swing along in time. Its end always does the opposite of the sea outside.',
        reached: (s) => s.time > 60 * HOUR && s.range > 1 && Math.abs(behind(s) - 0.5) < 0.12,
        by: [{ long: 440e3 }, 25],
      },
    ],
    say: (s, p) => {
      if (s.time < 30 * HOUR) return 'The tide comes in from the open sea, and runs up the bay as a long wave.';
      if (s.range > 12)
        return 'The bay swings in time with the tide. Boats lie on dry ground, and six hours later they float at the top.';
      if (p.long < 200e3) return 'The bay is short. Its water simply rises and falls with the sea outside.';
      if (Math.abs(behind(s) - 0.5) < 0.12) return 'The end of the bay does the opposite of the sea outside.';
      return p.sun
        ? 'At full and new moon, Moon and Sun pull along one line, and the tide is higher. At half moon it is lower.'
        : 'Now each tide is as high as the one before.';
    },
    readouts: [
      { label: 'Water at the end', value: (s) => metres(s.high[s.high.length - 1] ?? 0) },
      { label: 'From low to high water', value: (s) => (s.range > 0 ? metres(s.range) : 'wait for it') },
      { label: 'Day', value: (s) => `${Math.floor(s.time / 86_400) + 1}` },
    ],
    chart: {
      label: 'Water at the end',
      value: (s) => s.high[s.high.length - 1] ?? 0,
      from: -12,
      to: 12,
      seconds: 8 * 86_400,
    },
    key: [
      { mark: 'area', color: 'field', text: 'Water of the bay' },
      { mark: 'line', color: 'ink', text: 'Mean height of the sea' },
    ],
    views: [
      { name: '3D', from: [0.2, 0.04, 1.5], fit: [3.7, 2.45], rise: -0.04, above: true },
      { name: 'From the side', from: [0, 0, 1], at: [-0.1, 0.2, 0], fit: [3.5, 2.2], flat: true },
    ],
    middle: [-0.1, 1.3, 0],
    nearest: 3.4,
    farthest: 14,
    unseen:
      'A long bay by dusk, cut open from the side. Behind it stand red cliffs with trees on them, and rocks that the sea has left alone. The Moon stands over the open sea and changes its shape with the days. The tide comes in from the open sea on the left. At the closed end on the right, a boat beside a high pier rises and falls by many metres when the bay is about 300 kilometres long. At low water it lies on the mud between rocks.',
    simplified: [
      'The bay is a straight channel, 75 metres deep everywhere. The real one gets narrower and shallower toward its end. The picture shows only the uppermost metres, and mud at the end.',
      'Boat, trees and pier are drawn far too large for the bay, but true to the height of the water.',
      'The bay is cut open in front, so that you can see its water from the side. The low green valley there is only drawn.',
      MOON_IS,
      'It always stays dusk here, and the Moon stays in its place, eight times as wide as it looks. Really it would cross the sky once in four seconds. Only its shape follows the days.',
      'High water doesn’t come when the Moon stands highest. The tide runs through the ocean and up the bay as a wave, and that takes hours. For the same reason the largest tides come a day or two after the full and the new moon.',
      'The small waves and the foam are only drawn, on a clock of their own.',
      'How fast friction eats up the motion is set so that the tides fit those of the real bay.',
    ],
    rule: [
      'A long wave runs at a speed that depends only on the depth. If it needs a quarter of a tide to the end, the bay swings along.',
      '= *speed* = √(*g* · *depth*)',
      'At 75 metres it is 98 km/h. In a quarter of 12.4 hours it gets about 300 km far.',
    ],
    picture: { seconds: 21.6, set: { long: 290e3 } },
    scene: async () => {
      const [{ world }, plants] = await Promise.all([
        withMoon(import('./world.ts')),
        import('@nablara/scene/land').then((m) => m.loadPlants('summer')),
      ]);
      return { default: world(plants) };
    },
  }),
});
