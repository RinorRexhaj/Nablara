import { lab, part } from '@nablara/lab/define';
import { ROUND, ThreeSolver, TrojanSolver } from '@nablara/sim/three-bodies';

/** The unit of distance is the one from Earth to the Sun, in km, and a star is as heavy as the Sun. */
const AU = 1.495979e8;
const YEAR = 2 * Math.PI;
const THOUSAND_KM = 1000 / AU;
const left = (here: ArrayLike<number>) => Array.from(here).reduce((sum, one) => sum + Math.round(one), 0);

export default lab({
  id: 'threebody',
  name: 'Three bodies',
  question: 'Why is the three-body problem so hard?',
  card: ['Let three stars pull at each other', 'find the places that stay quiet near Jupiter'],
  idea: part({
    title: 'Two are easy, three are not',
    intro: 'Three stars pull at each other. Nudge one of them a little: a second, pale set shows what happens then.',
    solver: () => new ThreeSolver(),
    start: { start: 2, nudge: 0 },
    controls: [
      {
        kind: 'choice',
        key: 'start',
        label: 'How they start',
        options: [
          { value: 0, text: 'Figure eight' },
          { value: 1, text: 'Triangle' },
          { value: 2, text: 'At rest' },
        ],
      },
      {
        kind: 'slider',
        key: 'nudge',
        label: 'Nudge one star by',
        min: 0,
        max: 1000,
        step: 10,
        ends: ['Not at all', 'Farther'],
        unit: 'thousand km',
        size: THOUSAND_KM,
      },
    ],
    pace: 2,
    timeLabel: 'Four months a second',
    stepTime: 0.25,
    again: 'Start over',
    ended: (_, __, time) => time > 150,
    goals: [
      {
        text: 'Nudge a star by only 10,000 km, and get a completely different dance',
        praise: 'That is less than the width of Earth. In a while, it changed everything.',
        reached: (s, p) => p.nudge > 0 && p.nudge < 11 * THOUSAND_KM && s.apart > 1,
        by: [{ start: 1, nudge: 10 * THOUSAND_KM }, 12],
      },
      {
        text: 'Find a start that keeps its shape, even after a nudge',
        praise: 'Three equal stars can follow one path in the shape of an eight. It was found by computer in 1993.',
        reached: (s, p) => p.start === 0 && p.nudge > 90 * THOUSAND_KM && s.time > 19 && s.apart < 0.5,
        by: [{ start: 0, nudge: 100 * THOUSAND_KM }, 10.5],
      },
      {
        text: 'See one star thrown out for good',
        praise: 'Most trios end like this: two stay together as a pair, and the third is gone.',
        reached: (s) => s.out > 0,
        by: [{ start: 1, nudge: 300 * THOUSAND_KM }, 18],
      },
    ],
    say: (s, p) => {
      if (s.out > 0.5)
        return 'One star is thrown out for good. The other two stay together, and circle each other closely.';
      if (p.nudge > 0 && s.apart > 1)
        return 'The two sets have nothing in common any more. Only the start was a tiny bit different.';
      if (p.nudge > 0 && s.apart > 0.15) return 'Now you can see a difference between the two sets, and it grows fast.';
      if (p.start === 0) return 'All three follow one path in the shape of an eight, one after the other.';
      if (p.start === 1) return 'The triangle turns, and all pulls are in balance. But it stands on a knife’s edge.';
      return 'They fall toward each other, swing past, and never repeat a path.';
    },
    readouts: [
      { label: 'Time', value: (s) => `${(s.time / YEAR).toFixed(1)} years` },
      {
        label: 'The two sets differ by',
        value: (s, p) => (p.nudge === 0 ? 'no nudge yet' : `${((s.apart * AU) / 1e6).toFixed(2)} million km`),
      },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'Star 1' },
      { mark: 'path', color: 'field', text: 'Star 2' },
      { mark: 'path', color: 'minus', text: 'Star 3' },
      { mark: 'area', color: 'soft', text: 'Pale: with the nudge' },
    ],
    views: [
      { name: '3D', from: [0.2, 1.15, 1.0], fit: [2.9, 1.95] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.9, 2.2], flat: true },
    ],
    unseen:
      'Three stars circle each other on tangled paths. A second, pale set starts almost at the same place. For a while both move as one. Then they part, and one star is thrown out.',
    simplified: [
      'The stars are points without a size, so they never crash into each other. Here they are drawn as balls.',
      'All of them move in one plane. In the first two starts, each star is as heavy as the Sun. At rest, they are 3, 4 and 5 times as heavy.',
      'A computer has to round its numbers. After a long time, even that can end the balance of the triangle.',
    ],
    rule: [
      'Each star is pulled by both others, and the pulls change as all of them move.',
      '= *a* = *G* *m*~1~ / *r*~1~^2^ + *G* *m*~2~ / *r*~2~^2^',
      'For two stars, there is a formula for where they will be at any time. For three, there is none that helps. You have to follow them step by step.',
      'And every small error at the start grows, until the answer is worth nothing.',
    ],
    picture: { seconds: 21.6, set: { start: 2, nudge: 10 * THOUSAND_KM } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Two quiet places near Jupiter',
    intro: 'The Sun, Jupiter and hundreds of small asteroids. Make Jupiter heavier, and see which of them can stay.',
    place: 'The asteroids that travel with Jupiter',
    solver: () => new TrojanSolver(),
    start: { heavy: 1, still: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'heavy',
        label: 'Mass of Jupiter',
        min: 1,
        max: 60,
        step: 1,
        ends: ['As it is', 'Heavier'],
        unit: 'times',
      },
      {
        kind: 'choice',
        key: 'still',
        label: 'You watch',
        options: [
          { value: 0, text: 'Turning along' },
          { value: 1, text: 'Standing still' },
        ],
        live: true,
      },
    ],
    pace: 0.5,
    timeLabel: 'Six years a second',
    stepTime: 0.1,
    again: 'Start over',
    ended: (_, __, time) => time > 60,
    goals: [
      {
        text: 'Clear Jupiter’s way until only two groups are left',
        praise:
          'One group runs ahead of Jupiter, and one behind it. Real ones are there too: astronomers call them Trojans.',
        reached: (s) => s.ahead > 20 && s.behind > 20 && s.ahead + s.behind > 0.8 * left(s.here) && left(s.here) < 170,
        by: [{ heavy: 12 }, 26],
      },
      {
        text: 'Make Jupiter so heavy that it loses even these two groups',
        praise: 'From 42 times its mass on, nothing can hold them. The Sun must be 25 times as heavy as its planet.',
        reached: (s, _, time) => time > 3 && s.ahead + s.behind <= 2,
        by: [{ heavy: 60 }, 16],
      },
    ],
    say: (s, p) => {
      const all = left(s.here);
      if (all < 10)
        return 'Jupiter has thrown out nearly all of them. A star with so heavy a partner keeps no asteroids there.';
      if (s.ahead + s.behind > 0.8 * all && all < 200)
        return 'Two groups are left. There, the pulls of the Sun and Jupiter keep them on their way together.';
      if (p.still) return 'All go around the Sun together with Jupiter, once in twelve years.';
      return 'You turn along with Jupiter. Asteroids close to it get thrown out. Others swing slowly back and forth.';
    },
    readouts: [
      { label: 'Time', value: (s) => `${Math.floor(s.time * ROUND)} years` },
      { label: 'Still on Jupiter’s way', value: (s) => `${left(s.here)}` },
      { label: 'Ahead and behind', value: (s) => `${Math.floor(s.ahead)} and ${Math.floor(s.behind)}` },
    ],
    key: [
      { mark: 'dot', color: 'ink', text: 'Asteroid' },
      { mark: 'dash', color: 'field', text: 'Equal distances' },
    ],
    views: [
      { name: '3D', from: [0.1, 0.85, 1.1], fit: [2.75, 1.75] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.6, 2.15], flat: true },
    ],
    unseen:
      'The Sun in the middle, Jupiter on its round, and hundreds of asteroids on the same round. With time, Jupiter throws out those that come near. Two groups remain, one sixth of a round ahead of Jupiter and one behind.',
    simplified: [
      'With its real mass, Jupiter needs very long to clear its way. A heavier Jupiter does it in a few hundred years.',
      'Jupiter’s round is a perfect circle here, and the asteroids are far too light to pull at anything.',
      'Sun, Jupiter and asteroids are drawn far too large.',
    ],
    rule: [
      'Sun, Jupiter and each group stand in a triangle with equal sides. It is the triangle from “The idea”, but here one of the three is far heavier than the others.',
      '= *mass of the Sun* / *mass of the planet* > 25',
      'Then an asteroid that leaves the quiet place a little gets bent back by the turning, and circles around it.',
      'Our Sun is 1,047 times as heavy as Jupiter.',
    ],
    picture: { seconds: 24, set: { heavy: 12 } },
    scene: () => import('./world.ts'),
  }),
});
