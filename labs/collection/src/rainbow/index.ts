import { lab, part } from '@nablara/lab/define';
import { BowSolver, DropSolver, throughDrop, waterSlows } from '@nablara/sim/rainbow';

const DEGREE = Math.PI / 180;
const degrees = (angle: number, digits = 0) => `${(angle / DEGREE).toFixed(digits)}°`;

export default lab({
  id: 'rainbow',
  name: 'Rainbow',
  question: 'Why can you never reach the end of a rainbow?',
  card: ['Send sunlight through a drop', 'run after a rainbow'],
  idea: part({
    title: 'What a drop does with sunlight',
    intro: 'Sunlight enters a drop of rain, bounces off its back and comes out again. Move the place where it goes in.',
    solver: () => new DropSolver(),
    start: { high: 0.6 },
    controls: [
      {
        kind: 'slider',
        key: 'high',
        label: 'Where the light goes in',
        min: 0,
        max: 100,
        step: 2,
        ends: ['Middle', 'Rim'],
        unit: '%',
        size: 0.01,
        live: true,
      },
    ],
    pace: 0,
    goals: [
      {
        text: 'Turn the light aside as far as it will go',
        praise:
          '42 degrees is the most. Around this place the angle hardly changes, so a lot of light leaves this way.',
        reached: (s) => s.red > 42.3 * DEGREE,
        by: [{ high: 0.86 }],
      },
      {
        text: 'Get the colours as far apart as you can',
        praise: 'At the rim they spread most. But there, most of the light bounces off, and never gets in.',
        reached: (s) => s.red - s.violet > 1.85 * DEGREE,
        by: [{ high: 1 }],
      },
    ],
    say: (s, p) => {
      if (p.high < 0.1) return 'Light through the middle goes straight in, and straight back to the sun.';
      if (s.red > 41.8 * DEGREE)
        return 'Here the light crowds together: many rays leave at nearly the same angle. Drops look bright this way.';
      if (p.high > 0.93) return 'Close to the rim, the light comes back closer to the sun again, and it is weak.';
      return 'Water bends blue light a little more than red light. So the colours part.';
    },
    readouts: [
      { label: 'Red leaves at', value: (s) => degrees(s.red, 1) },
      { label: 'Violet leaves at', value: (s) => degrees(s.violet, 1) },
      {
        label: 'Light that is left',
        value: (_, p) => `${(100 * throughDrop(p.high, waterSlows(550)).left).toFixed(1)}%`,
      },
    ],
    key: [
      { mark: 'line', color: 'ink', text: 'Sunlight' },
      { mark: 'line', color: 'shade', text: 'Light that hits elsewhere' },
      { mark: 'dash', color: 'shade', text: 'Back to the sun' },
    ],
    views: [
      { name: '3D', from: [0.3, 0.25, 1.7], fit: [3.1, 2.2] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.1, 2.15], flat: true },
    ],
    middle: [-1.1, -0.75, 0],
    fromBelow: true,
    unseen:
      'Light goes into a drop, bounces off its back and leaves toward the side it came from, split into colours. Red leaves at 42 degrees at most, and violet at 40.',
    simplified: [
      'At each wall, a part of the light goes the other way. Only the light of the main rainbow is drawn.',
      'The drop is perfectly round. Large drops are a little flat as they fall.',
    ],
    rule: [
      'Light bends where it goes into the water, and where it comes out. Water slows blue light a little more than red light.',
      '= sin(*in air*) = *n* · sin(*in water*)',
      '*n* is 1.331 for red light and 1.341 for violet light.',
    ],
    picture: { seconds: 0.5, set: { high: 0.86 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A bow that runs along with you',
    intro: 'Each drop sends its light in all these directions. Your eye gets only one colour from each. Run toward it.',
    place: 'You, the sun and the rain',
    solver: () => new BowSolver(),
    start: { sun: 15 * DEGREE, place: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'place',
        label: 'Run to',
        min: 0,
        max: 150,
        step: 10,
        ends: ['Here', 'Far into the rain'],
        unit: 'm',
        live: true,
      },
      {
        kind: 'slider',
        key: 'sun',
        label: 'Height of the sun',
        min: 0,
        max: 60,
        step: 5,
        ends: ['Low', 'High'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.2,
    again: 'Start over',
    goals: [
      {
        text: 'Run 100 metres toward the rainbow',
        praise: 'It never got any closer. Now other drops shine for you. A rainbow has a direction, but no place.',
        reached: (s) => s.walked > 99.9,
        by: [{ place: 100 }],
      },
      {
        text: 'Make the rainbow disappear, although the sun shines on the rain',
        praise:
          'With the sun higher than 42°, the whole bow lies below the ground. So you never see one at noon in summer.',
        reached: (s) => s.top < 0,
        by: [{ sun: 45 * DEGREE }],
      },
    ],
    say: (s, p) => {
      if (Math.abs(p.place - s.place) > 0.1)
        return 'You run, and new drops come to the right place while others leave it. The bow runs along.';
      if (s.top < 0)
        return 'The sun is too high. The drops that could shine for you would have to be under the ground.';
      if (p.sun < 3 * DEGREE)
        return 'With the sun on the horizon you see half of the circle. From a plane, you can see all of it.';
      return 'You see the light of all drops at 42° from the shadow of your head. Together they make a circle.';
    },
    readouts: [
      { label: 'Top of the bow', value: (s) => (s.top > 0 ? degrees(s.top) : 'below the ground') },
      { label: 'You ran', value: (s) => `${Math.round(s.walked)} m` },
    ],
    key: [
      { mark: 'line', color: 'ink', text: 'Sunlight past your head' },
      { mark: 'dash', color: 'soft', text: '42° from it' },
    ],
    views: [
      { name: '3D', from: [-0.85, 0.42, 1.25], fit: [4, 2.6] },
      { name: 'From behind you', from: [-1, 0.03, 0], fit: [4.1, 2.3], flat: true },
    ],
    middle: [-0.35, 1.3, 0],
    unseen:
      'A person looks at a curtain of rain, with the sun behind them. The drops at 42 degrees around the shadow of their head shine in colours. When the person runs, the bow moves along.',
    simplified: [
      'It rains everywhere in front of you. Only the drops about 20 metres away are drawn.',
      'A second, weaker bow outside the first one is left out.',
    ],
    rule: [
      'A drop looks red when it is 42° away from the point opposite the sun, and violet at 40°.',
      '= *top of the bow* = 42° − *height of the sun*',
      'Somebody next to you sees the light of other drops, and so another rainbow.',
    ],
    picture: { seconds: 2 },
    scene: () => import('./world.ts'),
  }),
});
