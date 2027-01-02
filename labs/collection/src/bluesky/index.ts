import { lab, part } from '@nablara/lab/define';
import { sunSeen } from '@nablara/sim/colour';
import { airOnWay, SkySolver, straight, TankSolver } from '@nablara/sim/sky';
import { EYES, TOWARD } from './size.ts';

const DEGREE = Math.PI / 180;
const share = (side: number, end: number) => (side + end > 0 ? side / (side + end) : 0);
const percent = (v: number) => `${Math.round(v * 100)}%`;

export default lab({
  id: 'bluesky',
  name: 'Blue sky',
  question: 'Why is the sky blue and the sunset red?',
  card: ['Drip milk into a tank of water', 'move the sun across the sky'],
  idea: part({
    title: 'A little milk makes a blue sky',
    intro: 'White light shines through a tank of water. Add drops of milk: tiny bits of fat throw light to all sides.',
    solver: () => new TankSolver(),
    start: { milk: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'milk',
        label: 'Drops of milk',
        min: 0,
        max: 20,
        step: 1,
        ends: ['Clear water', 'Cloudy'],
        unit: '',
      },
    ],
    pace: 1,
    stepTime: 0.05,
    again: 'Start over',
    goals: [
      {
        text: 'Make the light at the far end orange',
        praise: 'Its blue part was thrown out on the way. That is a sunset: light after a long way through the air.',
        reached: (_, p, time) => time > 1 && sunSeen((nm) => straight(p.milk, nm))[2] < 0.22,
        by: [{ milk: 14 }],
      },
      {
        text: 'Get half of the blue light out at the sides, but less than a quarter of the red',
        praise: 'Just right for a blue sky. Tiny bits throw blue light aside about four times as often as red light.',
        reached: (s) =>
          s.sideBlue + s.endBlue > 250 && share(s.sideBlue, s.endBlue) > 0.5 && share(s.sideRed, s.endRed) < 0.25,
        by: [{ milk: 5 }],
      },
    ],
    say: (_, p) => {
      if (p.milk === 0) return 'In clear water all light goes straight on. From the side you see nothing of it.';
      if (p.milk < 4) return 'Now and then a tiny bit of fat throws some light aside, and most of all blue light.';
      if (p.milk < 11)
        return 'Blue light comes out all around. More and more of what is left for the end is yellow and red.';
      return 'So much milk that even the red light gets lost. At its far end, the tank looks like a sunset.';
    },
    readouts: [
      { label: 'Blue light out at the sides', value: (s) => percent(share(s.sideBlue, s.endBlue)) },
      { label: 'Red light out at the sides', value: (s) => percent(share(s.sideRed, s.endRed)) },
    ],
    key: [
      { mark: 'dot', color: '#5b7bff', text: 'Blue light' },
      { mark: 'dot', color: '#4fc06a', text: 'all colours between' },
      { mark: 'dot', color: '#ff5a36', text: 'Red light' },
    ],
    views: [
      { name: '3D', from: [-0.5, 0.4, 1.6], fit: [3.9, 2.05] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.7, 1.8], flat: true },
    ],
    unseen:
      'A long tank of water with a lamp at one end. With some milk in it, the water glows blue from the side, and the light that comes out at the far end is orange.',
    simplified: [
      'Each dot stands for a packet of light. In truth it crosses the tank in a few billionths of a second.',
      'The bits of fat here are far smaller than a wave of light. Real milk has larger ones too, which look white.',
    ],
    rule: [
      'Things that are far smaller than a wave of light throw short waves aside much more often than long ones.',
      '= *how often* ~ 1 / *wavelength*^4^',
      'Blue waves are shorter than red ones: about 450 against 650 billionths of a metre.',
    ],
    picture: { seconds: 3, set: { milk: 7 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'The air does what the milk does',
    intro:
      'Air is made of far smaller bits. Take the sun and move it: its colour depends on its height, not on the direction. Or take the air away.',
    place: 'The sky above you',
    day: true,
    solver: () => new SkySolver(),
    start: { sun: 12 * DEGREE, round: TOWARD, air: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'sun',
        label: 'Height of the sun',
        min: 0,
        max: 90,
        step: 1,
        ends: ['At the horizon', 'Overhead'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'round',
        label: 'Direction',
        min: 0,
        max: 360,
        step: 1,
        ends: ['North', 'Once around'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'choice',
        key: 'air',
        label: 'Air',
        options: [
          { value: 0, text: 'None' },
          { value: 1, text: 'As on Earth' },
          { value: 4, text: 'Four times' },
        ],
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'Real time',
    again: 'Start over',
    goals: [
      {
        text: 'Turn the sun red',
        praise:
          'Its light comes flat through so much air that blue, green and even yellow get lost. Red is what’s left.',
        reached: (s, p) => p.air === 1 && (s.sun[1] ?? 1) < 0.45 * (s.sun[0] ?? 0),
        by: [{ sun: 1 * DEGREE }],
      },
      {
        text: 'Make the sky black while the sun shines',
        praise:
          'Without air nothing throws light at you from up there. The sky on the Moon looks like this, even at noon.',
        reached: (_, p) => p.air === 0 && p.sun > 0,
        by: [{ air: 0 }],
      },
    ],
    say: (_, p) => {
      if (p.air === 0)
        return 'No air, no blue. The sun is white, and you see the stars by day. A real sea would boil. This one is only drawn.';
      if (p.air > 1)
        return p.sun > 25 * DEGREE
          ? 'With so much air, all colours get thrown about. The sky gets bright and pale, and white near the horizon.'
          : 'With so much air, hardly any light arrives.';
      if (p.sun < 4 * DEGREE)
        return `The light comes through ${Math.round(airOnWay(0, Math.sin(p.sun), 60))} times as much air as from straight up. Only red gets through.`;
      if (p.sun < 15 * DEGREE)
        return 'The light has a long way through the air. Its blue part gets lost, and the sun turns yellow.';
      return p.sun > 20 * DEGREE
        ? 'Wherever you look, the air throws blue light at you. Near the horizon there is more air, so it is paler.'
        : 'The sun gets a little yellow, and the sky a deeper blue.';
    },
    readouts: [
      {
        label: 'Air on the way of the light',
        value: (_, p) => `${(p.air * airOnWay(0, Math.sin(p.sun), 60)).toFixed(1)} times`,
      },
      { label: 'Sunlight that comes straight', value: (s) => percent(s.arrives) },
    ],
    key: [
      {
        mark: 'sun',
        color: '#e58a00',
        text: 'The sun: take it and move it',
      },
    ],
    views: [
      { name: 'On the beach', from: [0.12, 0.13, 1], fit: [4.4, 4.2], field: 66, rise: 0.24 },
      { name: 'Look at the sun', from: [0, 0, 1], fit: [0.1, 0.1], field: 56, eyes: true },
    ],
    middle: [0, EYES, 0],
    nearest: 2.4,
    farthest: 14,
    unseen:
      'A small beach with a coconut palm, and open sea all round it. Low waves break on the shore, and their foam runs up the sand and back. With a high sun the sky is blue, and so is the sea. With the sun at the horizon the sky is orange there and still blue overhead, the sun is red, and the sea mirrors it all. Without air the sky is black.',
    simplified: [
      'Light can be thrown aside many times here. The first time is worked out on a round Earth, and all others as if the air lay in flat layers.',
      'There are no clouds and no dust. The ozone high up is counted. It takes orange light away and keeps the sky blue overhead at sunset. With four times the air, there is four times as much of it.',
      'The sun has its true size. Its glow, the beach and the waves that break on it are only drawn, but all of them take their light from the sky and the sun that are worked out here.',
      'Without air the sea would boil and freeze. Here it stays, so that you see what it mirrors.',
      'Never look straight at the real sun. It harms your eyes.',
    ],
    rule: [
      'The air throws short waves aside most often: blue light five times as often as red light.',
      '= *left of the light* = e^−*air on the way* · *how often*^',
      'Violet waves are even shorter. But there is less violet in sunlight, and our eyes see it badly.',
    ],
    picture: { seconds: 0.5, set: { sun: 6 * DEGREE } },
    scene: async () => {
      const [{ world }, palm] = await Promise.all([
        import('./world.ts'),
        import('./palm.ts').then(({ loadPalm }) => loadPalm()),
      ]);
      return { default: world(palm) };
    },
  }),
});
