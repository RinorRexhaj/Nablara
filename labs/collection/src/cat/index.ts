import { lab, part } from '@nablara/lab/define';
import { BendSolver, CatSolver, type CatState } from '@nablara/sim/cat';

const DEGREE = Math.PI / 180;
const HALF_TURN = Math.PI;
/** How much harder a half of the two-part body is to tumble than to roll. */
export const TOY_STOUT = 3;
const degrees = (radians: number) => `${Math.round(Math.abs(radians) / DEGREE)}°`;
const landed = (s: CatState) => s.stage === 2 && s.turned > 0.93 * HALF_TURN && s.bend < 0.35;

export default lab({
  id: 'cat',
  name: 'Falling cat',
  question: 'How does a falling cat turn over with nothing to push against?',
  card: ['Turn a body over from the inside', 'help a cat land on its feet'],
  idea: part({
    title: 'Turn over without a push',
    intro: 'A body of two halves floats freely. Its muscles can bend it, and roll both halves about their own axes.',
    solver: () => new BendSolver(TOY_STOUT),
    start: { bend: 0, roll: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'bend',
        label: 'Bend',
        min: 0,
        max: 120,
        step: 5,
        ends: ['Straight', 'Folded'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'roll',
        label: 'Roll both halves',
        min: 0,
        max: 720,
        step: 15,
        ends: ['Not at all', 'Twice round'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
    ],
    pace: 1,
    again: 'Start over',
    goals: [
      {
        text: 'Turn the body over by half a turn, and leave it straight',
        praise: 'It lies the other way up, and nothing outside ever touched it.',
        reached: (s) => Math.abs(s.turned) > 0.97 * HALF_TURN && s.bend < 0.05,
        by: [{ bend: 100 * DEGREE }, 2, { roll: 360 * DEGREE }, 4, { bend: 0 }, 3],
      },
      {
        text: 'Roll the halves a whole turn while the body is straight',
        praise: 'Nothing happens. When it is straight, there is no other part to turn the other way.',
        reached: (s) => Math.abs(s.roll) > 1.9 * HALF_TURN && Math.abs(s.turned) < 0.2,
        by: [{ roll: 360 * DEGREE }],
      },
    ],
    say: (s, p) => {
      const rolling = Math.abs(p.roll - s.roll) > 0.02;
      if (rolling && s.bend < 0.1)
        return 'The muscles pull, but a straight body has nothing to roll against. It stays as it is.';
      if (rolling)
        return 'The halves roll one way, and the whole bend swings back the other way. The roll wins a little.';
      if (Math.abs(p.bend - s.bend) > 0.02)
        return p.bend > s.bend ? 'It folds. Both ends come round equally, so nothing turns.' : 'It straightens again.';
      if (Math.abs(s.turned) > 0.3) return 'It stopped rolling, and stopped turning. But it lies differently now.';
      return s.bend > 0.1
        ? 'It is bent now. Roll the halves, and watch the dark stripe.'
        : 'It floats, and doesn’t turn.';
    },
    readouts: [
      { label: 'The halves have rolled', value: (s) => degrees(s.roll) },
      { label: 'The body has turned over by', value: (s) => degrees(s.turned) },
    ],
    key: [
      { mark: 'area', color: 'ink', text: 'Belly side' },
      { mark: 'going', color: 'going', text: 'The bend swings back' },
    ],
    views: [
      { name: '3D', from: [0.45, 0.35, 1.6], fit: [2.2, 1.35] },
      { name: 'From the end', from: [1, 0, 0], fit: [2, 1.4], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A body of two halves floats freely. When it is bent and both halves roll, the whole body slowly turns over. When it is straight, it can’t.',
    simplified: [
      'The two halves are stiff and the same. Real bodies bend everywhere.',
      'There is no gravity here. It wouldn’t change the turning, because it pulls on every part alike.',
    ],
    rule: [
      'Without a twist from outside, all spins in a body add up to zero. If one part turns one way, another has to turn the other way.',
      '= *spin of the roll* + *spin of the swing* = 0',
      'A bent body is easy to roll and hard to swing. So when both spins are equal, it rolls further than it swings back.',
    ],
    picture: { seconds: 3.4, set: { bend: 100 * DEGREE, roll: 300 * DEGREE } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Feet first',
    intro: 'This cat falls upside down. Choose how much it bends, and from how high it falls.',
    place: 'A falling cat',
    solver: () => new CatSolver(),
    start: { height: 1, bend: 20 * DEGREE, speed: 20 },
    controls: [
      {
        kind: 'slider',
        key: 'bend',
        label: 'How much it bends',
        min: 0,
        max: 120,
        step: 5,
        ends: ['Stiff', 'Folded'],
        unit: '°',
        size: DEGREE,
      },
      {
        kind: 'slider',
        key: 'height',
        label: 'It falls from',
        min: 0.2,
        max: 1.4,
        step: 0.1,
        ends: ['Lower', 'Higher'],
        unit: 'm',
      },
    ],
    pace: 0.16,
    stepTime: 0.02,
    again: 'Let it fall',
    ended: (s) => s.stage === 2,
    goals: [
      {
        text: 'Get it to land on its feet',
        praise: 'It folded, rolled both halves, and straightened, all in less than half a second.',
        reached: landed,
        by: [{ bend: 90 * DEGREE }],
      },
      {
        text: 'Get it to land on its feet from 70 centimetres',
        praise: 'The more it folds, the less it swings back, and the sooner it is round. Real cats fold a lot.',
        reached: (s, p) => landed(s) && p.height < 0.75,
        by: [{ bend: 115 * DEGREE, height: 0.7 }],
      },
    ],
    say: (s, p) => {
      if (s.stage === 2)
        return landed(s)
          ? 'It landed on its feet.'
          : s.turned > 0.5 * HALF_TURN
            ? 'The floor came too soon. It was almost round.'
            : 'It landed on its back. It has to fold more, or fall longer.';
      if (s.stage === 1) return 'It saw enough of the floor, and stretches out to land.';
      return p.bend < 30 * DEGREE
        ? 'It hardly bends, so it hardly turns.'
        : 'It folds in the middle, and both halves roll.';
    },
    readouts: [
      { label: 'It has turned over by', value: (s) => degrees(s.turned) },
      { label: 'Time', value: (_, __, time) => `${time.toFixed(2)} s` },
    ],
    key: [{ mark: 'dash', color: 'soft', text: 'Where it fell from' }],
    views: [
      { name: '3D', from: [0.55, 0.12, 1.6], fit: [2, 1.9] },
      { name: 'From behind', from: [-1, 0, 0], fit: [2, 1.9], flat: true },
    ],
    middle: [0, 1.62, 0],
    unseen:
      'A cat falls upside down. If it folds in the middle and rolls both halves of its body, it turns over in less than half a second and lands on its feet.',
    simplified: [
      'The cat is two stiff halves. A real one also twists its spine, pulls in its front legs first, and uses its tail a little.',
      'It bends and rolls here as fast as real cats do, roughly. Nobody should try this with a cat.',
      'There is no air. From these heights it makes no difference.',
    ],
    rule: [
      'The fall itself doesn’t turn the cat, and there is nothing to push against. But one part can turn against another.',
      '= *time to fall* = √(2 *height* / *g*)',
      'From one metre that is less than half a second.',
    ],
    picture: { seconds: 1.35, set: { bend: 90 * DEGREE, height: 1.2 } },
    scene: () => import('./world.ts'),
  }),
});
