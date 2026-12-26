import { lab, part } from '@nablara/lab/define';
import { CardSolver, images, MirrorSolver } from '@nablara/sim/mirrors';

const DEGREE = Math.PI / 180;
const HALF = Math.PI;
const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
const count = (wedge: number) => images(Math.PI / 2 - wedge / 2, Math.PI / 2 + wedge / 2);

export default lab({
  id: 'mirror',
  name: 'Mirror',
  question: 'Why does a mirror swap left and right, but not up and down?',
  card: ['Turn a word toward a mirror', 'see yourself as others see you'],
  idea: part({
    title: 'Who turned the word around?',
    intro: 'A word is painted on a card of glass, in front of a mirror. Now it faces you. Turn it toward the mirror.',
    solver: () => new CardSolver(),
    start: { turn: 0, over: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'turn',
        label: 'Turn it like a door',
        min: 0,
        max: 180,
        step: 15,
        ends: ['Toward you', 'Toward the mirror'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'over',
        label: 'Turn it over the top',
        min: 0,
        max: 180,
        step: 15,
        ends: ['Upright', 'On its head'],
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
        text: 'Swap left and right in the mirror',
        praise:
          'Look at the card itself, through its glass. It is swapped, too! You turned it. The mirror shows what is there.',
        reached: (s) => near(s.turn, HALF) && near(s.over, 0),
        by: [{ turn: HALF }],
      },
      {
        text: 'Show the word to the mirror without swapping left and right',
        praise: 'Now up and down are swapped, and left is still left. You chose how to turn it. The mirror has no say.',
        reached: (s) => near(s.over, HALF) && near(s.turn, 0),
        by: [{ over: HALF }],
      },
    ],
    say: (s) => {
      if (near(s.turn, HALF) && near(s.over, HALF))
        return 'Turned both ways, it faces you again, but it stands on its head and is swapped.';
      if (near(s.turn, HALF) && near(s.over, 0))
        return 'The word faces the mirror. Card and image both read the wrong way round.';
      if (near(s.over, HALF) && near(s.turn, 0))
        return 'The word faces the mirror. It stands on its head, but its left is still on the left.';
      if (near(s.turn, 0) && near(s.over, 0))
        return 'The card and its image read the same. The mirror hasn’t swapped left and right.';
      return 'Follow the lines: left stays left and top stays top. Only near and far change places.';
    },
    key: [{ mark: 'line', color: 'push', text: 'From each corner to its image' }],
    views: [
      { name: '3D', from: [0.85, 0.42, 1.3], fit: [3.1, 2] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.7, 2], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A glass card with the word LEFT in front of a mirror. The image is swapped only when you turn the card sideways, and then the card itself is swapped as well. The mirror only swaps near and far.',
    simplified: [
      'The mirror is perfectly flat and shows everything. A real one swallows a little of the light.',
      'The card is so thin that its paint can be seen from both sides.',
    ],
    rule: [
      'Each point has its image straight behind the mirror, and just as far from it.',
      '= (*right*, *up*, *near*) → (*right*, *up*, −*near*)',
      'To read a text in a mirror you turn it around. Most people turn it sideways, and that swaps left and right.',
    ],
    picture: { seconds: 2, set: { turn: 180 * DEGREE } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Two mirrors, and many of you',
    intro: 'You stand in front of a mirror and hold a ball. Fold the mirror in the middle, and count yourself.',
    place: 'You between two mirrors',
    solver: () => new MirrorSolver(),
    start: { turn: 0, wedge: HALF, hand: 0 },
    controls: [
      {
        kind: 'choice',
        key: 'wedge',
        label: 'Angle between the mirrors',
        options: [
          { value: HALF, text: 'Flat' },
          { value: 90 * DEGREE, text: '90°' },
          { value: 60 * DEGREE, text: '60°' },
          { value: 45 * DEGREE, text: '45°' },
        ],
        live: true,
      },
      {
        kind: 'choice',
        key: 'hand',
        label: 'Your right hand',
        options: [
          { value: 0, text: 'Down' },
          { value: 1, text: 'Up' },
        ],
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.1,
    again: 'Start over',
    goals: [
      {
        text: 'See yourself the way others see you',
        praise:
          'The one straight ahead was mirrored twice, so nothing is swapped. It lifts its own right hand, like a real person.',
        reached: (s) => near(s.wedge, 90 * DEGREE) && s.raised > 0.95,
        by: [{ wedge: 90 * DEGREE, hand: 1 }],
      },
      {
        text: 'See five of you in the mirrors',
        praise: 'Images get mirrored again. With 60° between the mirrors, six of you fill the whole circle.',
        reached: (s) => near(s.wedge, 60 * DEGREE),
        by: [{ wedge: 60 * DEGREE }],
      },
    ],
    say: (s) => {
      const all = count(s.wedge);
      const ahead = all.at(-1)?.length ?? 1;
      if (all.length === 1)
        return 'One mirror, one image. Its hand is on the same side as yours: it is turned inside out, front to back.';
      return ahead % 2 === 0
        ? 'The light to the one straight ahead bounced an even number of times. It holds the ball like a real person facing you.'
        : 'The light to the one straight ahead bounced an odd number of times. It is mirrored, as in a single mirror.';
    },
    readouts: [
      { label: 'Images of you', value: (s) => `${count(s.wedge).length}` },
      { label: 'Bounces to the one ahead', value: (s) => `${count(s.wedge).at(-1)?.length ?? 1}` },
    ],
    key: [
      { mark: 'dot', color: 'plus', text: 'Ball in your right hand' },
      { mark: 'line', color: 'push', text: 'Way of the light to your eye' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.72, 1.35], fit: [3, 2.1] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.9, 2.35], flat: true },
    ],
    middle: [0, 0.75, 0],
    unseen:
      'A person in front of two mirrors that meet in a corner. At 90 degrees there are three images, at 60 degrees five and at 45 degrees seven. The image straight ahead at 90 degrees isn’t swapped.',
    simplified: [
      'The mirrors are perfect. Real ones swallow some light at each bounce, so images of images get darker.',
      'You see the images from the outside too, although nobody could: they are only there for an eye in front of the mirrors.',
    ],
    rule: [
      'Each mirror also shows what the other mirror shows. Together with you, the images fill a full circle.',
      '= *images* = 360° / *angle* − 1',
      'One bounce turns front to back, and so makes a right hand look like a left one. A second bounce undoes it.',
    ],
    picture: { seconds: 2.5, set: { wedge: 90 * DEGREE, hand: 1 } },
    scene: () => import('./world.ts'),
  }),
});
